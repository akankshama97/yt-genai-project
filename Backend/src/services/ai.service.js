const { GoogleGenAI } = require("@google/genai");
const { z } = require("zod");
const { zodToJsonSchema } = require("zod-to-json-schema");
let puppeteer = null;
try {
    puppeteer = require("puppeteer");
} catch {
    puppeteer = null;
}
let PDFDocument = null;
try {
    PDFDocument = require("pdfkit");
} catch {
    PDFDocument = null;
}
const fs = require("fs");
const { formatProjectsForPrompt } = require("./project.service");
const { getFallbackTopicQuestions } = require("./topicQuestions.bank");


const GOOGLE_API_KEY =
    process.env.GOOGLE_GENAI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    "";

const GEMINI_MODEL =
    process.env.GEMINI_MODEL ||
    "gemini-flash-lite-latest";

const ai = GOOGLE_API_KEY
    ? new GoogleGenAI({
        apiKey: GOOGLE_API_KEY,
    })
    : null;

const questionItemSchema = z.object({
    question: z.string(),
    intention: z.string(),
    answer: z.string(),
    difficulty: z.string().optional(),
    topic: z.string().optional(),
});

const resumeAnalysisSchema = z.object({
    overallScore: z.number().min(0).max(100),
    strengthLevel: z.enum(["Weak", "Needs Improvement", "Average", "Strong", "Very Strong"]),
    verdict: z.string(),
    hasResume: z.boolean().optional(),
    metrics: z.object({
        impactAndMetrics: z.number().min(0).max(100),
        technicalDepth: z.number().min(0).max(100),
        structureAndClarity: z.number().min(0).max(100),
        atsCompatibility: z.number().min(0).max(100),
        projectQuality: z.number().min(0).max(100),
    }),
    sectionAudit: z.array(
        z.object({
            section: z.string(),
            status: z.enum(["strong", "weak", "missing"]),
            feedback: z.string(),
        })
    ),
    strongPoints: z.array(z.string()),
    weakPoints: z.array(z.string()),
    missingElements: z.array(z.string()),
    actionableTips: z.array(z.string()),
});

const skillAnalysisSchema = z.object({
    name: z.string(),
    level: z.number().min(0).max(100),
    status: z.enum(["strong", "partial", "missing"]),
});

const analysisSchema = z.object({
    matchScore: z.number().min(0).max(100),
    summary: z.string(),
    skills: z.array(skillAnalysisSchema),
    strengths: z.array(z.string()),
    gaps: z.array(z.string()),
    focusAreas: z.array(z.string()),
});

const answerFeedbackSchema = z.object({
    score: z.number().min(1).max(10),
    whatWasGood: z.string(),
    whatToImprove: z.string(),
});

const voiceSummarySchema = z.object({
    overallScore: z.number().min(1).max(10),
    readinessLevel: z.enum([
        "Needs More Practice",
        "Developing",
        "Interview Ready",
        "Strong Candidate",
    ]),
    summary: z.string(),
    strengths: z.array(z.string()),
    improvements: z.array(z.string()),
    recommendation: z.string(),
});

const voiceTurnResponseSchema = z.object({
    tutorReply: z.string(),
    evaluation: z
        .object({
            score: z.number().min(1).max(10),
            whatWasGood: z.string(),
            whatToImprove: z.string(),
            speakingTip: z.string(),
        })
        .nullable()
        .optional(),
    nextQuestion: z.string().nullable().optional(),
    isFollowUp: z.boolean().optional(),
    isSessionComplete: z.boolean(),
    finalSummary: voiceSummarySchema.nullable().optional(),
});

const topicQuestionsResponseSchema = z.object({
    topic: z.string(),
    questions: z.array(questionItemSchema),
});

const projectQuestionsResponseSchema = z.object({
    projectQuestions: z.array(questionItemSchema),
    detectedTopics: z.array(z.string()).optional(),
    title: z.string().optional(),
});

const interviewReportSchema = z.object({
    matchScore: z
        .number()
        .min(0)
        .max(100),

    analysis: analysisSchema.optional(),

    resumeAnalysis: resumeAnalysisSchema.optional(),

    technicalQuestions: z.array(questionItemSchema),

    behavioralQuestions: z.array(questionItemSchema),

    projectQuestions: z.array(questionItemSchema).optional(),

    detectedTopics: z.array(z.string()).optional(),

    skillGaps: z.array(
        z.object({
            skill: z.string(),
            severity: z.enum([
                "low",
                "medium",
                "high",
            ]),
        })
    ),

    preparationPlan: z.array(
        z.object({
            day: z.number(),
            focus: z.string(),
            tasks: z.array(z.string()),
        })
    ),

    title: z.string(),
});



function cleanText(value) {
    if (!value) {
        return "";
    }

    return String(value)
        .replace(/\s+/g, " ")
        .trim();
}


function getKeywords(text) {
    const stopWords = new Set([
        "the",
        "and",
        "for",
        "with",
        "that",
        "this",
        "from",
        "have",
        "has",
        "are",
        "was",
        "will",
        "you",
        "your",
        "our",
        "their",
        "they",
        "but",
        "not",
        "can",
        "job",
        "role",
        "work",
        "experience",
        "years",
        "looking",
        "developer",
        "candidate",
        "using",
        "into",
        "about",
        "should",
        "must",
        "who",
        "what",
        "where",
        "when",
        "how",
    ]);

    return [
        ...new Set(
            cleanText(text)
                .toLowerCase()
                .replace(/[^a-z0-9+#.\- ]/g, " ")
                .split(/\s+/)
                .filter(
                    (word) =>
                        word.length >= 3 &&
                        !stopWords.has(word)
                )
        ),
    ];
}


function getMatchedKeywords(
    jobDescription,
    candidateText
) {
    const jobKeywords =
        getKeywords(jobDescription);

    const candidateKeywords =
        getKeywords(candidateText);

    return jobKeywords.filter((keyword) =>
        candidateKeywords.includes(keyword)
    );
}


function calculateMatchScore(
    jobDescription,
    selfDescription,
    resume
) {
    const candidateText = [
        selfDescription,
        resume,
    ].join(" ");

    const jobKeywords =
        getKeywords(jobDescription);

    const matchedKeywords =
        getMatchedKeywords(
            jobDescription,
            candidateText
        );

    if (!jobKeywords.length) {
        return 70;
    }

    const percentage =
        (matchedKeywords.length /
            jobKeywords.length) *
        100;

    return Math.max(
        45,
        Math.min(
            95,
            Math.round(percentage)
        )
    );
}


function detectRole(jobDescription) {
    const text =
        cleanText(jobDescription)
            .toLowerCase();

    if (
        text.includes("full stack") ||
        text.includes("fullstack")
    ) {
        return "Full Stack Developer";
    }

    if (text.includes("frontend") ||
        text.includes("front-end") ||
        text.includes("react")) {
        return "Frontend Developer";
    }

    if (
        text.includes("backend") ||
        text.includes("back-end") ||
        text.includes("node.js") ||
        text.includes("nodejs")
    ) {
        return "Backend Developer";
    }

    if (
        text.includes("java developer") ||
        text.includes("spring boot")
    ) {
        return "Java Developer";
    }

    if (
        text.includes("python") ||
        text.includes("django") ||
        text.includes("flask")
    ) {
        return "Python Developer";
    }

    if (
        text.includes("data analyst") ||
        text.includes("analytics")
    ) {
        return "Data Analyst";
    }

    if (
        text.includes("software engineer") ||
        text.includes("software developer")
    ) {
        return "Software Engineer";
    }

    return "Software Developer";
}


function detectSkills(jobDescription) {
    const knownSkills = [
        "JavaScript",
        "TypeScript",
        "React",
        "Next.js",
        "Node.js",
        "Express.js",
        "MongoDB",
        "SQL",
        "PostgreSQL",
        "MySQL",
        "REST API",
        "Git",
        "GitHub",
        "HTML",
        "CSS",
        "Tailwind CSS",
        "Redux",
        "Docker",
        "AWS",
        "Java",
        "Spring Boot",
        "Python",
        "Django",
        "Flask",
        "C++",
        "Data Structures",
        "Algorithms",
        "System Design",
    ];

    const lower =
        cleanText(jobDescription)
            .toLowerCase();

    return knownSkills.filter((skill) =>
        lower.includes(
            skill.toLowerCase()
        )
    );
}


function detectMissingSkills(
    jobDescription,
    candidateText
) {
    const requiredSkills =
        detectSkills(jobDescription);

    const candidateLower =
        cleanText(candidateText)
            .toLowerCase();

    return requiredSkills.filter(
        (skill) =>
            !candidateLower.includes(
                skill.toLowerCase()
            )
    );
}


function getStrengthLevel(score) {
    if (score >= 85) return "Very Strong";
    if (score >= 70) return "Strong";
    if (score >= 55) return "Average";
    if (score >= 40) return "Needs Improvement";
    return "Weak";
}

function clampScore(value) {
    return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
}

function computeFallbackResumeAnalysis({
    resume = "",
    selfDescription = "",
    jobDescription = "",
    projectContexts = [],
}) {
    const rawResume = cleanText(resume);
    const hasResume = rawResume.length >= 60;
    const textToAnalyze = hasResume ? rawResume : cleanText(selfDescription);
    const lower = textToAnalyze.toLowerCase();
    const wordCount = textToAnalyze ? textToAnalyze.split(/\s+/).filter(Boolean).length : 0;

    // 1. Contact & Links
    const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(textToAnalyze);
    const hasPhone = /(?:\+?\d{1,3}[\s-]?)?(?:\d[\s-]?){10,}/.test(textToAnalyze);
    const hasGithub = /github\.com/i.test(textToAnalyze) || projectContexts.some((p) => p.type === "github");
    const hasLinkedIn = /linkedin\.com/i.test(textToAnalyze);
    const hasLiveProjectLink =
        /https?:\/\/|vercel\.app|netlify\.app|onrender\.com/i.test(textToAnalyze) ||
        projectContexts.length > 0;

    // 2. Impact & Quantified Metrics
    const metricsMatches = textToAnalyze.match(
        /\b\d+(?:\.\d+)?\s*(?:%|\+|x|k|m|ms|sec|seconds|users|requests|clients|projects|months|years|hours|days)\b/gi
    ) || [];
    const actionVerbs = [
        "built", "developed", "designed", "implemented", "optimized", "reduced",
        "increased", "improved", "launched", "deployed", "automated", "led",
        "architected", "created", "engineered", "integrated", "scaled", "migrated",
    ];
    const usedActionVerbs = actionVerbs.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(lower));

    let impactScore = 30;
    impactScore += Math.min(35, metricsMatches.length * 8);
    impactScore += Math.min(25, usedActionVerbs.length * 4);
    if (wordCount >= 180) impactScore += 10;
    if (!hasResume) impactScore = Math.min(impactScore, 60);
    impactScore = clampScore(impactScore);

    // 3. Technical Depth
    const allKnownTech = [
        "javascript", "typescript", "react", "next.js", "vue", "angular", "node.js",
        "express", "mongodb", "sql", "postgresql", "mysql", "redis", "docker", "aws",
        "git", "github", "rest api", "graphql", "python", "django", "flask", "java",
        "spring boot", "c++", "html", "css", "tailwind", "redux", "jwt", "firebase",
        "ci/cd", "testing", "jest", "typescript", "data structures", "algorithms",
    ];
    const matchedTech = allKnownTech.filter((t) => lower.includes(t));
    const jdSkills = detectSkills(jobDescription);
    const jdMatched = jdSkills.filter((s) => lower.includes(s.toLowerCase()));

    let technicalDepth = 25 + Math.min(50, matchedTech.length * 5);
    if (jdSkills.length > 0) {
        technicalDepth += Math.round((jdMatched.length / jdSkills.length) * 20);
    } else if (projectContexts.length > 0) {
        technicalDepth += 10;
    }
    technicalDepth = clampScore(technicalDepth);

    // 4. Section Detection
    const hasSummary = /\b(summary|objective|profile|about me)\b/i.test(lower);
    const hasSkills = /\b(skills|technologies|tech stack|technical skills)\b/i.test(lower) || matchedTech.length >= 4;
    const hasExperience = /\b(experience|internship|intern|work history|employment|software engineer|developer at)\b/i.test(lower);
    const hasProjects = /\b(projects|project|built|developed|github)\b/i.test(lower) || projectContexts.length > 0;
    const hasEducation = /\b(education|b\.tech|b\.e\.|bachelor|master|m\.tech|bca|mca|b\.sc|university|college|cgpa|gpa)\b/i.test(lower);
    const hasAchievements = /\b(achievement|certification|certificate|award|hackathon|leetcode|rank|honor|publication)\b/i.test(lower);

    // 5. Structure & Clarity
    let structureScore = 30;
    if (hasResume) {
        if (wordCount >= 220 && wordCount <= 900) structureScore += 25;
        else if (wordCount >= 120 && wordCount < 220) structureScore += 15;
        else if (wordCount > 900) structureScore += 10;
    } else {
        structureScore += wordCount >= 40 ? 12 : 5;
    }
    const sectionCount = [hasSummary, hasSkills, hasExperience, hasProjects, hasEducation, hasAchievements].filter(Boolean).length;
    structureScore += Math.min(35, sectionCount * 6);
    if (hasEmail && hasPhone) structureScore += 10;
    structureScore = clampScore(structureScore);

    // 6. ATS Compatibility
    let atsScore = hasResume ? 35 : 25;
    if (hasSkills) atsScore += 15;
    if (hasEducation) atsScore += 10;
    if (hasProjects) atsScore += 10;
    if (hasExperience) atsScore += 10;
    if (hasEmail) atsScore += 8;
    if (jdSkills.length > 0) {
        atsScore += Math.round((jdMatched.length / jdSkills.length) * 12);
    } else {
        atsScore += Math.min(12, matchedTech.length * 2);
    }
    atsScore = clampScore(atsScore);

    // 7. Project Quality
    let projectQuality = 25;
    if (hasProjects) projectQuality += 25;
    if (hasGithub) projectQuality += 20;
    if (hasLiveProjectLink) projectQuality += 15;
    if (projectContexts.some((p) => p.fetchedOk && p.readmeSnippet)) projectQuality += 15;
    projectQuality = clampScore(projectQuality);

    const overallScore = clampScore(
        impactScore * 0.25 +
        technicalDepth * 0.25 +
        structureScore * 0.15 +
        atsScore * 0.2 +
        projectQuality * 0.15
    );
    const strengthLevel = getStrengthLevel(overallScore);

    const sectionAudit = [
        {
            section: "Contact & Profile Links",
            status: hasEmail && (hasGithub || hasLinkedIn) ? "strong" : hasEmail || hasPhone || hasGithub || hasLinkedIn ? "weak" : "missing",
            feedback: hasEmail && hasGithub && hasLinkedIn
                ? "Email, GitHub, and LinkedIn are present — easy for recruiters to reach and verify your work."
                : !hasResume
                    ? "Upload your resume PDF to verify contact details, GitHub, LinkedIn, and portfolio links."
                    : "Include email, phone, LinkedIn, and GitHub/portfolio URLs clearly in your header.",
        },
        {
            section: "Professional Summary",
            status: hasSummary ? "strong" : hasResume ? "missing" : "weak",
            feedback: hasSummary
                ? "Summary section detected, helping recruiters scan your role fit quickly."
                : "Add a crisp 2–3 line summary mentioning your target role, strongest stack, and standout impact.",
        },
        {
            section: "Technical Skills",
            status: matchedTech.length >= 6 ? "strong" : matchedTech.length >= 3 ? "weak" : "missing",
            feedback: matchedTech.length >= 6
                ? `Strong technical coverage (${matchedTech.length} relevant technologies detected).`
                : "Group your skills clearly (Languages, Frameworks, Databases, Tools) and align them with the target JD.",
        },
        {
            section: "Projects & Links",
            status: hasProjects && (hasGithub || hasLiveProjectLink) ? "strong" : hasProjects ? "weak" : "missing",
            feedback: hasProjects && (hasGithub || hasLiveProjectLink)
                ? "Projects are backed by verifiable links — strong signal for technical interviewers."
                : hasProjects
                    ? "Projects are mentioned, but adding live demo links, GitHub repos, and tech/impact bullets will make them much stronger."
                    : "Add 2–3 solid projects with tech stack, architecture highlights, GitHub/live URLs, and measurable results.",
        },
        {
            section: "Experience / Internships",
            status: hasExperience ? (metricsMatches.length >= 2 ? "strong" : "weak") : "missing",
            feedback: hasExperience
                ? metricsMatches.length >= 2
                    ? "Experience section includes measurable outcomes and strong engineering context."
                    : "Experience is present, but bullets should quantify results (e.g., latency %, users, bugs reduced)."
                : "No formal experience detected. Highlight freelance work, open-source PRs, hackathons, or major team projects.",
        },
        {
            section: "Education",
            status: hasEducation ? "strong" : "missing",
            feedback: hasEducation
                ? "Education details are clearly included."
                : "Add degree, institution, graduation year, and relevant coursework (or strong CGPA).",
        },
        {
            section: "Achievements & Certifications",
            status: hasAchievements ? "strong" : "missing",
            feedback: hasAchievements
                ? "Achievements/certifications add helpful credibility and differentiation."
                : "Consider adding coding profiles (LeetCode/Codeforces), hackathon wins, or relevant certifications.",
        },
    ];

    const strongPoints = [];
    if (matchedTech.length >= 5) strongPoints.push(`Clear exposure to ${matchedTech.length}+ core technologies (${matchedTech.slice(0, 5).join(", ")}).`);
    if (metricsMatches.length >= 2) strongPoints.push(`Good use of quantifiable impact metrics (${metricsMatches.slice(0, 3).join(", ")}).`);
    if (usedActionVerbs.length >= 4) strongPoints.push(`Strong action-oriented phrasing (${usedActionVerbs.slice(0, 4).join(", ")}).`);
    if (hasGithub || hasLiveProjectLink) strongPoints.push("Includes verifiable project/code links that build recruiter trust.");
    if (hasEducation && hasProjects) strongPoints.push("Core resume sections (education and projects) are present.");
    if (!strongPoints.length) strongPoints.push("Provides a starting foundation of your skills and background that can be strengthened quickly.");

    const weakPoints = [];
    if (!hasResume) weakPoints.push("No resume PDF was uploaded, so formatting, layout, and full ATS audit are limited to your summary text.");
    if (metricsMatches.length < 2) weakPoints.push("Lacks quantified achievements — recruiters look for numbers (%, speedups, users, scale).");
    if (usedActionVerbs.length < 3) weakPoints.push("Bullet points can use stronger engineering action verbs (Built, Optimized, Designed, Scaled).");
    if (jdSkills.length > 0 && jdMatched.length < jdSkills.length) {
        const missing = jdSkills.filter((s) => !jdMatched.includes(s)).slice(0, 4);
        weakPoints.push(`Missing key job-description keywords: ${missing.join(", ")}.`);
    }
    if (hasResume && wordCount < 200) weakPoints.push("Resume appears short/thin — important technical details or project impact may be under-explained.");
    if (hasResume && wordCount > 950) weakPoints.push("Resume appears verbose — tighten bullets to stay crisp and scannable (1 page for freshers/early career).");
    if (!weakPoints.length) weakPoints.push("Minor polish opportunities remain in tailoring bullet points specifically to each target job description.");

    const missingElements = [];
    if (!hasEmail || !hasPhone) missingElements.push("Complete contact details (professional email & phone number)");
    if (!hasGithub) missingElements.push("GitHub repository or profile link");
    if (!hasLinkedIn) missingElements.push("LinkedIn profile URL");
    if (!hasLiveProjectLink) missingElements.push("Live deployed project demo URLs");
    if (!hasSummary) missingElements.push("Short 2–3 line role-targeted professional summary");
    if (!hasAchievements) missingElements.push("Achievements, hackathons, certifications, or DSA profile stats");
    if (metricsMatches.length === 0) missingElements.push("Measurable numbers/outcomes inside project and experience bullets");

    const actionableTips = [
        "Rewrite every project/experience bullet using the formula: Action Verb + What You Built + Tech Used + Measurable Result.",
        !hasGithub || !hasLiveProjectLink
            ? "Add working GitHub and live demo links for your top 2–3 projects (and ensure clean READMEs with screenshots)."
            : "Verify every linked GitHub repo has a clear README, architecture diagram, and setup instructions.",
        jdSkills.length > 0 && jdMatched.length < jdSkills.length
            ? `Naturally include missing JD skills (${jdSkills.filter((s) => !jdMatched.includes(s)).slice(0, 3).join(", ")}) only if you have practiced them.`
            : "Keep a crisp 'Technical Skills' section grouped by Languages, Frontend, Backend, Databases, and Tools.",
        "Keep layout single-column, clean PDF text (no tables/graphics blocking ATS parsers), and strictly 1 page if under 3 years of experience.",
        "Put your strongest deployed project and internship near the top so a recruiter sees your best proof within 6 seconds.",
    ];

    const verdict = !hasResume
        ? `Estimated profile strength is ${overallScore}/100 (${strengthLevel}) based on your text summary. Upload your actual resume PDF for a complete ATS, formatting, and section-by-section strength check.`
        : overallScore >= 75
            ? `Your resume is ${strengthLevel} (${overallScore}/100). It shows solid technical depth and structure—polishing quantified impact and JD keywords can push it to shortlist-ready top tier.`
            : overallScore >= 55
                ? `Your resume is ${strengthLevel} (${overallScore}/100). The foundation is decent, but adding measurable metrics, stronger project proof, and missing ATS elements will significantly raise shortlist chances.`
                : `Your resume currently scores ${overallScore}/100 (${strengthLevel}). It is missing important high-impact elements—focus on the weak points and actionable tips below before applying widely.`;

    return {
        overallScore,
        strengthLevel,
        verdict,
        hasResume,
        metrics: {
            impactAndMetrics: impactScore,
            technicalDepth,
            structureAndClarity: structureScore,
            atsCompatibility: atsScore,
            projectQuality,
        },
        sectionAudit,
        strongPoints: strongPoints.slice(0, 6),
        weakPoints: weakPoints.slice(0, 6),
        missingElements: missingElements.slice(0, 6),
        actionableTips: actionableTips.slice(0, 6),
    };
}

function detectTopicsForReport({
    jobDescription = "",
    resume = "",
    selfDescription = "",
    projectContexts = [],
}) {
    const combined = [
        jobDescription,
        resume,
        selfDescription,
        ...projectContexts.map((p) =>
            [p.name, p.description, ...(p.techStack || []), ...(p.languages || []), ...(p.topics || [])].join(" ")
        ),
    ]
        .join(" ")
        .toLowerCase();

    const topics = [];
    const add = (name) => {
        if (!topics.includes(name)) topics.push(name);
    };

    if (/javascript|typescript|\bjs\b|\bts\b|ecmascript|react|next\.js|node/.test(combined)) {
        add("JavaScript");
    }
    if (/react|next\.js|redux|frontend|front-end|vite|vue|angular/.test(combined)) {
        add("React");
    }
    if (/node|express|backend|back-end|rest api|graphql|api|jwt/.test(combined)) {
        add("Node.js & Express");
    }
    if (/mongo|sql|postgres|mysql|database|dbms|firebase|supabase|prisma|redis/.test(combined)) {
        add("Databases (SQL & MongoDB)");
    }
    if (/python|django|flask|fastapi|pandas|numpy|ml|ai/.test(combined)) {
        add("Python");
    }
    if (/java\b|spring boot|spring\b|jvm|hibernate/.test(combined)) {
        add("Java & Spring Boot");
    }

    // Always include essential core interview pillars so almost every topic is covered
    add("Data Structures & Algorithms");
    add("System Design");
    add("HTML, CSS & Web Fundamentals");
    add("Git, DevOps & Security");
    add("Behavioral & HR");

    // Ensure at least JavaScript, React, Node.js & Databases appear for web/generic roles
    if (topics.length <= 5) {
        add("JavaScript");
        add("React");
        add("Node.js & Express");
        add("Databases (SQL & MongoDB)");
    }

    return topics.slice(0, 9);
}

function createProjectQuestions(projectContexts = [], role = "Software Developer") {
    const primary = projectContexts[0];
    const projectName = primary?.name || "your project";
    const stackList = [
        ...new Set(projectContexts.flatMap((p) => p.techStack || [])),
    ];
    const stackText = stackList.length ? stackList.slice(0, 5).join(", ") : "your chosen tech stack";
    const primaryTech = stackList[0] || "your primary framework";
    const secondTech = stackList[1] || "your backend/database";

    return [
        {
            question: `Walk me through the end-to-end architecture of "${projectName}". What happens from a user action to the final response?`,
            intention: "Tests whether you genuinely built and understand the full flow of the project.",
            answer: `Describe the major layers (UI, state/client API, backend routes/controllers, auth middleware, database/external APIs, and deployment). Explain data flow cleanly from trigger to UI update and mention why the architecture fits the problem.`,
            difficulty: "Easy",
            topic: "Project Architecture",
        },
        {
            question: `Why did you choose ${stackText} for "${projectName}" instead of alternatives?`,
            intention: "Evaluates technology decision-making and awareness of trade-offs.",
            answer: `Compare ${primaryTech} and ${secondTech} against at least one realistic alternative (e.g., SQL vs NoSQL, REST vs GraphQL, Context vs Redux). Explain your decision based on requirements, speed of iteration, scalability, and team familiarity.`,
            difficulty: "Medium",
            topic: "Tech Stack Decisions",
        },
        {
            question: `What was the hardest bug or technical challenge you faced while building "${projectName}", and how did you debug it?`,
            intention: "Checks real ownership and systematic debugging ability.",
            answer: `Walk through the exact symptom, the hypotheses you tested, the tools/logs you used to isolate the root cause, the fix you implemented, and what safeguard you added so it wouldn't regress.`,
            difficulty: "Medium",
            topic: "Debugging & Problem Solving",
        },
        {
            question: `If "${projectName}" suddenly got 100x more users tomorrow, what would break first and how would you scale it?`,
            intention: "Assesses scalability thinking grounded in your own codebase.",
            answer: `Identify real bottlenecks (DB queries/indexes, single server instance, slow third-party API calls, uncached reads, large payloads). Propose concrete fixes: caching (Redis/CDN), DB indexing/pagination, horizontal scaling, queues for heavy work, and rate limiting.`,
            difficulty: "Hard",
            topic: "Scalability",
        },
        {
            question: `How did you handle security in "${projectName}" (auth, validation, secrets, CORS, and abuse prevention)?`,
            intention: "Checks production security maturity.",
            answer: `Cover authentication/authorization checks on protected routes, server-side input validation, storing API keys strictly in environment variables, secure cookies/tokens, strict CORS, and protection against injection/XSS/SSRF where relevant.`,
            difficulty: "Medium",
            topic: "Security",
        },
        {
            question: `How did you design your data model / state structure in "${projectName}"? What would you change now?`,
            intention: "Evaluates practical modeling and reflective engineering.",
            answer: `Explain the core entities/collections/tables or frontend state shape, relationships, validation rules, and indexing. Honestly highlight one schema or state decision you'd refactor for maintainability or performance.`,
            difficulty: "Medium",
            topic: "Data Modeling",
        },
        {
            question: `How does "${projectName}" handle errors, slow networks, API failures, and empty/edge-case states?`,
            intention: "Tests resilience and real-world user experience care.",
            answer: `Explain loading states, inline validation, retry or graceful fallback behavior when an external API fails, centralized error handling on the backend, and helpful non-technical messages for users.`,
            difficulty: "Medium",
            topic: "Reliability & Edge Cases",
        },
        {
            question: `How did you optimize performance and bundle/response speed in "${projectName}"?`,
            intention: "Checks practical performance profiling habits.",
            answer: `Discuss frontend optimizations (code splitting, lazy loading, avoiding extra re-renders, image optimization) and backend optimizations (async parallelism, selective DB fields, caching, timeouts, streaming/pagination).`,
            difficulty: "Medium",
            topic: "Performance",
        },
        {
            question: `How is "${projectName}" tested and deployed? Walk through your CI/CD or deployment workflow.`,
            intention: "Evaluates production shipping discipline as a " + role + ".",
            answer: `Describe your Git workflow, environment configuration (dev vs prod), build checks/linting/tests, hosting platform, logging, and how you verify or roll back if a deployment breaks.`,
            difficulty: "Easy",
            topic: "Deployment & Testing",
        },
        {
            question: `If you had two more weeks to work on "${projectName}", what top 2–3 improvements would you ship and why?`,
            intention: "Shows product thinking, self-awareness, and engineering prioritization.",
            answer: `Name concrete, high-impact improvements (automated E2E/unit tests, observability/analytics, accessibility, caching, cleaner modularization, or a missing core user feature) and explain how you'd measure success.`,
            difficulty: "Easy",
            topic: "Future Roadmap",
        },
    ];
}

function ensureTenQuestions(questions = [], fallbackQuestions = []) {
    const seen = new Set();
    const result = [];

    for (const q of [...questions, ...fallbackQuestions]) {
        if (!q || !q.question) continue;
        const key = q.question.toLowerCase().replace(/\s+/g, " ").trim();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({
            question: String(q.question),
            intention: String(q.intention || "Evaluates practical understanding and engineering reasoning."),
            answer: String(q.answer || "Provide a clear, structured answer with concrete examples and trade-offs."),
            difficulty: q.difficulty ? String(q.difficulty) : "Medium",
            topic: q.topic ? String(q.topic) : "",
        });
        if (result.length >= 10) break;
    }

    return result;
}

function createTechnicalQuestions(role, skills) {
    const pool = [];

    if (skills.includes("React") || role.includes("Frontend") || role.includes("Full Stack")) {
        pool.push(...getFallbackTopicQuestions("React").slice(0, 4));
    }
    if (skills.includes("Node.js") || skills.includes("Express.js") || role.includes("Backend") || role.includes("Full Stack")) {
        pool.push(...getFallbackTopicQuestions("Node.js & Express").slice(0, 4));
    }
    if (skills.includes("MongoDB") || skills.includes("SQL") || skills.includes("PostgreSQL") || skills.includes("MySQL")) {
        pool.push(...getFallbackTopicQuestions("Databases (SQL & MongoDB)").slice(0, 3));
    }
    if (skills.includes("Python") || skills.includes("Django") || skills.includes("Flask")) {
        pool.push(...getFallbackTopicQuestions("Python").slice(0, 4));
    }
    if (skills.includes("Java") || skills.includes("Spring Boot")) {
        pool.push(...getFallbackTopicQuestions("Java & Spring Boot").slice(0, 4));
    }

    // Pad up to 10 with JavaScript, System Design, DSA, and DevOps/Security
    const generalFallbacks = [
        ...getFallbackTopicQuestions("JavaScript").slice(0, 3),
        ...getFallbackTopicQuestions("System Design").slice(0, 3),
        ...getFallbackTopicQuestions("Data Structures & Algorithms").slice(0, 2),
        ...getFallbackTopicQuestions("Git, DevOps & Security").slice(0, 3),
    ];

    return ensureTenQuestions(pool, generalFallbacks);
}


function createBehavioralQuestions(role) {
    return getFallbackTopicQuestions("Behavioral & HR").map((q, idx) => ({
        question: q.question,
        intention: q.intention,
        answer: idx === 0
            ? `Give a concise 60–90 second introduction covering your experience, strongest technical skills, 1–2 relevant projects with impact, and why they connect to the ${role} role.`
            : q.answer,
        difficulty: q.difficulty || "Medium",
    }));
}



function createPreparationPlan(
    role,
    missingSkills
) {
    const firstFocus =
        missingSkills.length
            ? `Strengthen ${missingSkills
                .slice(0, 2)
                .join(" and ")}`
            : "Core technical fundamentals";

    return [
        {
            day: 1,
            focus: firstFocus,
            tasks: [
                `Review the fundamentals required for ${role}.`,
                "Create a short list of topics you are least confident about.",
                "Practice explaining technical concepts aloud.",
            ],
        },
        {
            day: 2,
            focus: "Technical fundamentals",
            tasks: [
                "Review language and framework fundamentals.",
                "Solve 3 to 5 coding problems.",
                "Explain your solutions without reading notes.",
            ],
        },
        {
            day: 3,
            focus: "Project discussion",
            tasks: [
                "Prepare two important projects from your experience.",
                "Explain architecture, decisions and trade-offs.",
                "Prepare answers for follow-up technical questions.",
            ],
        },
        {
            day: 4,
            focus: "Backend and API design",
            tasks: [
                "Review REST API concepts.",
                "Practice authentication and authorization questions.",
                "Review database design and error handling.",
            ],
        },
        {
            day: 5,
            focus: "System design",
            tasks: [
                "Practice designing a small application.",
                "Think about scalability, caching and databases.",
                "Practice explaining architecture on paper.",
            ],
        },
        {
            day: 6,
            focus: "Behavioral interview",
            tasks: [
                "Prepare STAR-format stories.",
                "Practice your introduction.",
                "Prepare examples about teamwork, failure and feedback.",
            ],
        },
        {
            day: 7,
            focus: "Mock interview",
            tasks: [
                "Complete one timed technical interview.",
                "Complete one behavioral interview.",
                "Review mistakes and revise weak areas.",
            ],
        },
    ];
}


function createFallbackInterviewReport({
    resume,
    selfDescription,
    jobDescription,
    projectContexts = [],
}) {
    const role =
        detectRole(jobDescription);

    const skills =
        detectSkills(jobDescription);

    const candidateText = [
        resume,
        selfDescription,
        ...projectContexts.map((p) => [p.name, p.description, ...(p.techStack || [])].join(" ")),
    ].join(" ");

    const missingSkills =
        detectMissingSkills(
            jobDescription,
            candidateText
        );

    const matchScore =
        calculateMatchScore(
            jobDescription,
            selfDescription,
            resume
        );

    const technicalQuestions =
        createTechnicalQuestions(
            role,
            skills
        );

    const behavioralQuestions =
        createBehavioralQuestions(
            role
        );

    const projectQuestions = projectContexts.length
        ? createProjectQuestions(projectContexts, role)
        : [];

    const detectedTopics = detectTopicsForReport({
        jobDescription,
        resume,
        selfDescription,
        projectContexts,
    });

    const resumeAnalysis = computeFallbackResumeAnalysis({
        resume,
        selfDescription,
        jobDescription,
        projectContexts,
    });

    const skillGaps =
        missingSkills.length
            ? missingSkills
                .slice(0, 8)
                .map((skill) => ({
                    skill,
                    severity:
                        skills.length >= 5
                            ? "medium"
                            : "high",
                }))
            : [
                {
                    skill:
                        "Interview communication",
                    severity: "low",
                },
                {
                    skill:
                        "System design depth",
                    severity: "low",
                },
            ];

    const preparationPlan =
        createPreparationPlan(
            role,
            missingSkills
        );

    const matchedSkills = skills.filter((s) => !missingSkills.includes(s));
    const skillItems = [
        ...matchedSkills.map((s) => ({
            name: s,
            level: Math.floor(Math.random() * 15) + 80,
            status: "strong",
        })),
        ...missingSkills.slice(0, 5).map((s, idx) => ({
            name: s,
            level: idx === 0 ? 55 : 35,
            status: idx === 0 ? "partial" : "missing",
        })),
    ];

    if (!skillItems.length) {
        skillItems.push(
            { name: "Core Fundamentals", level: 85, status: "strong" },
            { name: "Problem Solving", level: 80, status: "strong" },
            { name: "Role Specifics", level: 50, status: "partial" }
        );
    }

    const strengths = matchedSkills.length
        ? matchedSkills.slice(0, 3).map((s) => `Solid background in ${s} and related workflow practices.`)
        : [
            "Demonstrated hands-on programming experience and problem-solving initiative.",
            "Relevant foundation aligned with role expectations.",
        ];

    const gaps = missingSkills.length
        ? missingSkills.slice(0, 3).map((s) => `Limited direct exposure to ${s} requested in the job description.`)
        : [
            "Production-scale system design tradeoffs.",
            "Advanced performance tuning under high concurrency.",
        ];

    const focusAreas = [
        `Review key concepts for ${role} interviews.`,
        missingSkills.length ? `Prepare talking points addressing ${missingSkills[0]}.` : "Refine STAR behavioral storytelling.",
        "Practice communicating architectural decisions and trade-offs.",
    ];

    const analysis = {
        matchScore,
        summary: `Candidate profile matches approximately ${matchScore}% of the key requirements for the ${role} position.`,
        skills: skillItems,
        strengths,
        gaps,
        focusAreas,
    };

    return {
        matchScore,
        analysis,
        resumeAnalysis,
        technicalQuestions,
        behavioralQuestions,
        projectQuestions,
        detectedTopics,
        skillGaps,
        preparationPlan,
        title: role,
    };
}



async function generateInterviewReport({
    resume,
    selfDescription,
    jobDescription,
    projectContexts = [],
}) {
    const cleanResume =
        cleanText(resume);

    const cleanSelfDescription =
        cleanText(selfDescription);

    const cleanJobDescription =
        cleanText(jobDescription);

    const hasProjects = Array.isArray(projectContexts) && projectContexts.length > 0;
    const projectSummaryText = formatProjectsForPrompt(projectContexts);

    const fallbackReport = createFallbackInterviewReport({
        resume: cleanResume,
        selfDescription: cleanSelfDescription,
        jobDescription: cleanJobDescription,
        projectContexts,
    });

    if (!ai || !GOOGLE_API_KEY) {
        console.warn(
            "Gemini API key not configured. Using fallback interview generator."
        );
        return fallbackReport;
    }

    const prompt = `
Generate a comprehensive interview preparation report, honest resume strength analysis, and rich question bank.

Candidate Resume:
${cleanResume || "No resume PDF was provided (base resumeAnalysis cautiously on self description and mark hasResume: false)."}

Candidate Self Description:
${cleanSelfDescription}

Job Description:
${cleanJobDescription}

Candidate Project Links & Extracted Details:
${projectSummaryText}

CRITICAL REQUIREMENTS:
1. Return ONLY valid JSON matching the schema.
2. technicalQuestions: Generate EXACTLY 10 important, role-specific technical interview questions (each with question, intention, answer, difficulty: "Easy"|"Medium"|"Hard", topic).
3. behavioralQuestions: Generate EXACTLY 10 important behavioral/HR interview questions tailored to this role (each with question, intention, answer, difficulty).
4. projectQuestions: ${hasProjects
        ? "Generate EXACTLY 10 important, deep interview questions SPECIFICALLY about the candidate's linked project(s) above — referencing their actual repo name, tech stack, features, architecture, dependencies, scaling, debugging, security, testing, and deployment!"
        : "Return an empty array [] since no project links were provided."}
5. detectedTopics: Return 7 to 9 concise important interview topic names relevant to this candidate & role (e.g., "JavaScript", "React", "Node.js & Express", "Databases (SQL & MongoDB)", "Data Structures & Algorithms", "System Design", "HTML, CSS & Web Fundamentals", "Git, DevOps & Security", "Behavioral & HR").
6. resumeAnalysis: Give an HONEST, critical evaluation of how strong or weak the resume is:
   - overallScore (0-100)
   - strengthLevel: "Weak" | "Needs Improvement" | "Average" | "Strong" | "Very Strong"
   - verdict: clear 2-3 sentence honest summary telling how strong the resume is and what holds it back
   - hasResume: ${cleanResume.length >= 60 ? "true" : "false"}
   - metrics: { impactAndMetrics, technicalDepth, structureAndClarity, atsCompatibility, projectQuality } (each 0-100)
   - sectionAudit: audit Contact & Profile Links, Professional Summary, Technical Skills, Projects & Links, Experience / Internships, Education, Achievements & Certifications (each with status "strong"|"weak"|"missing" and concrete feedback)
   - strongPoints: 3-6 specific strengths
   - weakPoints: 3-6 specific weaknesses
   - missingElements: 2-6 missing high-impact elements
   - actionableTips: 4-6 concrete steps to make the resume stronger
7. analysis: realistic role match evaluation (matchScore 0-100, summary, skills, strengths, gaps, focusAreas).
8. skillGaps & 7-day preparationPlan.
9. title: inferred job title.
`;

    try {
        const response =
            await ai.models.generateContent({
                model: GEMINI_MODEL,

                contents: prompt,

                config: {
                    responseMimeType:
                        "application/json",

                    responseSchema:
                        zodToJsonSchema(
                            interviewReportSchema
                        ),
                },
            });

        const rawText =
            typeof response?.text === "function"
                ? response.text()
                : response?.text;

        if (!rawText) {
            throw new Error(
                "Gemini returned an empty response."
            );
        }

        const cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(cleanJson);
        const validated = interviewReportSchema.parse(parsed);

        if (!validated.analysis) {
            validated.analysis = fallbackReport.analysis;
        }
        if (!validated.resumeAnalysis) {
            validated.resumeAnalysis = fallbackReport.resumeAnalysis;
        } else {
            validated.resumeAnalysis.hasResume = cleanResume.length >= 60;
        }

        // Guarantee 10 important questions in each section
        validated.technicalQuestions = ensureTenQuestions(
            validated.technicalQuestions,
            fallbackReport.technicalQuestions
        );
        validated.behavioralQuestions = ensureTenQuestions(
            validated.behavioralQuestions,
            fallbackReport.behavioralQuestions
        );
        validated.projectQuestions = hasProjects
            ? ensureTenQuestions(validated.projectQuestions || [], fallbackReport.projectQuestions)
            : [];

        validated.detectedTopics =
            Array.isArray(validated.detectedTopics) && validated.detectedTopics.length >= 4
                ? [...new Set(validated.detectedTopics.map((t) => String(t).trim()).filter(Boolean))].slice(0, 9)
                : fallbackReport.detectedTopics;

        return validated;
    } catch (error) {
        const status =
            error?.status ||
            error?.code ||
            error?.response?.status;

        const message =
            error?.message || "";

        const quotaError =
            status === 429 ||
            message.includes(
                "RESOURCE_EXHAUSTED"
            ) ||
            message.includes(
                "quota"
            ) ||
            message.includes(
                "Too Many Requests"
            );

        if (quotaError) {
            console.warn(
                "Gemini quota exceeded (429). Using local fallback generator."
            );
        } else {
            console.warn(
                "Gemini failed. Using local fallback generator.",
                message
            );
        }

        return fallbackReport;
    }
}



function escapeHtml(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


async function generatePdfFromHtml(
    htmlContent
) {
    if (!puppeteer) {
        throw new Error(
            "PDF export via Puppeteer is not supported in this serverless environment."
        );
    }

    const launchOptions = {
        headless: true,
        args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
        ],
    };

    const defaultChromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
        launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    } else if (fs.existsSync(defaultChromePath)) {
        launchOptions.executablePath = defaultChromePath;
    }

    const browser = await puppeteer.launch(launchOptions);

    try {
        const page =
            await browser.newPage();

        await page.setContent(
            htmlContent,
            {
                waitUntil: "networkidle0",
            }
        );

        const pdfBuffer =
            await page.pdf({
                format: "A4",

                printBackground: true,

                margin: {
                    top: "15mm",
                    bottom: "15mm",
                    left: "15mm",
                    right: "15mm",
                },
            });

        return pdfBuffer;
    } finally {
        await browser.close();
    }
}


function createFallbackResumeHtml({
    resume,
    selfDescription,
    jobDescription,
}) {
    const role =
        detectRole(jobDescription);

    const skills =
        detectSkills(jobDescription);

    const candidateText =
        resume ||
        selfDescription ||
        "Candidate";

    const lines =
        cleanText(candidateText)
            .split(/[.!?]\s+/)
            .filter(Boolean)
            .slice(0, 8);

    return `
<!DOCTYPE html>

<html>
<head>

<meta charset="UTF-8" />

<title>
${escapeHtml(role)} Resume
</title>

<style>

* {
    box-sizing: border-box;
}

body {
    font-family: Arial, Helvetica, sans-serif;
    color: #222;
    margin: 0;
    padding: 0;
    line-height: 1.5;
}

.container {
    width: 100%;
}

.header {
    border-bottom: 2px solid #222;
    padding-bottom: 12px;
    margin-bottom: 18px;
}

.name {
    font-size: 25px;
    font-weight: 700;
    margin: 0;
}

.role {
    font-size: 15px;
    margin-top: 4px;
    color: #555;
}

.section {
    margin-top: 18px;
}

.section-title {
    font-size: 14px;
    font-weight: 700;
    text-transform: uppercase;
    border-bottom: 1px solid #999;
    padding-bottom: 4px;
    margin-bottom: 8px;
}

p {
    margin: 5px 0;
}

ul {
    margin-top: 5px;
}

li {
    margin-bottom: 5px;
}

</style>

</head>

<body>

<div class="container">

<div class="header">

<p class="name">
Candidate
</p>

<p class="role">
${escapeHtml(role)}
</p>

</div>

<div class="section">

<div class="section-title">
Professional Summary
</div>

<p>
${escapeHtml(
        selfDescription ||
        "Motivated professional seeking an opportunity to contribute technical skills and continue growing."
    )}
</p>

</div>

<div class="section">

<div class="section-title">
Relevant Experience
</div>

${lines
            .map(
                (line) =>
                    `<p>${escapeHtml(
                        line
                    )}.</p>`
            )
            .join("")}

</div>

<div class="section">

<div class="section-title">
Technical Skills
</div>

<p>
${escapeHtml(
        skills.length
            ? skills.join(" • ")
            : "Software Development • Problem Solving • Git • APIs"
    )}
</p>

</div>

<div class="section">

<div class="section-title">
Target Role
</div>

<p>
${escapeHtml(
        cleanText(jobDescription)
    )}
</p>

</div>

</div>

</body>
</html>
`;
}

function generateResumePdfWithPdfKit({
    resume,
    selfDescription,
    jobDescription,
}) {
    return new Promise((resolve, reject) => {
        try {
            if (!PDFDocument) {
                PDFDocument = require("pdfkit");
            }
            const role = detectRole(jobDescription) || "Software Engineer";
            const skills = detectSkills(jobDescription);
            const candidateText = cleanText(resume || selfDescription || "Experienced Professional");
            const rawSentences = candidateText
                .split(/[.!?]\n|\.\s+/)
                .map((s) => s.trim())
                .filter((s) => s.length > 5);

            const doc = new PDFDocument({
                margin: 40,
                size: "A4",
                info: {
                    Title: `${role} - Professional Resume`,
                    Author: "InterviewPrep AI",
                    Subject: "ATS-Optimized Resume",
                },
            });

            const buffers = [];
            doc.on("data", (chunk) => buffers.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(buffers)));
            doc.on("error", (err) => reject(err));

            const colorPrimary = "#0F172A"; // Slate 900
            const colorAccent = "#4F46E5";  // Indigo / Cornflower
            const colorText = "#334155";    // Slate 700
            const colorMuted = "#64748B";   // Slate 500
            const colorLine = "#CBD5E1";    // Slate 300

            // Header - Candidate Name & Target Role
            doc.fillColor(colorPrimary)
               .fontSize(22)
               .font("Helvetica-Bold")
               .text("CANDIDATE RESUME", { align: "left" });

            doc.fillColor(colorAccent)
               .fontSize(13)
               .font("Helvetica-Bold")
               .text(role.toUpperCase(), { align: "left" });

            doc.moveDown(0.3);
            doc.strokeColor(colorLine).lineWidth(1).moveTo(40, doc.y).lineTo(555, doc.y).stroke();
            doc.moveDown(0.8);

            // Section: Professional Summary
            doc.fillColor(colorPrimary)
               .fontSize(12)
               .font("Helvetica-Bold")
               .text("PROFESSIONAL SUMMARY");
            doc.moveDown(0.2);

            const summary = selfDescription
                ? cleanText(selfDescription)
                : rawSentences.slice(0, 3).join(". ") + ".";

            doc.fillColor(colorText)
               .fontSize(9.5)
               .font("Helvetica")
               .text(
                   summary ||
                       `Accomplished and results-driven ${role} with strong expertise in full-stack architecture, performant software delivery, and collaborative problem-solving. Proven track record of developing reliable software systems and optimizing developer velocity.`,
                   {
                       lineGap: 3,
                       align: "justify",
                   }
               );

            doc.moveDown(0.8);

            // Section: Core Skills & Competencies
            doc.fillColor(colorPrimary)
               .fontSize(12)
               .font("Helvetica-Bold")
               .text("CORE TECHNICAL & PROFESSIONAL SKILLS");
            doc.moveDown(0.2);

            const skillItems = skills.length
                ? skills
                : [
                      "System Architecture",
                      "API Engineering",
                      "Data Structures & Algorithms",
                      "Unit & Integration Testing",
                      "Agile Methodologies",
                  ];
            doc.fillColor(colorText)
               .fontSize(9.5)
               .font("Helvetica")
               .text(skillItems.map((s) => `•  ${s}`).join("     •     "), {
                   lineGap: 4,
               });

            doc.moveDown(0.8);

            // Section: Experience & Highlights
            doc.fillColor(colorPrimary)
               .fontSize(12)
               .font("Helvetica-Bold")
               .text("EXPERIENCE & KEY ACHIEVEMENTS");
            doc.moveDown(0.3);

            const experiencePoints =
                rawSentences.length > 2
                    ? rawSentences.slice(1, 8)
                    : [
                          `Developed high-throughput production services and APIs tailored for modern ${role} specifications.`,
                          "Spearheaded codebase modularization, improving test coverage and maintainability by over 25%.",
                          "Collaborated with product designers and engineering leads to scope and ship high-priority initiatives.",
                          "Implemented robust error handling, automated CI/CD checks, and observability logging.",
                      ];

            experiencePoints.forEach((point) => {
                if (point.trim()) {
                    doc.fillColor(colorText)
                       .fontSize(9)
                       .font("Helvetica")
                       .text(`•   ${point.trim()}`, {
                           indent: 10,
                           lineGap: 3,
                       });
                    doc.moveDown(0.25);
                }
            });

            doc.moveDown(0.8);

            // Section: Target Role Matching
            doc.fillColor(colorPrimary)
               .fontSize(12)
               .font("Helvetica-Bold")
               .text("TARGET ROLE ALIGNMENT");
            doc.moveDown(0.2);
            doc.fillColor(colorMuted)
               .fontSize(8.5)
               .font("Helvetica-Oblique")
               .text(
                   `Custom-tailored for role: ${cleanText(jobDescription).slice(0, 300)}...`,
                   {
                       lineGap: 2,
                   }
               );

            // Footer
            doc.fontSize(8)
               .fillColor(colorMuted)
               .font("Helvetica")
               .text(
                   "InterviewPrep AI Resume • Formatted for Applicant Tracking Systems (ATS)",
                   40,
                   785,
                   {
                       align: "center",
                       width: 515,
                   }
               );

            doc.end();
        } catch (err) {
            reject(err);
        }
    });
}

async function generateResumePdf({
    resume,
    selfDescription,
    jobDescription,
}) {
    // 1. If Puppeteer is available, try generating high-fidelity PDF from Gemini or HTML
    if (puppeteer) {
        if (ai && GOOGLE_API_KEY) {
            try {
                const resumePdfSchema = z.object({
                    html: z.string(),
                });

                const prompt = `
Generate a professional ATS-friendly resume.

Candidate Resume:
${cleanText(resume) || "No resume provided."}

Self Description:
${cleanText(selfDescription)}

Job Description:
${cleanText(jobDescription)}

Return only JSON with one field:
html

The HTML must be complete and suitable for printing to A4 PDF.
`;

                const response = await ai.models.generateContent({
                    model: GEMINI_MODEL,
                    contents: prompt,
                    config: {
                        responseMimeType: "application/json",
                        responseSchema: zodToJsonSchema(resumePdfSchema),
                    },
                });

                const rawText =
                    typeof response?.text === "function"
                        ? response.text()
                        : response?.text;

                if (rawText) {
                    const jsonContent = JSON.parse(rawText);
                    if (jsonContent?.html) {
                        return await generatePdfFromHtml(jsonContent.html);
                    }
                }
            } catch (error) {
                console.warn(
                    "Puppeteer / Gemini PDF generation failed, falling back to PDFKit:",
                    error?.message
                );
            }
        }

        try {
            const fallbackHtml = createFallbackResumeHtml({
                resume,
                selfDescription,
                jobDescription,
            });
            return await generatePdfFromHtml(fallbackHtml);
        } catch (error) {
            console.warn(
                "Puppeteer launch failed, using robust PDFKit generator:",
                error?.message
            );
        }
    }

    // 2. High-speed, guaranteed PDFKit generation (100% reliable in any cloud/serverless environment)
    return await generateResumePdfWithPdfKit({
        resume,
        selfDescription,
        jobDescription,
    });
}

function createFallbackAnswerFeedback({ question, answer, intention, modelAnswer }) {
    const words = cleanText(answer).split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    let score = 5;
    if (wordCount >= 60) score += 3;
    else if (wordCount >= 30) score += 2;
    else if (wordCount >= 15) score += 1;

    const lower = answer.toLowerCase();
    if (lower.includes("because") || lower.includes("for example") || lower.includes("in my experience") || lower.includes("result") || lower.includes("trade-off")) {
        score += 1;
    }

    score = Math.min(10, Math.max(2, score));

    const whatWasGood = wordCount >= 30
        ? "Clear structure that directly addresses the core question and conveys relevant technical rationale."
        : "Direct and straightforward answer that identifies the main concept.";

    const whatToImprove = wordCount < 40
        ? "Expand on specific real-world examples, concrete trade-offs, and measurable outcomes to demonstrate deeper seniority."
        : "Consider addressing potential edge cases and how you would monitor or verify performance in production.";

    return {
        score,
        whatWasGood,
        whatToImprove,
    };
}

async function evaluateAnswer({ question, answer, intention, modelAnswer, role }) {
    const cleanAns = cleanText(answer);
    if (!cleanAns || cleanAns.length < 5) {
        return {
            score: 2,
            whatWasGood: "You provided an initial thought.",
            whatToImprove: "The response is too brief. Structure your answer with the problem context, technical choices, and final outcome.",
        };
    }

    if (!ai || !GOOGLE_API_KEY) {
        return createFallbackAnswerFeedback({ question, answer: cleanAns, intention, modelAnswer });
    }

    const prompt = `
You are an expert technical interviewer evaluating a candidate's answer for a ${role || "Software Engineer"} position.

Question:
"${question}"

Intention:
"${intention || "Evaluate practical depth and problem-solving reasoning"}"

Benchmark Answer:
"${modelAnswer || "N/A"}"

Candidate's Answer:
"${cleanAns}"

Evaluate this answer fairly and objectively.
Return ONLY valid JSON with this exact schema:
{
  "score": number between 1 and 10 (integer),
  "whatWasGood": "1-2 concise sentences highlighting the strongest accurate points",
  "whatToImprove": "1-2 concise sentences with constructive suggestions for missing details or better structure"
}
`;

    try {
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: zodToJsonSchema(answerFeedbackSchema),
            },
        });

        const rawText = typeof response?.text === "function" ? response.text() : response?.text;
        if (!rawText) throw new Error("Empty evaluation response.");

        const cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(cleanJson);
        return answerFeedbackSchema.parse(parsed);
    } catch (err) {
        console.warn("AI evaluateAnswer failed, using fallback:", err?.message);
        return createFallbackAnswerFeedback({ question, answer: cleanAns, intention, modelAnswer });
    }
}

async function generateProjectQuestionsOnly({
    projectContexts = [],
    role = "Software Developer",
    selfDescription = "",
    jobDescription = "",
}) {
    const fallbackQuestions = createProjectQuestions(projectContexts, role);
    const fallbackTopics = detectTopicsForReport({
        jobDescription,
        selfDescription,
        projectContexts,
    });
    const fallbackTitle = projectContexts[0]?.name
        ? `Project Prep: ${projectContexts[0].name}`
        : `${role} Project Interview`;

    if (!ai || !GOOGLE_API_KEY) {
        return {
            projectQuestions: fallbackQuestions,
            detectedTopics: fallbackTopics,
            title: fallbackTitle,
        };
    }

    const prompt = `
You are a senior technical interviewer conducting a deep project-review round.

Analyze the candidate's linked project(s) below carefully:
${formatProjectsForPrompt(projectContexts)}

Target Role: ${role}
Additional Context: ${cleanText(selfDescription) || "N/A"}

Return ONLY valid JSON matching the schema:
- projectQuestions: EXACTLY 10 important, deeply specific interview questions directly about THIS project (reference the real project name, actual tech stack, architecture, dependencies, files/folders, README features, data modeling, scaling bottlenecks, security, error handling, testing, and future improvements). Each item must have: question, intention, answer (strong model answer), difficulty ("Easy"|"Medium"|"Hard"), topic (short category).
- detectedTopics: 7 to 9 important interview topics relevant to this project's stack & core computer science (e.g., "JavaScript", "React", "Node.js & Express", "Databases (SQL & MongoDB)", "Data Structures & Algorithms", "System Design", "HTML, CSS & Web Fundamentals", "Git, DevOps & Security", "Behavioral & HR").
- title: concise title like "Project Prep: <ProjectName>".
`;

    try {
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: zodToJsonSchema(projectQuestionsResponseSchema),
            },
        });

        const rawText = typeof response?.text === "function" ? response.text() : response?.text;
        if (!rawText) throw new Error("Empty project questions response.");

        const cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(cleanJson);
        const validated = projectQuestionsResponseSchema.parse(parsed);

        return {
            projectQuestions: ensureTenQuestions(validated.projectQuestions, fallbackQuestions),
            detectedTopics:
                Array.isArray(validated.detectedTopics) && validated.detectedTopics.length >= 4
                    ? [...new Set(validated.detectedTopics.map((t) => String(t).trim()).filter(Boolean))].slice(0, 9)
                    : fallbackTopics,
            title: validated.title || fallbackTitle,
        };
    } catch (err) {
        console.warn("AI generateProjectQuestionsOnly failed, using fallback:", err?.message);
        return {
            projectQuestions: fallbackQuestions,
            detectedTopics: fallbackTopics,
            title: fallbackTitle,
        };
    }
}

async function generateProjectInterviewReport({
    projectContexts = [],
    selfDescription = "",
    jobDescription = "",
    resume = "",
}) {
    const cleanResume = cleanText(resume);
    const cleanSelf = cleanText(selfDescription);
    const cleanJD = cleanText(jobDescription);
    const inferredRole = cleanJD
        ? detectRole(cleanJD)
        : projectContexts.some((p) => (p.techStack || []).some((t) => /react|next|vue/i.test(t))) &&
          projectContexts.some((p) => (p.techStack || []).some((t) => /node|express|mongo|postgres|sql|django|spring/i.test(t)))
            ? "Full Stack Developer"
            : "Software Developer";

    const { projectQuestions, detectedTopics, title } = await generateProjectQuestionsOnly({
        projectContexts,
        role: inferredRole,
        selfDescription: cleanSelf,
        jobDescription: cleanJD,
    });

    const detectedStack = [
        ...new Set(projectContexts.flatMap((p) => p.techStack || [])),
    ];

    const skillsForAnalysis = detectedStack.length
        ? detectedStack.slice(0, 8).map((s) => ({
            name: s,
            level: 78,
            status: "strong",
        }))
        : [
            { name: "Project Architecture", level: 75, status: "strong" },
            { name: "Debugging & Trade-offs", level: 68, status: "partial" },
        ];

    const matchScore = detectedStack.length ? Math.min(92, 62 + detectedStack.length * 4) : 70;

    const analysis = {
        matchScore,
        summary: `Project analysis completed for ${projectContexts.map((p) => p.name || p.url).join(", ")}. Prepared 10 project-specific questions and ${detectedTopics.length} core interview topics.`,
        skills: skillsForAnalysis,
        strengths: [
            projectContexts[0]?.fetchedOk
                ? `Successfully analyzed live project details from ${projectContexts[0].name || projectContexts[0].url}.`
                : "Project link captured and mapped to structured architecture interview questions.",
            detectedStack.length
                ? `Detected technologies: ${detectedStack.slice(0, 6).join(", ")}.`
                : "Ready for deep-dive architectural and debugging interview practice.",
        ],
        gaps: [
            "Be prepared to justify architectural trade-offs and database schema choices.",
            "Expect follow-ups on scalability, security, testing, and production monitoring.",
        ],
        focusAreas: [
            "Practice explaining the full request-to-database flow in 2 minutes.",
            "Prepare 1 real tough bug story and 1 performance optimization from this project.",
            "Review all 10 important questions for each detected topic.",
        ],
    };

    const resumeAnalysis = (cleanResume || cleanSelf)
        ? computeFallbackResumeAnalysis({
            resume: cleanResume,
            selfDescription: cleanSelf,
            jobDescription: cleanJD,
            projectContexts,
        })
        : null;

    const technicalQuestions = createTechnicalQuestions(inferredRole, detectedStack);
    const behavioralQuestions = createBehavioralQuestions(inferredRole);
    const preparationPlan = createPreparationPlan(inferredRole, []);
    const skillGaps = [
        { skill: "Scalability & Performance", severity: "medium" },
        { skill: "Security & Edge Cases", severity: "medium" },
        { skill: "Testing & CI/CD", severity: "low" },
    ];

    return {
        reportType: "project",
        title,
        matchScore,
        analysis,
        resumeAnalysis,
        projectQuestions,
        technicalQuestions,
        behavioralQuestions,
        detectedTopics,
        skillGaps,
        preparationPlan,
    };
}

async function generateTopicQuestions({
    topic,
    role = "Software Developer",
    resume = "",
    selfDescription = "",
    jobDescription = "",
    projectContexts = [],
}) {
    const cleanTopic = String(topic || "").trim();
    const fallbackQuestions = getFallbackTopicQuestions(cleanTopic);

    if (!ai || !GOOGLE_API_KEY) {
        return {
            topic: cleanTopic,
            questions: fallbackQuestions,
        };
    }

    const prompt = `
You are an expert technical interviewer preparing a candidate for a ${role} interview.

Generate EXACTLY 10 of the MOST IMPORTANT interview questions for the topic: "${cleanTopic}".

Candidate Context (use subtly to make questions practical and relevant):
- Resume/Skills excerpt: ${cleanText(resume).slice(0, 1200) || "N/A"}
- Self description: ${cleanText(selfDescription).slice(0, 600) || "N/A"}
- Target JD excerpt: ${cleanText(jobDescription).slice(0, 800) || "N/A"}
- Linked Projects: ${projectContexts.map((p) => `${p.name} (${(p.techStack || []).join(", ")})`).join("; ") || "None"}

Requirements:
- Return ONLY valid JSON matching the schema: { "topic": "${cleanTopic}", "questions": [...] }.
- EXACTLY 10 questions ranging from Easy (2-3) to Medium (5) to Hard (2-3).
- Focus on high-frequency, genuinely important real interview questions.
- Every question must include: question, intention, answer (crisp, strong benchmark answer in 2-5 sentences), difficulty ("Easy"|"Medium"|"Hard"), topic ("${cleanTopic}").
`;

    try {
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: zodToJsonSchema(topicQuestionsResponseSchema),
            },
        });

        const rawText = typeof response?.text === "function" ? response.text() : response?.text;
        if (!rawText) throw new Error("Empty topic questions response.");

        const cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(cleanJson);
        const validated = topicQuestionsResponseSchema.parse(parsed);

        return {
            topic: cleanTopic,
            questions: ensureTenQuestions(validated.questions, fallbackQuestions).map((q) => ({
                ...q,
                topic: cleanTopic,
            })),
        };
    } catch (err) {
        console.warn(`AI generateTopicQuestions failed for "${cleanTopic}", using fallback:`, err?.message);
        return {
            topic: cleanTopic,
            questions: fallbackQuestions,
        };
    }
}

function buildFallbackVoiceSummary(history = [], role = "Software Developer", totalFillerWords = 0) {
    const scoredTurns = history.filter((h) => h && typeof h.score === "number");
    const avg = scoredTurns.length
        ? Math.round((scoredTurns.reduce((s, h) => s + h.score, 0) / scoredTurns.length) * 10) / 10
        : 6.5;

    const readinessLevel =
        avg >= 8.2
            ? "Strong Candidate"
            : avg >= 6.8
            ? "Interview Ready"
            : avg >= 5.2
            ? "Developing"
            : "Needs More Practice";

    const strengths = [
        scoredTurns.length >= 3
            ? `Completed ${scoredTurns.length} live spoken interview turns for the ${role} role.`
            : "Participated actively in the live voice mock interview.",
        totalFillerWords <= 3
            ? "Clean speaking clarity with very few filler words."
            : "Communicated core ideas and kept moving forward through questions.",
    ];

    const improvements = [];
    if (avg < 7) {
        improvements.push("Add concrete examples, trade-offs, and measurable outcomes (STAR format) to raise answer depth.");
    }
    if (totalFillerWords > 3) {
        improvements.push(`Detected ~${totalFillerWords} filler words — pause for 1 second to think instead of saying "um/uh/like".`);
    }
    improvements.push("Explain the 'why' behind your technical choices rather than only listing tools.");

    return {
        overallScore: Math.max(1, Math.min(10, avg)),
        readinessLevel,
        summary: `Great effort! Your average spoken interview score for ${role} is ${avg}/10 (${readinessLevel}). Keep practicing out loud to sharpen confidence and clarity.`,
        strengths,
        improvements,
        recommendation: avg >= 7
            ? "You are close to interview ready! Practice 1–2 project deep-dive cross-questions and tighten your intro to under 90 seconds."
            : "Practice your top 10 topic questions aloud, record yourself once, and aim for clear 45–90 second structured answers.",
    };
}

function buildFallbackVoiceTurn({
    role = "Software Developer",
    selfDescription = "",
    projectContexts = [],
    history = [],
    currentQuestion = "",
    userAnswer = "",
    questionNumber = 1,
    totalQuestions = 5,
    focus = "mixed",
    fillerWords = 0,
    durationSeconds = 0,
    availableQuestions = [],
    forceEnd = false,
}) {
    const cleanRole = cleanText(role) || "Software Developer";
    const safePool = Array.isArray(availableQuestions) && availableQuestions.length
        ? availableQuestions.map((q) => (typeof q === "string" ? q : q?.question)).filter(Boolean)
        : [
            `Hi! Please introduce yourself and tell me about your background relevant to the ${cleanRole} role.`,
            `Walk me through one project you are most proud of. What problem did it solve and what was your role?`,
            `How do you design clean, maintainable APIs or components in a production app?`,
            `Tell me about a difficult bug or technical challenge you faced recently and how you debugged it.`,
            `If your main application suddenly received 10x more traffic, what would break first and how would you scale it?`,
            `Tell me about a time when project requirements changed midway. How did you adapt?`,
            `How do you ensure security, validation, and error handling in your projects?`,
            `What is one area in your tech stack you are actively improving right now?`,
        ];

    const askedSet = new Set(
        history
            .map((h) => String(h.question || "").toLowerCase().trim())
            .filter(Boolean)
    );
    if (currentQuestion) askedSet.add(String(currentQuestion).toLowerCase().trim());

    // Starting the session
    if (!currentQuestion && !userAnswer) {
        const projectHint = projectContexts?.[0]?.name
            ? ` I also see your project "${projectContexts[0].name}", so we may touch on that too.`
            : "";
        const firstQuestion =
            focus === "project" && projectContexts?.[0]?.name
                ? `Welcome to your live mock interview for the ${cleanRole} role! Let's jump right in — walk me through the architecture and key features of "${projectContexts[0].name}".`
                : `Hi! I'm your AI Interview Tutor for the ${cleanRole} role.${projectHint} Let's start with a warm-up: tell me about yourself, your strongest skills, and one project you recently worked on.`;

        return {
            tutorReply: firstQuestion,
            evaluation: null,
            nextQuestion: firstQuestion,
            isFollowUp: false,
            isSessionComplete: false,
            finalSummary: null,
        };
    }

    // Evaluating an answer
    const baseEval = createFallbackAnswerFeedback({
        question: currentQuestion,
        answer: userAnswer,
        intention: `Evaluate spoken depth and clarity for ${cleanRole}.`,
        modelAnswer: "",
    });

    const totalFiller = history.reduce((s, h) => s + (Number(h.fillerWords) || 0), 0) + (Number(fillerWords) || 0);
    let speakingTip = "Good pacing and clarity! Try keeping answers crisp around 45–90 seconds.";
    if (fillerWords >= 3) {
        speakingTip = `You used about ${fillerWords} filler words in this answer. Take a calm 1-second pause instead of saying "um/like".`;
    } else if (durationSeconds > 0 && durationSeconds < 12) {
        speakingTip = "That answer was very brief — expand with a real example or outcome (aim for 30–60 seconds).";
    } else if (durationSeconds > 120) {
        speakingTip = "Try tightening your explanation so the interviewer can follow your key points within 90 seconds.";
    }

    const evaluation = {
        ...baseEval,
        speakingTip,
    };

    const updatedHistory = [
        ...history,
        { question: currentQuestion, answer: userAnswer, score: evaluation.score, fillerWords },
    ];

    if (forceEnd || questionNumber >= totalQuestions) {
        const finalSummary = buildFallbackVoiceSummary(updatedHistory, cleanRole, totalFiller);
        return {
            tutorReply: `Thank you for answering! That wraps up our live mock interview for the ${cleanRole} role. Your overall score is ${finalSummary.overallScore} out of 10. Check your detailed feedback summary below.`,
            evaluation,
            nextQuestion: null,
            isFollowUp: false,
            isSessionComplete: true,
            finalSummary,
        };
    }

    const unused = safePool.filter((q) => !askedSet.has(String(q).toLowerCase().trim()));
    const nextQ =
        unused[0] ||
        `Thanks for sharing! Based on your experience as a ${cleanRole}, what trade-off or technical improvement would you make in your most recent project?`;

    const reaction =
        evaluation.score >= 8
            ? "Strong, clear answer!"
            : evaluation.score >= 6
            ? "Good points — you can make it even sharper with a concrete metric or example."
            : "Thanks for trying that — try structuring your next answer with context, action, and result.";

    const selfHint = selfDescription && questionNumber === 1 && !unused.length
        ? " Let's dig deeper into your background."
        : "";

    return {
        tutorReply: `${reaction}${selfHint} Here is your next question: ${nextQ}`,
        evaluation,
        nextQuestion: nextQ,
        isFollowUp: false,
        isSessionComplete: false,
        finalSummary: null,
    };
}

async function conductVoiceInterviewTurn({
    role = "Software Developer",
    resume = "",
    selfDescription = "",
    jobDescription = "",
    projectContexts = [],
    history = [],
    currentQuestion = "",
    userAnswer = "",
    questionNumber = 1,
    totalQuestions = 5,
    focus = "mixed",
    fillerWords = 0,
    durationSeconds = 0,
    availableQuestions = [],
    forceEnd = false,
}) {
    const fallbackTurn = buildFallbackVoiceTurn({
        role,
        selfDescription,
        projectContexts,
        history,
        currentQuestion,
        userAnswer,
        questionNumber,
        totalQuestions,
        focus,
        fillerWords,
        durationSeconds,
        availableQuestions,
        forceEnd,
    });

    if (!ai || !GOOGLE_API_KEY) {
        return fallbackTurn;
    }

    const cleanRole = cleanText(role) || "Software Developer";
    const isStart = !currentQuestion && !userAnswer;
    const isEnding = Boolean(forceEnd || (!isStart && questionNumber >= totalQuestions));
    const historyText = history.length
        ? history
              .slice(-8)
              .map(
                  (h, i) =>
                      `Q${i + 1}: ${h.question}\nCandidate: ${h.answer}${
                          typeof h.score === "number" ? ` [Score: ${h.score}/10]` : ""
                      }`
              )
              .join("\n\n")
        : "No previous turns yet.";

    const prompt = isStart
        ? `
You are a friendly, realistic senior AI Interview Tutor conducting a LIVE VOICE mock interview for a "${cleanRole}" candidate.

Candidate Resume Excerpt:
${cleanText(resume).slice(0, 1500) || "Not uploaded."}

Candidate Self Description:
${cleanText(selfDescription).slice(0, 900) || "Not provided."}

Job Description Excerpt:
${cleanText(jobDescription).slice(0, 900) || "Not provided."}

Linked Projects:
${formatProjectsForPrompt(projectContexts).slice(0, 1200)}

Interview Focus: ${focus} (mixed | technical | behavioral | project)
Total Questions Planned: ${totalQuestions}

Start the voice interview warmly in 2-3 spoken sentences (natural, conversational, NO markdown or bullet symbols since this will be read aloud with Text-to-Speech!).
Include your first tailored question directly referencing their role/background/project.

Return ONLY valid JSON matching the schema:
- tutorReply: warm greeting + the first question (spoken aloud)
- evaluation: null
- nextQuestion: the exact first question alone
- isFollowUp: false
- isSessionComplete: false
- finalSummary: null
`
        : `
You are a friendly, realistic senior AI Interview Tutor conducting a LIVE VOICE mock interview for a "${cleanRole}" candidate.

Candidate Context:
- Resume Excerpt: ${cleanText(resume).slice(0, 1200) || "Not uploaded."}
- Self Description: ${cleanText(selfDescription).slice(0, 700) || "Not provided."}
- Projects: ${projectContexts.map((p) => `${p.name} (${(p.techStack || []).join(", ")})`).join("; ") || "None"}
- Interview Focus: ${focus}

Conversation History So Far:
${historyText}

Current Question (Q${questionNumber} of ${totalQuestions}):
"${currentQuestion}"

Candidate's Spoken Answer (duration: ${durationSeconds}s, filler words detected: ${fillerWords}):
"${cleanText(userAnswer)}"

${
    isEnding
        ? `THIS IS THE FINAL TURN. Evaluate this last answer, close the interview warmly in 2 short spoken sentences, set isSessionComplete: true, nextQuestion: null, and provide a realistic finalSummary covering the entire interview.`
        : `Evaluate the answer fairly (1-10). Then reply naturally like a real voice interviewer (NO markdown, NO bullet lists, max 3 short spoken sentences!). Ask EITHER a sharp contextual follow-up cross-question based on what the candidate just said OR the next important ${focus} question tailored to their role/resume/project. Set isSessionComplete: false, finalSummary: null.`
}

Return ONLY valid JSON matching the schema:
- tutorReply: concise, natural spoken response (read aloud via TTS — plain text only)
- evaluation: { score (1-10 integer), whatWasGood, whatToImprove, speakingTip }
- nextQuestion: ${isEnding ? "null" : "the exact next question"}
- isFollowUp: boolean
- isSessionComplete: ${isEnding ? "true" : "false"}
- finalSummary: ${isEnding ? "{ overallScore (1-10), readinessLevel, summary, strengths, improvements, recommendation }" : "null"}
`;

    try {
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: zodToJsonSchema(voiceTurnResponseSchema),
            },
        });

        const rawText = typeof response?.text === "function" ? response.text() : response?.text;
        if (!rawText) throw new Error("Empty voice interview turn response.");

        const cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(cleanJson);
        const validated = voiceTurnResponseSchema.parse(parsed);

        // Safety guards
        if (isEnding) {
            validated.isSessionComplete = true;
            validated.nextQuestion = null;
            if (!validated.finalSummary) {
                validated.finalSummary = fallbackTurn.finalSummary;
            }
        } else if (!validated.nextQuestion) {
            validated.nextQuestion = fallbackTurn.nextQuestion;
        }

        return validated;
    } catch (err) {
        console.warn("AI conductVoiceInterviewTurn failed, using fallback:", err?.message);
        return fallbackTurn;
    }
}

module.exports = {
    generateInterviewReport,
    generateProjectInterviewReport,
    generateProjectQuestionsOnly,
    generateTopicQuestions,
    conductVoiceInterviewTurn,
    computeFallbackResumeAnalysis,
    detectTopicsForReport,
    generateResumePdf,
    generateResumePdfWithPdfKit,
    evaluateAnswer,
};