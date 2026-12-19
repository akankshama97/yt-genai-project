import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import AppLayout from "../../../components/layout/AppLayout";
import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import ProgressBar from "../../../components/ui/ProgressBar";
import Textarea from "../../../components/ui/Textarea";
import Alert from "../../../components/ui/Alert";
import Skeleton from "../../../components/ui/Skeleton";
import VoiceInterviewTutor from "../components/VoiceInterviewTutor";
import { useInterview } from "../hooks/useInterview";
import { evaluateQuestionAnswer } from "../services/interview.api";
import "../../../styles/interview.css";

const DEFAULT_TOPICS = [
  "JavaScript",
  "React",
  "Node.js & Express",
  "Databases (SQL & MongoDB)",
  "Data Structures & Algorithms",
  "System Design",
  "HTML, CSS & Web Fundamentals",
  "Git, DevOps & Security",
  "Behavioral & HR",
];

// ── Safe Analysis Parser ──────────────────────────────────────────────────────
function parseSafeAnalysis(rawAnalysis, reportFallback) {
  if (!rawAnalysis && !reportFallback) {
    return null;
  }

  let data = rawAnalysis;
  if (typeof data === "string") {
    try {
      const cleaned = data.replace(/```json/g, "").replace(/```/g, "").trim();
      data = JSON.parse(cleaned);
    } catch {
      data = null;
    }
  }

  if (
    data &&
    typeof data.matchScore === "number" &&
    data.matchScore >= 0 &&
    data.matchScore <= 100 &&
    Array.isArray(data.skills)
  ) {
    return {
      matchScore: Math.round(data.matchScore),
      summary: typeof data.summary === "string" ? data.summary : "Candidate evaluation summary.",
      skills: data.skills.map((s) => ({
        name: String(s.name || "Skill"),
        level: Math.min(100, Math.max(0, Number(s.level) || 50)),
        status: ["strong", "partial", "missing"].includes(s.status) ? s.status : "partial",
      })),
      strengths: Array.isArray(data.strengths) ? data.strengths.map(String) : [],
      gaps: Array.isArray(data.gaps) ? data.gaps.map(String) : [],
      focusAreas: Array.isArray(data.focusAreas) ? data.focusAreas.map(String) : [],
    };
  }

  if (reportFallback && typeof reportFallback.matchScore === "number") {
    const gaps = Array.isArray(reportFallback.skillGaps)
      ? reportFallback.skillGaps.map((g) => g.skill || String(g))
      : [];
    return {
      matchScore: Math.round(reportFallback.matchScore),
      summary: `Candidate profile matches approximately ${reportFallback.matchScore}% of the core qualifications for this role.`,
      skills: [
        { name: "Technical Foundation", level: Math.min(95, reportFallback.matchScore + 5), status: "strong" },
        { name: "Communication & Collaboration", level: 80, status: "strong" },
        ...gaps.slice(0, 3).map((gap) => ({
          name: gap,
          level: 45,
          status: "missing",
        })),
      ],
      strengths: [
        "Core technical competence aligned with the submitted requirements.",
        "Clear background and practical development experience.",
      ],
      gaps: gaps.length
        ? gaps.slice(0, 3).map((g) => `Preparation needed in ${g}.`)
        : ["System scale and operational tradeoffs."],
      focusAreas: [
        "Review architecture and performance patterns for the target role.",
        "Practice structured behavioral answers using the STAR method.",
      ],
    };
  }

  return null;
}

function getStrengthVariant(score) {
  if (score >= 70) return "success";
  if (score >= 50) return "warning";
  return "danger";
}

function getDifficultyVariant(difficulty) {
  const d = String(difficulty || "").toLowerCase();
  if (d === "easy") return "success";
  if (d === "hard") return "danger";
  return "warning";
}

function getAuditVariant(status) {
  if (status === "strong") return "success";
  if (status === "weak") return "warning";
  return "danger";
}

const METRIC_LABELS = [
  { key: "impactAndMetrics", label: "Impact & Metrics" },
  { key: "technicalDepth", label: "Technical Depth" },
  { key: "structureAndClarity", label: "Structure & Clarity" },
  { key: "atsCompatibility", label: "ATS Compatibility" },
  { key: "projectQuality", label: "Project Proof & Links" },
];

// ── Loading Skeleton for Analysis Card ───────────────────────────────────────
const AnalysisSkeleton = () => (
  <Card className="analysis-card" aria-label="Loading analysis">
    <div className="analysis-card__header">
      <div className="analysis-card__title-wrap" style={{ width: "60%" }}>
        <Skeleton className="skeleton-text" style={{ width: "30%" }} />
        <Skeleton className="skeleton-title" style={{ width: "80%" }} />
        <Skeleton className="skeleton-text" style={{ width: "95%" }} />
      </div>
    </div>
    <div className="analysis-score-grid">
      <Skeleton style={{ height: "64px", width: "120px" }} />
      <Skeleton style={{ height: "24px", width: "100%" }} />
    </div>
    <div className="analysis-skills-section">
      <Skeleton className="skeleton-text" style={{ width: "25%" }} />
      <div className="analysis-skills-grid">
        <Skeleton style={{ height: "72px" }} />
        <Skeleton style={{ height: "72px" }} />
        <Skeleton style={{ height: "72px" }} />
      </div>
    </div>
  </Card>
);

// ── Interactive Question Card with Practice & Feedback ───────────────────────
const QuestionCard = ({ item, index, role, onFeedbackReceived, savedFeedback }) => {
  const [open, setOpen] = useState(false);
  const [userAnswer, setUserAnswer] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [feedback, setFeedback] = useState(savedFeedback || null);
  const [error, setError] = useState("");

  const handleEvaluate = async () => {
    if (!userAnswer.trim()) {
      setError("Please write an answer before requesting feedback.");
      return;
    }
    setError("");
    setEvaluating(true);

    try {
      const data = await evaluateQuestionAnswer({
        question: item.question,
        answer: userAnswer.trim(),
        intention: item.intention,
        modelAnswer: item.answer,
        role: role || "Software Engineer",
      });

      if (data?.feedback) {
        setFeedback(data.feedback);
        if (onFeedbackReceived) {
          onFeedbackReceived(index, item.question, userAnswer.trim(), data.feedback);
        }
      }
    } catch (err) {
      console.error(err);
      setError("Unable to evaluate answer right now. Please try again.");
    } finally {
      setEvaluating(false);
    }
  };

  const getScoreVariant = (score) => {
    if (score >= 8) return "success";
    if (score >= 6) return "warning";
    return "danger";
  };

  return (
    <Card className="question-card">
      <div className="question-card__header">
        <div className="question-card__left">
          <span className="question-card__index">Q{index + 1}</span>
          <div className="question-card__title-wrap">
            <h3 className="question-card__title">{item.question}</h3>
            {(item.difficulty || item.topic) && (
              <div className="question-card__meta">
                {item.difficulty && (
                  <Badge variant={getDifficultyVariant(item.difficulty)}>
                    {item.difficulty}
                  </Badge>
                )}
                {item.topic && <Badge variant="neutral">{item.topic}</Badge>}
              </div>
            )}
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
        >
          {open ? "Hide details" : "Practice & benchmarks"}
        </Button>
      </div>

      {open && (
        <div className="question-card__sections">
          <div className="question-card__section">
            <span className="question-card__section-label">Intention of question</span>
            <p className="question-card__section-content">{item.intention}</p>
          </div>

          <div className="question-card__section">
            <span className="question-card__section-label">Benchmark answer</span>
            <p className="question-card__section-content">{item.answer}</p>
          </div>

          <div className="answer-practice-wrap">
            <div className="answer-practice__header">
              <span className="answer-practice__label">Your practice answer</span>
              {feedback && (
                <Badge variant={getScoreVariant(feedback.score)}>
                  Score: {feedback.score} / 10
                </Badge>
              )}
            </div>

            <Textarea
              rows={4}
              placeholder="Type your response as you would explain it to an interviewer..."
              value={userAnswer}
              onChange={(e) => {
                setUserAnswer(e.target.value);
                if (error) setError("");
              }}
              error={error}
              disabled={evaluating}
              aria-label="Your practice answer"
            />

            <div className="answer-practice__actions">
              <Button
                variant="primary"
                size="sm"
                loading={evaluating}
                disabled={evaluating}
                onClick={handleEvaluate}
              >
                {evaluating ? "Evaluating..." : "Get feedback on my answer"}
              </Button>
            </div>

            {feedback && (
              <div className="feedback-card" role="region" aria-label="Answer feedback">
                <div className="feedback-card__top">
                  <span className="form-field__label">Answer Evaluation</span>
                  <div className="feedback-score-display">
                    <span className="feedback-score-num">{feedback.score}</span>
                    <span className="feedback-score-denom">/ 10</span>
                  </div>
                </div>

                <ProgressBar
                  value={feedback.score * 10}
                  variant={getScoreVariant(feedback.score)}
                  ariaLabel={`Score: ${feedback.score} out of 10`}
                />

                <div className="feedback-item">
                  <span className="feedback-item__title feedback-item__title--good">
                    What was good
                  </span>
                  <p className="feedback-item__text">{feedback.whatWasGood}</p>
                </div>

                <div className="feedback-item">
                  <span className="feedback-item__title feedback-item__title--improve">
                    What to improve
                  </span>
                  <p className="feedback-item__text">{feedback.whatToImprove}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};

// ── Main Interview Component ──────────────────────────────────────────────────
const InterviewContent = ({ interviewId, initialTab }) => {
  const {
    report,
    getReportById,
    attachProjectLinks,
    loadTopicQuestions,
    loading,
    downloadResume,
    error: interviewError,
  } = useInterview();

  const [activeTabOverride, setActiveTabOverride] = useState(
    initialTab && ["voice", "project", "topics", "resume", "technical", "behavioral", "results", "roadmap"].includes(initialTab)
      ? initialTab
      : null
  );
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [evaluatedAnswers, setEvaluatedAnswers] = useState({});

  // Project link inline analyzer state
  const [projectInputOverride, setProjectInputOverride] = useState(null);
  const [analyzingProjects, setAnalyzingProjects] = useState(false);
  const [projectError, setProjectError] = useState("");
  const [projectSuccess, setProjectSuccess] = useState("");

  // Topic-wise 10 questions state
  const [selectedTopic, setSelectedTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");
  const [loadingTopic, setLoadingTopic] = useState(false);
  const [topicError, setTopicError] = useState("");

  const activeTab = useMemo(() => {
    if (activeTabOverride) return activeTabOverride;
    if (report?.reportType === "project" && report?.projectQuestions?.length) {
      return "project";
    }
    return "technical";
  }, [activeTabOverride, report]);

  const setActiveTab = useCallback((tab) => {
    setActiveTabOverride(tab);
  }, []);

  const projectInput = useMemo(() => {
    if (projectInputOverride !== null) return projectInputOverride;
    return report?.projectLinks?.length ? report.projectLinks.join("\n") : "";
  }, [projectInputOverride, report]);

  useEffect(() => {
    if (interviewId) {
      getReportById(interviewId);
    }
  }, [interviewId, getReportById]);

  const availableTopics = useMemo(() => {
    const merged = [
      ...(report?.detectedTopics || []),
      ...(report?.topicQuestions || []).map((g) => g.topic),
    ];
    if (!merged.length) return DEFAULT_TOPICS;
    const seen = new Set();
    const out = [];
    for (const t of [...merged, ...DEFAULT_TOPICS]) {
      const clean = String(t || "").trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    }
    return out;
  }, [report]);

  const cachedTopicMap = useMemo(() => {
    const map = {};
    (report?.topicQuestions || []).forEach((g) => {
      if (g?.topic && Array.isArray(g.questions)) {
        map[g.topic.toLowerCase()] = g.questions;
      }
    });
    return map;
  }, [report]);

  const activeTopicQuestions = useMemo(() => {
    if (!selectedTopic) return [];
    return cachedTopicMap[selectedTopic.toLowerCase()] || [];
  }, [selectedTopic, cachedTopicMap]);

  const handleSelectTopic = useCallback(
    async (topicName, forceRefresh = false) => {
      const clean = String(topicName || "").trim();
      if (!clean || !interviewId) return;

      setSelectedTopic(clean);
      setTopicError("");

      const alreadyCached = cachedTopicMap[clean.toLowerCase()];
      if (!forceRefresh && alreadyCached?.length >= 10) {
        return;
      }

      setLoadingTopic(true);
      try {
        await loadTopicQuestions(interviewId, clean, forceRefresh);
      } catch (err) {
        console.error(err);
        setTopicError(
          err?.response?.data?.message ||
            "Unable to load 10 questions for this topic. Please try again."
        );
      } finally {
        setLoadingTopic(false);
      }
    },
    [interviewId, cachedTopicMap, loadTopicQuestions]
  );

  const handleOpenTopicsTab = useCallback(() => {
    setActiveTab("topics");
    if (!selectedTopic && availableTopics.length && interviewId) {
      handleSelectTopic(availableTopics[0]);
    }
  }, [setActiveTab, selectedTopic, availableTopics, interviewId, handleSelectTopic]);

  const handleCustomTopicSubmit = (e) => {
    e.preventDefault();
    const clean = customTopic.trim();
    if (clean.length < 2) {
      setTopicError("Please enter a valid topic name (e.g., Redux, Docker, SQL, OOP).");
      return;
    }
    setCustomTopic("");
    handleSelectTopic(clean);
  };

  const handleAnalyzeProjects = async (e) => {
    e.preventDefault();
    setProjectError("");
    setProjectSuccess("");

    if (!projectInput.trim()) {
      setProjectError("Please paste at least one GitHub repo or live project URL.");
      return;
    }

    setAnalyzingProjects(true);
    try {
      await attachProjectLinks(interviewId, projectInput.trim());
      setProjectSuccess("Project analyzed! Generated 10 project-specific interview questions.");
      setTimeout(() => setProjectSuccess(""), 5000);
    } catch (err) {
      console.error(err);
      setProjectError(
        err?.response?.data?.message ||
          "Unable to analyze project links. Please check the URL and try again."
      );
    } finally {
      setAnalyzingProjects(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError(null);
    setDownloadSuccess(false);
    try {
      await downloadResume(interviewId);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err) {
      console.error(err);
      setDownloadError(
        err?.message || "Failed to download resume PDF. Please try again."
      );
      setTimeout(() => setDownloadError(null), 5000);
    } finally {
      setDownloading(false);
    }
  };

  const handleRecordFeedback = useCallback((index, question, answer, feedback) => {
    setEvaluatedAnswers((prev) => ({
      ...prev,
      [question]: { index, question, answer, feedback },
    }));
  }, []);

  const parsedAnalysis = useMemo(() => {
    if (!report) return null;
    return parseSafeAnalysis(report.analysis, report);
  }, [report]);

  const resumeAudit = report?.resumeAnalysis || null;

  const answeredList = useMemo(() => {
    return Object.values(evaluatedAnswers);
  }, [evaluatedAnswers]);

  const averageScore = useMemo(() => {
    if (!answeredList.length) return 0;
    const total = answeredList.reduce((acc, curr) => acc + (curr.feedback?.score || 0), 0);
    return (total / answeredList.length).toFixed(1);
  }, [answeredList]);

  const totalQuestionsAvailable = useMemo(() => {
    const topicTotal = (report?.topicQuestions || []).reduce(
      (sum, g) => sum + (g.questions?.length || 0),
      0
    );
    return (
      (report?.technicalQuestions?.length || 0) +
      (report?.behavioralQuestions?.length || 0) +
      (report?.projectQuestions?.length || 0) +
      topicTotal
    );
  }, [report]);

  if (loading && !report) {
    return (
      <AppLayout>
        <div className="interview-page">
          <AnalysisSkeleton />
        </div>
      </AppLayout>
    );
  }

  if (interviewError || (!report && !loading)) {
    return (
      <AppLayout>
        <div className="interview-page">
          <Alert
            variant="danger"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => getReportById(interviewId)}
              >
                Retry
              </Button>
            }
          >
            {interviewError || "Failed to load interview report. Please try again."}
          </Alert>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="interview-page">
        {/* ── Top Header ── */}
        <header className="interview-header">
          <div className="interview-header__meta">
            <span className="interview-header__label">
              {report.reportType === "project" ? "Project Interview Prep" : "Practice session"}
            </span>
            <h1 className="interview-header__title">
              {report.title || "Interview Practice Session"}
            </h1>
          </div>

          <div className="interview-header__actions">
            <Button
              variant="secondary"
              onClick={handleDownload}
              loading={downloading}
              disabled={downloading}
            >
              {downloading
                ? "Preparing PDF..."
                : downloadSuccess
                ? "Downloaded!"
                : "Download Resume PDF"}
            </Button>
            <Link to="/">
              <Button variant="ghost">New interview</Button>
            </Link>
          </div>
        </header>

        {downloadError && (
          <div style={{ marginBottom: "1rem" }}>
            <Alert variant="danger">{downloadError}</Alert>
          </div>
        )}
        {downloadSuccess && (
          <div style={{ marginBottom: "1rem" }}>
            <Alert variant="success">Resume PDF downloaded successfully!</Alert>
          </div>
        )}

        {/* ── Overview Summary Card (Role Match + Resume Strength) ── */}
        {parsedAnalysis ? (
          <Card className="analysis-card" aria-label="Candidate analysis">
            <div className="analysis-card__header">
              <div className="analysis-card__title-wrap">
                <span className="analysis-card__kicker">
                  {report.reportType === "project" ? "Project & Skill Overview" : "Role Match & Resume Strength"}
                </span>
                <h2 className="analysis-card__title">Qualifications & Readiness Summary</h2>
                <p className="analysis-card__summary">{parsedAnalysis.summary}</p>
              </div>
              {resumeAudit && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveTab("resume")}
                >
                  View full resume audit
                </Button>
              )}
            </div>

            <div className="overview-scores-row">
              {/* Role Match Score */}
              <div className="overview-score-card">
                <div className="overview-score-card__top">
                  <span className="analysis-score-number">{parsedAnalysis.matchScore}%</span>
                  <Badge variant={getStrengthVariant(parsedAnalysis.matchScore)}>
                    Role Match
                  </Badge>
                </div>
                <ProgressBar
                  value={parsedAnalysis.matchScore}
                  variant={
                    parsedAnalysis.matchScore >= 80
                      ? "success"
                      : parsedAnalysis.matchScore >= 60
                      ? "primary"
                      : "warning"
                  }
                  ariaLabel={`Match Score: ${parsedAnalysis.matchScore}%`}
                />
                <p className="form-field__helper">
                  Alignment between your background/project and target role.
                </p>
              </div>

              {/* Resume Strength Score */}
              {resumeAudit ? (
                <div className="overview-score-card">
                  <div className="overview-score-card__top">
                    <span className="analysis-score-number">{resumeAudit.overallScore}/100</span>
                    <Badge variant={getStrengthVariant(resumeAudit.overallScore)}>
                      {resumeAudit.strengthLevel}
                    </Badge>
                  </div>
                  <ProgressBar
                    value={resumeAudit.overallScore}
                    variant={getStrengthVariant(resumeAudit.overallScore)}
                    ariaLabel={`Resume Strength Score: ${resumeAudit.overallScore} out of 100`}
                  />
                  <p className="form-field__helper">
                    {resumeAudit.hasResume
                      ? "Resume strength audit (impact, ATS, depth, structure & project proof)."
                      : "Estimated from text summary — upload a PDF for full formatting & ATS check."}
                  </p>
                </div>
              ) : (
                <div className="overview-score-card">
                  <div className="overview-score-card__top">
                    <span className="analysis-score-number">
                      {report.projectQuestions?.length || 0} Qs
                    </span>
                    <Badge variant="primary">Project Deep-Dive</Badge>
                  </div>
                  <p className="form-field__helper">
                    Add a resume on the home page anytime to unlock the full Resume Strength Audit.
                  </p>
                </div>
              )}
            </div>

            {parsedAnalysis.skills && parsedAnalysis.skills.length > 0 && (
              <div className="analysis-skills-section">
                <span className="analysis-section-heading">Key Skills Evaluation</span>
                <div className="analysis-skills-grid">
                  {parsedAnalysis.skills.map((skill, i) => {
                    const statusVariant =
                      skill.status === "strong"
                        ? "success"
                        : skill.status === "partial"
                        ? "warning"
                        : "danger";

                    return (
                      <div key={i} className="skill-item-card">
                        <div className="skill-item-card__header">
                          <span className="skill-item-card__name">{skill.name}</span>
                          <Badge variant={statusVariant}>{skill.status}</Badge>
                        </div>
                        <ProgressBar
                          value={skill.level}
                          variant={statusVariant}
                          valueText={`${skill.level}%`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="analysis-details-grid">
              <div className="analysis-column">
                <span className="analysis-column__title">
                  <Badge variant="success">Strengths</Badge>
                </span>
                <ul className="analysis-list">
                  {parsedAnalysis.strengths.map((item, idx) => (
                    <li key={idx} className="analysis-list__item">
                      <span className="analysis-list__bullet" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="analysis-column">
                <span className="analysis-column__title">
                  <Badge variant="danger">Identified Gaps</Badge>
                </span>
                <ul className="analysis-list">
                  {parsedAnalysis.gaps.map((item, idx) => (
                    <li key={idx} className="analysis-list__item">
                      <span className="analysis-list__bullet" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="analysis-column">
                <span className="analysis-column__title">
                  <Badge variant="primary">Focus Areas</Badge>
                </span>
                <ul className="analysis-list">
                  {parsedAnalysis.focusAreas.map((item, idx) => (
                    <li key={idx} className="analysis-list__item">
                      <span className="analysis-list__bullet" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        ) : null}

        {/* ── Section Navigation Tabs ── */}
        <nav className="interview-tabs" aria-label="Question sections">
          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "voice" ? "interview-tab-btn--active" : ""
            }`}
            onClick={() => setActiveTab("voice")}
          >
            AI Voice Tutor
            <Badge variant="success">Live</Badge>
          </button>

          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "project" ? "interview-tab-btn--active" : ""
            }`}
            onClick={() => setActiveTab("project")}
          >
            Project Questions
            <Badge variant={report.projectQuestions?.length ? "primary" : "neutral"}>
              {report.projectQuestions?.length || 0}
            </Badge>
          </button>

          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "topics" ? "interview-tab-btn--active" : ""
            }`}
            onClick={handleOpenTopicsTab}
          >
            Topics (10 Qs each)
            <Badge variant="primary">{availableTopics.length}</Badge>
          </button>

          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "resume" ? "interview-tab-btn--active" : ""
            }`}
            onClick={() => setActiveTab("resume")}
          >
            Resume Strength
            {resumeAudit && (
              <Badge variant={getStrengthVariant(resumeAudit.overallScore)}>
                {resumeAudit.overallScore}%
              </Badge>
            )}
          </button>

          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "technical" ? "interview-tab-btn--active" : ""
            }`}
            onClick={() => setActiveTab("technical")}
          >
            Technical
            <Badge variant="neutral">{report.technicalQuestions?.length || 0}</Badge>
          </button>

          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "behavioral" ? "interview-tab-btn--active" : ""
            }`}
            onClick={() => setActiveTab("behavioral")}
          >
            Behavioral
            <Badge variant="neutral">{report.behavioralQuestions?.length || 0}</Badge>
          </button>

          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "results" ? "interview-tab-btn--active" : ""
            }`}
            onClick={() => setActiveTab("results")}
          >
            Results
            {answeredList.length > 0 && (
              <Badge variant="primary">{answeredList.length}</Badge>
            )}
          </button>

          <button
            type="button"
            className={`interview-tab-btn ${
              activeTab === "roadmap" ? "interview-tab-btn--active" : ""
            }`}
            onClick={() => setActiveTab("roadmap")}
          >
            Roadmap
            <Badge variant="neutral">{report.preparationPlan?.length || 0}d</Badge>
          </button>
        </nav>

        {/* ── Tab Content: Live AI Voice Interview Tutor ── */}
        {activeTab === "voice" && <VoiceInterviewTutor report={report} />}

        {/* ── Tab Content: Project Link Questions (10 Qs) ── */}
        {activeTab === "project" && (
          <section className="tab-section-stack" aria-label="Project link interview questions">
            <Card className="project-analyzer-card">
              <div className="project-analyzer-card__header">
                <div>
                  <span className="analysis-card__kicker">Project Link Analyzer</span>
                  <h2 className="analysis-card__title">
                    Get 10 interview questions from your project link
                  </h2>
                  <p className="analysis-card__summary">
                    Paste one or more public GitHub repo URLs or live deployed links. We inspect the stack, README, and structure to craft project-specific questions.
                  </p>
                </div>
              </div>

              <form onSubmit={handleAnalyzeProjects} className="project-inline-form">
                <Textarea
                  rows={2}
                  placeholder={"https://github.com/username/my-project\nhttps://my-project.vercel.app"}
                  value={projectInput}
                  onChange={(e) => {
                    setProjectInputOverride(e.target.value);
                    if (projectError) setProjectError("");
                  }}
                  disabled={analyzingProjects}
                  aria-label="Project links"
                />
                <div className="project-inline-form__actions">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={analyzingProjects}
                    disabled={analyzingProjects}
                  >
                    {analyzingProjects
                      ? "Analyzing project..."
                      : report.projectQuestions?.length
                      ? "Re-analyze & update 10 Qs"
                      : "Analyze & generate 10 Qs"}
                  </Button>
                </div>
              </form>

              {projectError && <Alert variant="danger">{projectError}</Alert>}
              {projectSuccess && <Alert variant="success">{projectSuccess}</Alert>}

              {report.projectContexts?.length > 0 && (
                <div className="project-context-grid">
                  {report.projectContexts.map((proj, idx) => (
                    <div key={idx} className="project-context-card">
                      <div className="project-context-card__top">
                        <a
                          href={proj.url}
                          target="_blank"
                          rel="noreferrer"
                          className="project-context-card__name"
                        >
                          {proj.name || proj.url}
                        </a>
                        <Badge variant={proj.fetchedOk ? "success" : "warning"}>
                          {proj.type === "github" ? "GitHub" : "Live Site"}
                        </Badge>
                      </div>
                      {proj.description && (
                        <p className="project-context-card__desc">{proj.description}</p>
                      )}
                      {proj.techStack?.length > 0 && (
                        <div className="project-context-card__tags">
                          {proj.techStack.slice(0, 8).map((tech, i) => (
                            <Badge key={i} variant="neutral">
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {proj.note && (
                        <p className="project-context-card__note">{proj.note}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {report.projectQuestions?.length > 0 ? (
              <div className="questions-list">
                {report.projectQuestions.map((q, i) => (
                  <QuestionCard
                    key={`proj-${i}`}
                    item={q}
                    index={i}
                    role={report.title}
                    savedFeedback={evaluatedAnswers[q.question]?.feedback}
                    onFeedbackReceived={handleRecordFeedback}
                  />
                ))}
              </div>
            ) : (
              <Card padding="lg" style={{ textAlign: "center" }}>
                <p className="form-field__label">No project links analyzed yet</p>
                <p className="form-field__helper" style={{ marginTop: "4px" }}>
                  Paste a GitHub repository or live website URL above and click "Analyze & generate 10 Qs".
                </p>
              </Card>
            )}
          </section>
        )}

        {/* ── Tab Content: Topic-Wise 10 Important Questions ── */}
        {activeTab === "topics" && (
          <section className="tab-section-stack" aria-label="Topic-wise important interview questions">
            <Card className="topic-selector-card">
              <div className="topic-selector-card__header">
                <div>
                  <span className="analysis-card__kicker">Complete Topic Bank</span>
                  <h2 className="analysis-card__title">
                    10 important questions for almost every topic
                  </h2>
                  <p className="analysis-card__summary">
                    Select any topic below—or enter your own custom topic—to get 10 high-priority interview questions with model answers and AI feedback.
                  </p>
                </div>
                {selectedTopic && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSelectTopic(selectedTopic, true)}
                    disabled={loadingTopic}
                  >
                    Refresh 10 Qs
                  </Button>
                )}
              </div>

              <div className="topic-chips-grid">
                {availableTopics.map((topicName) => {
                  const isActive =
                    selectedTopic.toLowerCase() === topicName.toLowerCase();
                  const isCached = Boolean(
                    cachedTopicMap[topicName.toLowerCase()]?.length >= 10
                  );
                  return (
                    <button
                      key={topicName}
                      type="button"
                      className={`topic-chip ${isActive ? "topic-chip--active" : ""}`}
                      onClick={() => handleSelectTopic(topicName)}
                      disabled={loadingTopic && isActive}
                    >
                      <span>{topicName}</span>
                      <span className="topic-chip__count">
                        {isCached ? "10 ✓" : "10"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCustomTopicSubmit} className="custom-topic-form">
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => {
                    setCustomTopic(e.target.value);
                    if (topicError) setTopicError("");
                  }}
                  placeholder="Enter any other topic (e.g., TypeScript, Next.js, Redis, Docker, OOP, OS, CN)..."
                  className="custom-topic-input"
                  disabled={loadingTopic}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={loadingTopic}
                >
                  Get 10 Questions
                </Button>
              </form>

              {topicError && <Alert variant="danger">{topicError}</Alert>}
            </Card>

            {loadingTopic ? (
              <Card padding="lg" style={{ textAlign: "center" }}>
                <p className="form-field__label">
                  Preparing 10 important questions for "{selectedTopic}"...
                </p>
                <p className="form-field__helper" style={{ marginTop: "4px" }}>
                  Tailoring questions and benchmark answers to your profile.
                </p>
              </Card>
            ) : activeTopicQuestions.length > 0 ? (
              <div className="questions-list">
                <div className="topic-list-banner">
                  <span className="topic-list-banner__title">
                    {selectedTopic} — Top {activeTopicQuestions.length} Important Questions
                  </span>
                </div>
                {activeTopicQuestions.map((q, i) => (
                  <QuestionCard
                    key={`${selectedTopic}-${i}`}
                    item={q}
                    index={i}
                    role={report.title}
                    savedFeedback={evaluatedAnswers[q.question]?.feedback}
                    onFeedbackReceived={handleRecordFeedback}
                  />
                ))}
              </div>
            ) : null}
          </section>
        )}

        {/* ── Tab Content: Honest Resume Strength Analysis ── */}
        {activeTab === "resume" && (
          <section className="tab-section-stack" aria-label="Resume strength analysis">
            {resumeAudit ? (
              <Card className="analysis-card">
                <div className="analysis-card__header">
                  <div className="analysis-card__title-wrap">
                    <span className="analysis-card__kicker">Resume Strength Analysis</span>
                    <h2 className="analysis-card__title">
                      How strong is your resume?
                    </h2>
                    <p className="analysis-card__summary">{resumeAudit.verdict}</p>
                  </div>
                  <Badge variant={getStrengthVariant(resumeAudit.overallScore)}>
                    {resumeAudit.strengthLevel}
                  </Badge>
                </div>

                {!resumeAudit.hasResume && (
                  <Alert variant="warning">
                    No resume PDF was uploaded for this session. Scores below are estimated from your text summary—upload your PDF on the home page for a complete formatting, contact-link, and ATS audit.
                  </Alert>
                )}

                <div className="analysis-score-grid">
                  <div className="analysis-score-number-wrap">
                    <span className="analysis-score-number">
                      {resumeAudit.overallScore}/100
                    </span>
                    <span className="analysis-score-label">
                      Resume Strength
                    </span>
                  </div>
                  <div className="analysis-score-bar-wrap">
                    <ProgressBar
                      value={resumeAudit.overallScore}
                      variant={getStrengthVariant(resumeAudit.overallScore)}
                      ariaLabel={`Resume Strength: ${resumeAudit.overallScore} out of 100`}
                    />
                    <p className="form-field__helper">
                      Rated Weak (&lt;40), Needs Improvement (40–54), Average (55–69), Strong (70–84), Very Strong (85+).
                    </p>
                  </div>
                </div>

                {/* 5 Core Resume Metrics */}
                <div className="analysis-skills-section">
                  <span className="analysis-section-heading">Detailed Score Breakdown</span>
                  <div className="analysis-skills-grid">
                    {METRIC_LABELS.map(({ key, label }) => {
                      const val = Number(resumeAudit.metrics?.[key]) || 0;
                      return (
                        <div key={key} className="skill-item-card">
                          <div className="skill-item-card__header">
                            <span className="skill-item-card__name">{label}</span>
                            <Badge variant={getStrengthVariant(val)}>{val}%</Badge>
                          </div>
                          <ProgressBar
                            value={val}
                            variant={getStrengthVariant(val)}
                            ariaLabel={`${label}: ${val}%`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section-by-Section Audit */}
                {resumeAudit.sectionAudit?.length > 0 && (
                  <div className="analysis-skills-section">
                    <span className="analysis-section-heading">Section-by-Section Audit</span>
                    <div className="resume-audit-grid">
                      {resumeAudit.sectionAudit.map((sec, idx) => (
                        <div key={idx} className="resume-audit-item">
                          <div className="resume-audit-item__top">
                            <span className="skill-item-card__name">{sec.section}</span>
                            <Badge variant={getAuditVariant(sec.status)}>
                              {sec.status}
                            </Badge>
                          </div>
                          <p className="resume-audit-item__feedback">{sec.feedback}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Strong / Weak / Missing / Actionable Tips */}
                <div className="resume-feedback-grid">
                  <div className="analysis-column">
                    <span className="analysis-column__title">
                      <Badge variant="success">What Is Strong</Badge>
                    </span>
                    <ul className="analysis-list">
                      {(resumeAudit.strongPoints || []).map((item, idx) => (
                        <li key={idx} className="analysis-list__item">
                          <span className="analysis-list__bullet" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="analysis-column">
                    <span className="analysis-column__title">
                      <Badge variant="danger">What Is Weak</Badge>
                    </span>
                    <ul className="analysis-list">
                      {(resumeAudit.weakPoints || []).map((item, idx) => (
                        <li key={idx} className="analysis-list__item">
                          <span className="analysis-list__bullet" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="analysis-column">
                    <span className="analysis-column__title">
                      <Badge variant="warning">Missing Elements</Badge>
                    </span>
                    <ul className="analysis-list">
                      {(resumeAudit.missingElements || []).map((item, idx) => (
                        <li key={idx} className="analysis-list__item">
                          <span className="analysis-list__bullet" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="analysis-column">
                    <span className="analysis-column__title">
                      <Badge variant="primary">How to Make It Stronger</Badge>
                    </span>
                    <ul className="analysis-list">
                      {(resumeAudit.actionableTips || []).map((item, idx) => (
                        <li key={idx} className="analysis-list__item">
                          <span className="analysis-list__bullet" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>
            ) : (
              <Card padding="lg" style={{ textAlign: "center" }}>
                <p className="form-field__label">Resume strength analysis unavailable</p>
                <p className="form-field__helper" style={{ marginTop: "4px" }}>
                  Start a new interview with your resume PDF uploaded to get a full strength score, weak points, missing elements, and improvement checklist.
                </p>
              </Card>
            )}
          </section>
        )}

        {/* ── Tab Content: Technical Questions (10) ── */}
        {activeTab === "technical" && (
          <section className="questions-list" aria-label="Technical questions">
            {report.technicalQuestions?.map((q, i) => (
              <QuestionCard
                key={i}
                item={q}
                index={i}
                role={report.title}
                savedFeedback={evaluatedAnswers[q.question]?.feedback}
                onFeedbackReceived={handleRecordFeedback}
              />
            ))}
          </section>
        )}

        {/* ── Tab Content: Behavioral Questions (10) ── */}
        {activeTab === "behavioral" && (
          <section className="questions-list" aria-label="Behavioral questions">
            {report.behavioralQuestions?.map((q, i) => (
              <QuestionCard
                key={i}
                item={q}
                index={i}
                role={report.title}
                savedFeedback={evaluatedAnswers[q.question]?.feedback}
                onFeedbackReceived={handleRecordFeedback}
              />
            ))}
          </section>
        )}

        {/* ── Tab Content: Final Results & Per-Answer Feedback ── */}
        {activeTab === "results" && (
          <section className="results-summary" aria-label="Final practice results">
            <div className="results-stats-grid">
              <div className="results-stat-card">
                <span className="results-stat-num">{answeredList.length}</span>
                <span className="results-stat-label">
                  Questions Attempted (out of {totalQuestionsAvailable} loaded)
                </span>
              </div>

              <div className="results-stat-card">
                <span className="results-stat-num">
                  {averageScore > 0 ? `${averageScore} / 10` : "—"}
                </span>
                <span className="results-stat-label">Average Practice Score</span>
                {averageScore > 0 && (
                  <ProgressBar
                    value={Number(averageScore) * 10}
                    variant={
                      Number(averageScore) >= 8
                        ? "success"
                        : Number(averageScore) >= 6
                        ? "warning"
                        : "danger"
                    }
                  />
                )}
              </div>
            </div>

            {answeredList.length === 0 ? (
              <Card padding="lg" style={{ textAlign: "center" }}>
                <p className="form-field__label">No answers evaluated yet</p>
                <p className="form-field__helper" style={{ marginTop: "4px" }}>
                  Open any project, topic, technical, or behavioral question, type your response, and click "Get feedback on my answer".
                </p>
              </Card>
            ) : (
              <div className="questions-list">
                {answeredList.map((entry, idx) => (
                  <Card key={idx} className="feedback-card">
                    <div className="feedback-card__top">
                      <div>
                        <span className="form-field__status">Question</span>
                        <h3 className="question-card__title">{entry.question}</h3>
                      </div>
                      <div className="feedback-score-display">
                        <span className="feedback-score-num">{entry.feedback.score}</span>
                        <span className="feedback-score-denom">/ 10</span>
                      </div>
                    </div>

                    <ProgressBar
                      value={entry.feedback.score * 10}
                      variant={
                        entry.feedback.score >= 8
                          ? "success"
                          : entry.feedback.score >= 6
                          ? "warning"
                          : "danger"
                      }
                    />

                    <div className="feedback-item">
                      <span className="feedback-item__title">Your submitted answer</span>
                      <p className="question-card__section-content">{entry.answer}</p>
                    </div>

                    <div className="feedback-item">
                      <span className="feedback-item__title feedback-item__title--good">
                        What was good
                      </span>
                      <p className="feedback-item__text">{entry.feedback.whatWasGood}</p>
                    </div>

                    <div className="feedback-item">
                      <span className="feedback-item__title feedback-item__title--improve">
                        What to improve
                      </span>
                      <p className="feedback-item__text">{entry.feedback.whatToImprove}</p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ── Tab Content: 7-Day Roadmap ── */}
        {activeTab === "roadmap" && (
          <section className="roadmap-list" aria-label="Preparation roadmap">
            {report.preparationPlan?.map((day) => (
              <Card key={day.day} className="roadmap-card">
                <div className="roadmap-card__header">
                  <span className="roadmap-day-badge">Day {day.day}</span>
                  <h3 className="roadmap-focus-title">{day.focus}</h3>
                </div>
                <ul className="roadmap-tasks-list">
                  {day.tasks?.map((task, i) => (
                    <li key={i}>{task}</li>
                  ))}
                </ul>
              </Card>
            ))}
          </section>
        )}
      </div>
    </AppLayout>
  );
};

const Interview = () => {
  const { interviewId } = useParams();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "";
  return (
    <InterviewContent
      key={interviewId}
      interviewId={interviewId}
      initialTab={initialTab}
    />
  );
};

export default Interview;
