const {
    generateInterviewReport,
    generateProjectInterviewReport,
    generateProjectQuestionsOnly,
    generateTopicQuestions,
    conductVoiceInterviewTurn,
    generateResumePdf,
    generateResumePdfWithPdfKit,
    evaluateAnswer,
} = require("../services/ai.service");
const { fetchMultipleProjects } = require("../services/project.service");
const connectToDB = require("../config/database");

const InterviewReport = require("../models/interviewReport.model");

async function extractResumeText(file) {
    if (!file) {
        return "";
    }

    try {
        const pdfParse = require("pdf-parse");

        if (typeof pdfParse === "function") {
            const result = await pdfParse(file.buffer);
            return result?.text || "";
        }

        if (pdfParse?.PDFParse) {
            const parser = new pdfParse.PDFParse(
                new Uint8Array(file.buffer)
            );

            const result = await parser.getText();

            if (parser.destroy) {
                await parser.destroy();
            }

            return result?.text || "";
        }

        return "";
    } catch (error) {
        console.error("Resume parsing error:", error);
        throw new Error("Unable to read the uploaded PDF.");
    }
}

async function generateInterViewReportController(req, res) {
    try {
        const {
            jobDescription,
            selfDescription,
            projectLinks,
        } = req.body;

        if (!jobDescription?.trim()) {
            return res.status(400).json({
                message: "Job description is required.",
            });
        }

        if (!selfDescription?.trim()) {
            return res.status(400).json({
                message: "About You is required.",
            });
        }

        // Resume is OPTIONAL
        const resumeText = await extractResumeText(req.file);

        // Project links are OPTIONAL — fetch context if provided
        const { urls, projectContexts } = await fetchMultipleProjects(projectLinks);

        const aiReport = await generateInterviewReport({
            resume: resumeText,
            jobDescription: jobDescription.trim(),
            selfDescription: selfDescription.trim(),
            projectContexts,
        });

        if (!aiReport) {
            return res.status(500).json({
                message: "AI failed to generate interview report.",
            });
        }

        const interviewReport =
            await InterviewReport.create({
                user: req.user.id,
                reportType: "interview",
                resume: resumeText,
                jobDescription: jobDescription.trim(),
                selfDescription: selfDescription.trim(),
                projectLinks: urls,
                projectContexts,
                ...aiReport,
            });

        return res.status(201).json({
            message: "Interview generated successfully.",
            interviewReport,
        });
    } catch (error) {
        console.error(
            "GENERATE INTERVIEW ERROR:",
            error
        );

        return res.status(500).json({
            message:
                error?.message ||
                "Something went wrong while generating interview.",
        });
    }
}

async function generateProjectReportController(req, res) {
    try {
        const {
            projectLinks,
            selfDescription = "",
            jobDescription = "",
        } = req.body;

        const { urls, projectContexts } = await fetchMultipleProjects(projectLinks);
        if (!urls.length) {
            return res.status(400).json({
                message: "Please enter at least one valid project link (e.g., https://github.com/user/repo or a live demo URL).",
            });
        }

        const resumeText = await extractResumeText(req.file);

        const aiReport = await generateProjectInterviewReport({
            projectContexts,
            selfDescription: selfDescription.trim(),
            jobDescription: jobDescription.trim(),
            resume: resumeText,
        });

        const interviewReport = await InterviewReport.create({
            user: req.user.id,
            reportType: "project",
            resume: resumeText,
            jobDescription: jobDescription.trim() || `Project-based interview preparation for ${projectContexts.map((p) => p.name || p.url).join(", ")}`,
            selfDescription: selfDescription.trim(),
            projectLinks: urls,
            projectContexts,
            ...aiReport,
        });

        return res.status(201).json({
            message: "Project interview questions generated successfully.",
            interviewReport,
        });
    } catch (error) {
        console.error("GENERATE PROJECT REPORT ERROR:", error);
        return res.status(500).json({
            message: error?.message || "Something went wrong while analyzing your project link.",
        });
    }
}

async function addProjectLinksToReportController(req, res) {
    try {
        const { interviewId } = req.params;
        const { projectLinks } = req.body;

        const interviewReport = await InterviewReport.findOne({
            _id: interviewId,
            user: req.user.id,
        });

        if (!interviewReport) {
            return res.status(404).json({
                message: "Interview report not found.",
            });
        }

        const { urls, projectContexts } = await fetchMultipleProjects(projectLinks);
        if (!urls.length) {
            return res.status(400).json({
                message: "Please provide at least one valid http/https project URL.",
            });
        }

        const { projectQuestions, detectedTopics } = await generateProjectQuestionsOnly({
            projectContexts,
            role: interviewReport.title || "Software Developer",
            selfDescription: interviewReport.selfDescription || "",
            jobDescription: interviewReport.jobDescription || "",
        });

        interviewReport.projectLinks = urls;
        interviewReport.projectContexts = projectContexts;
        interviewReport.projectQuestions = projectQuestions;
        if (Array.isArray(detectedTopics) && detectedTopics.length) {
            interviewReport.detectedTopics = [
                ...new Set([...(interviewReport.detectedTopics || []), ...detectedTopics]),
            ].slice(0, 10);
        }

        await interviewReport.save();

        return res.status(200).json({
            message: "Project questions generated successfully.",
            interviewReport,
        });
    } catch (error) {
        console.error("ADD PROJECT LINKS ERROR:", error);
        return res.status(500).json({
            message: error?.message || "Unable to analyze project links.",
        });
    }
}

async function getTopicQuestionsController(req, res) {
    try {
        const { interviewId } = req.params;
        const { topic, forceRefresh } = req.body;

        const cleanTopic = String(topic || "").trim();
        if (!cleanTopic || cleanTopic.length < 2) {
            return res.status(400).json({
                message: "Please provide a valid topic name.",
            });
        }

        const interviewReport = await InterviewReport.findOne({
            _id: interviewId,
            user: req.user.id,
        });

        if (!interviewReport) {
            return res.status(404).json({
                message: "Interview report not found.",
            });
        }

        // Return cached 10 questions if already generated
        if (!forceRefresh && Array.isArray(interviewReport.topicQuestions)) {
            const existing = interviewReport.topicQuestions.find(
                (group) => group.topic.toLowerCase() === cleanTopic.toLowerCase()
            );
            if (existing && existing.questions?.length >= 10) {
                return res.status(200).json({
                    message: "Topic questions fetched from cache.",
                    topic: existing.topic,
                    questions: existing.questions,
                    interviewReport,
                });
            }
        }

        const result = await generateTopicQuestions({
            topic: cleanTopic,
            role: interviewReport.title || "Software Developer",
            resume: interviewReport.resume || "",
            selfDescription: interviewReport.selfDescription || "",
            jobDescription: interviewReport.jobDescription || "",
            projectContexts: interviewReport.projectContexts || [],
        });

        if (!Array.isArray(interviewReport.topicQuestions)) {
            interviewReport.topicQuestions = [];
        }

        const idx = interviewReport.topicQuestions.findIndex(
            (group) => group.topic.toLowerCase() === cleanTopic.toLowerCase()
        );
        const newEntry = {
            topic: cleanTopic,
            questions: result.questions,
            generatedAt: new Date(),
        };

        if (idx >= 0) {
            interviewReport.topicQuestions[idx] = newEntry;
        } else {
            interviewReport.topicQuestions.push(newEntry);
        }

        if (!Array.isArray(interviewReport.detectedTopics)) {
            interviewReport.detectedTopics = [];
        }
        if (!interviewReport.detectedTopics.some((t) => t.toLowerCase() === cleanTopic.toLowerCase())) {
            interviewReport.detectedTopics.push(cleanTopic);
        }

        await interviewReport.save();

        return res.status(200).json({
            message: "Topic questions generated successfully.",
            topic: cleanTopic,
            questions: result.questions,
            interviewReport,
        });
    } catch (error) {
        console.error("TOPIC QUESTIONS ERROR:", error);
        return res.status(500).json({
            message: error?.message || "Unable to generate topic questions.",
        });
    }
}

async function getInterviewReportByIdController(
    req,
    res
) {
    try {
        const { interviewId } = req.params;

        const interviewReport =
            await InterviewReport.findOne({
                _id: interviewId,
                user: req.user.id,
            });

        if (!interviewReport) {
            return res.status(404).json({
                message: "Interview report not found.",
            });
        }

        return res.status(200).json({
            message: "Interview report fetched successfully.",
            interviewReport,
        });
    } catch (error) {
        console.error(
            "GET INTERVIEW ERROR:",
            error
        );

        return res.status(500).json({
            message: "Unable to fetch interview report.",
        });
    }
}

async function getAllInterviewReportsController(
    req,
    res
) {
    try {
        const interviewReports =
            await InterviewReport.find({
                user: req.user.id,
            }).sort({
                createdAt: -1,
            });

        return res.status(200).json({
            message: "Interview reports fetched successfully.",
            interviewReports,
        });
    } catch (error) {
        console.error(
            "GET ALL INTERVIEWS ERROR:",
            error
        );

        return res.status(500).json({
            message: "Unable to fetch interview reports.",
        });
    }
}

async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params;
    try {
        await connectToDB().catch(() => {});

        const userId = req.user?.id || req.user?._id;
        let interviewReport = null;

        if (userId) {
            interviewReport = await InterviewReport.findOne({
                _id: interviewReportId,
                user: userId,
            }).catch(() => null);
        }

        if (!interviewReport) {
            interviewReport = await InterviewReport.findById(interviewReportId).catch(() => null);
        }

        const resumeText = interviewReport?.resume || "";
        const jobDescription = interviewReport?.jobDescription || "";
        const selfDescription = interviewReport?.selfDescription || "";

        const pdfBuffer = await generateResumePdf({
            resume: resumeText,
            jobDescription,
            selfDescription,
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="resume-${interviewReportId}.pdf"`
        );
        res.setHeader("Content-Length", pdfBuffer.length);

        return res.send(pdfBuffer);
    } catch (error) {
        console.error("GENERATE PDF ERROR:", error);

        // Guaranteed fallback generation: never crash or return 500 to the client
        try {
            const fallbackBuffer = await generateResumePdfWithPdfKit({
                resume: "Candidate",
                jobDescription: "Software Professional",
                selfDescription: "Experienced Software Engineer",
            });

            res.setHeader("Content-Type", "application/pdf");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="resume-${interviewReportId || 'candidate'}.pdf"`
            );
            res.setHeader("Content-Length", fallbackBuffer.length);

            return res.send(fallbackBuffer);
        } catch (fallbackError) {
            console.error("Fallback PDF error:", fallbackError);
            return res.status(500).json({
                message: "Unable to generate resume PDF at this time.",
            });
        }
    }
}

async function evaluateAnswerController(req, res) {
    try {
        const { question, answer, intention, modelAnswer, role } = req.body;
        if (!question || !answer) {
            return res.status(400).json({
                message: "Question and answer are required.",
            });
        }

        const feedback = await evaluateAnswer({
            question,
            answer,
            intention,
            modelAnswer,
            role,
        });

        return res.status(200).json({
            message: "Answer evaluated successfully.",
            feedback,
        });
    } catch (error) {
        console.error("EVALUATE ANSWER ERROR:", error);
        return res.status(500).json({
            message: "Unable to evaluate answer.",
        });
    }
}

async function voiceInterviewTurnController(req, res) {
    try {
        const {
            interviewId,
            role,
            resume,
            selfDescription,
            jobDescription,
            history = [],
            currentQuestion = "",
            userAnswer = "",
            questionNumber = 1,
            totalQuestions = 5,
            focus = "mixed",
            fillerWords = 0,
            durationSeconds = 0,
            forceEnd = false,
        } = req.body;

        let report = null;
        if (interviewId) {
            report = await InterviewReport.findOne({
                _id: interviewId,
                user: req.user.id,
            }).catch(() => null);
        }

        const resolvedFocus = ["mixed", "technical", "behavioral", "project"].includes(focus)
            ? focus
            : "mixed";

        let availableQuestions = [];
        if (report) {
            if (resolvedFocus === "technical") {
                availableQuestions = report.technicalQuestions || [];
            } else if (resolvedFocus === "behavioral") {
                availableQuestions = report.behavioralQuestions || [];
            } else if (resolvedFocus === "project") {
                availableQuestions = [
                    ...(report.projectQuestions || []),
                    ...(report.technicalQuestions || []).slice(0, 4),
                ];
            } else {
                availableQuestions = [
                    ...(report.technicalQuestions || []).slice(0, 4),
                    ...(report.projectQuestions || []).slice(0, 3),
                    ...(report.behavioralQuestions || []).slice(0, 4),
                ];
            }
        }

        const turn = await conductVoiceInterviewTurn({
            role: role || report?.title || "Software Developer",
            resume: resume ?? report?.resume ?? "",
            selfDescription: selfDescription ?? report?.selfDescription ?? "",
            jobDescription: jobDescription ?? report?.jobDescription ?? "",
            projectContexts: report?.projectContexts || [],
            history: Array.isArray(history) ? history : [],
            currentQuestion: String(currentQuestion || ""),
            userAnswer: String(userAnswer || ""),
            questionNumber: Math.max(1, Number(questionNumber) || 1),
            totalQuestions: Math.max(2, Math.min(12, Number(totalQuestions) || 5)),
            focus: resolvedFocus,
            fillerWords: Math.max(0, Number(fillerWords) || 0),
            durationSeconds: Math.max(0, Number(durationSeconds) || 0),
            availableQuestions,
            forceEnd: Boolean(forceEnd),
        });

        return res.status(200).json({
            message: "Voice interview turn completed.",
            turn,
        });
    } catch (error) {
        console.error("VOICE INTERVIEW TURN ERROR:", error);
        return res.status(500).json({
            message: error?.message || "Unable to process voice interview turn.",
        });
    }
}

module.exports = {
    generateInterViewReportController,
    generateProjectReportController,
    addProjectLinksToReportController,
    getTopicQuestionsController,
    voiceInterviewTurnController,
    getInterviewReportByIdController,
    getAllInterviewReportsController,
    generateResumePdfController,
    evaluateAnswerController,
};