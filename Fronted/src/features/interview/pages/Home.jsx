import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../../components/layout/AppLayout";
import FileUpload from "../../../components/ui/FileUpload";
import Button from "../../../components/ui/Button";
import Alert from "../../../components/ui/Alert";
import { useInterview } from "../hooks/useInterview";
import "../../../styles/home.css";

const isValidHttpUrl = (raw) => {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return false;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".");
  } catch {
    return false;
  }
};

const SAMPLE_PROMPTS = {
  full: [
    {
      kicker: "System Design · Asked often",
      quote:
        "If an endpoint your team owns suddenly drops from 120ms to 2.4s in production, how do you isolate the root cause in the first 10 minutes?",
      hint:
        "Start with logs and metrics to rule out deploys, narrow to DB vs network vs CPU, check query plans and locks, then propose the smallest safe mitigation.",
    },
    {
      kicker: "Engineering Trade-offs",
      quote:
        "Tell me about a time requirements shifted halfway through a sprint. How did you protect both the deadline and code quality?",
      hint:
        "Show early alignment with stakeholders, how you cut scope instead of cutting reliability, and what you communicated clearly.",
    },
    {
      kicker: "Core Backend · High frequency",
      quote:
        "How would you keep a payment or order-creation API safe when a client retries the same request after a network timeout?",
      hint:
        "Walk through idempotency keys, unique DB constraints, atomic transactions, and returning the original response cleanly.",
    },
  ],
  voice: [
    {
      kicker: "Live Voice · Opening round",
      quote:
        "Give me a 60-second walkthrough of your strongest project — what broke during development, and what would you redesign today?",
      hint:
        "Speak naturally. The AI tutor tracks pacing and filler words, listens for ownership, and jumps in with follow-up cross-questions.",
    },
    {
      kicker: "Live Voice · Follow-up",
      quote:
        "You mentioned using caching and indexing there — which query got faster, and how did you invalidate stale data?",
      hint:
        "Tie every tool you mention to a real reason, a measurable gain, and one trade-off you consciously accepted.",
    },
    {
      kicker: "Live Voice · Debugging",
      quote:
        "Walk me through the trickiest bug you fixed recently as if we are pair-debugging on a call.",
      hint:
        "Keep it crisp: symptom → hypothesis → tool/log that proved it → fix → regression safeguard you added afterward.",
    },
  ],
  project: [
    {
      kicker: "Project Review · Architecture",
      quote:
        "Trace a single request through your repository from UI event to database write. If traffic jumped 100x, what fails first?",
      hint:
        "Reference your real folders, middleware, schema indexes, and external API calls — interviewers spot copy-pasted projects instantly.",
    },
    {
      kicker: "Project Review · Security",
      quote:
        "Where do tokens, user inputs, and third-party API keys flow in your app, and what stops someone from abusing them?",
      hint:
        "Cover HttpOnly cookies or auth checks, schema validation, rate limits, env secrets, and ownership checks per record.",
    },
    {
      kicker: "Project Review · Decisions",
      quote:
        "Why did you pick this stack over the obvious alternative, and what technical debt did that choice leave behind?",
      hint:
        "Compare honestly on iteration speed, data model fit, scalability, and what you'd prioritize in v2.",
    },
  ],
};

const Home = () => {
  const navigate = useNavigate();
  const { loading, generateReport, generateFromProject } = useInterview();

  // "full" | "voice" | "project"
  const [mode, setMode] = useState("full");
  const [promptIndex, setPromptIndex] = useState(0);

  const [formData, setFormData] = useState({
    jobDescription: "",
    selfDescription: "",
    projectLinks: "",
  });

  const [resume, setResume] = useState(null);
  const [errors, setErrors] = useState({
    jobDescription: "",
    selfDescription: "",
    projectLinks: "",
    resume: "",
    general: "",
  });
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const modePrompts = SAMPLE_PROMPTS[mode] || SAMPLE_PROMPTS.full;
  const activePrompt = modePrompts[promptIndex % modePrompts.length];

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setPromptIndex(0);
    setHasSubmitted(false);
    setErrors({
      jobDescription: "",
      selfDescription: "",
      projectLinks: "",
      resume: "",
      general: "",
    });
  };

  const handleNextPrompt = () => {
    setPromptIndex((prev) => (prev + 1) % modePrompts.length);
  };

  const handleHighlightAction = (action) => {
    if (action === "voice") {
      handleModeSwitch("voice");
      setTimeout(() => document.getElementById("jobDescription")?.focus(), 60);
    } else if (action === "project") {
      handleModeSwitch("project");
      setTimeout(() => document.getElementById("projectLinks")?.focus(), 60);
    } else {
      handleModeSwitch("full");
      setTimeout(() => {
        document
          .getElementById("resume-step")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 80);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (hasSubmitted && errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (errors.general) {
      setErrors((prev) => ({ ...prev, general: "" }));
    }
  };

  const handleResumeSelect = (file) => {
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    const maxSize = 3 * 1024 * 1024; // 3 MB

    if (!allowedTypes.includes(file.type)) {
      setErrors((prev) => ({ ...prev, resume: "Please upload a PDF file." }));
      setResume(null);
      return;
    }

    if (file.size > maxSize) {
      setErrors((prev) => ({
        ...prev,
        resume: "Resume size must be less than 3 MB.",
      }));
      setResume(null);
      return;
    }

    setResume(file);
    setErrors((prev) => ({ ...prev, resume: "" }));
  };

  const handleResumeRemove = () => {
    setResume(null);
  };

  const validate = () => {
    const newErrors = {
      jobDescription: "",
      selfDescription: "",
      projectLinks: "",
      resume: errors.resume || "",
      general: "",
    };
    let isValid = true;

    const rawLinks = formData.projectLinks
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (mode === "project") {
      if (!rawLinks.length) {
        newErrors.projectLinks =
          "Please paste at least one GitHub repository or live project URL.";
        isValid = false;
      } else if (!rawLinks.every(isValidHttpUrl)) {
        newErrors.projectLinks =
          "One or more project links look invalid. Example: https://github.com/user/project";
        isValid = false;
      }
    } else if (mode === "voice") {
      const trimmedJob = formData.jobDescription.trim();
      if (!trimmedJob) {
        newErrors.jobDescription =
          "Please enter your target role or job description (e.g., MERN Stack Developer).";
        isValid = false;
      } else if (trimmedJob.length < 3) {
        newErrors.jobDescription =
          "Please enter at least 3 characters for your target role.";
        isValid = false;
      }

      const trimmedSelf = formData.selfDescription.trim();
      if (!trimmedSelf) {
        newErrors.selfDescription = "Please tell the AI tutor a bit about yourself.";
        isValid = false;
      } else if (trimmedSelf.length < 10) {
        newErrors.selfDescription =
          "Please write at least 10 characters about yourself.";
        isValid = false;
      }

      if (rawLinks.length && !rawLinks.every(isValidHttpUrl)) {
        newErrors.projectLinks =
          "Please enter valid URLs (e.g. https://github.com/user/repo).";
        isValid = false;
      }
    } else {
      const trimmedJob = formData.jobDescription.trim();
      if (!trimmedJob) {
        newErrors.jobDescription = "Please enter the job description.";
        isValid = false;
      } else if (trimmedJob.length < 20) {
        newErrors.jobDescription =
          "Job description should contain at least 20 characters.";
        isValid = false;
      }

      const trimmedSelf = formData.selfDescription.trim();
      if (!trimmedSelf) {
        newErrors.selfDescription = "Please tell us something about yourself.";
        isValid = false;
      } else if (trimmedSelf.length < 20) {
        newErrors.selfDescription =
          "About you should contain at least 20 characters.";
        isValid = false;
      }

      if (rawLinks.length && !rawLinks.every(isValidHttpUrl)) {
        newErrors.projectLinks =
          "Please enter valid URLs (e.g. https://github.com/user/repo).";
        isValid = false;
      }
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setHasSubmitted(true);

    if (!validate()) {
      return;
    }

    try {
      const data =
        mode === "project"
          ? await generateFromProject({
              projectLinks: formData.projectLinks.trim(),
              selfDescription: formData.selfDescription.trim(),
              jobDescription: formData.jobDescription.trim(),
              resumeFile: resume,
            })
          : await generateReport({
              jobDescription: formData.jobDescription.trim(),
              selfDescription: formData.selfDescription.trim(),
              projectLinks: formData.projectLinks.trim(),
              resumeFile: resume,
            });

      if (data?.interviewReport?._id) {
        const target =
          mode === "voice"
            ? `/interviews/${data.interviewReport._id}?tab=voice`
            : `/interviews/${data.interviewReport._id}`;
        navigate(target);
      } else {
        setErrors((prev) => ({
          ...prev,
          general: "Unable to create interview. Please try again.",
        }));
      }
    } catch (err) {
      console.error("Submission error:", err);
      setErrors((prev) => ({
        ...prev,
        general:
          err?.response?.data?.message ||
          err?.message ||
          "Something went wrong while generating your interview.",
      }));
    }
  };

  return (
    <AppLayout>
      <div className="home-grid">
        {/* LEFT COLUMN: Developer-Grade Hero + Interactive Prompt & Mode Cards */}
        <section className="home-intro" aria-labelledby="intro-heading">
          <div className="home-intro__header">
            <span className="home-intro__badge">
              <span className="home-intro__badge-dot" aria-hidden="true" />
              AI Interview Workspace
            </span>

            <h1 id="intro-heading" className="home-intro__title">
              Walk into every interview ready.
            </h1>

            <p className="home-intro__subtext">
              Run a live mock round with an AI voice tutor, turn any GitHub repo
              into deep-dive project questions, and see honestly how strong your
              resume really is.
            </p>
          </div>

          {/* Interactive Sample Prompt Card */}
          <div className="sample-card">
            <div className="sample-card__header">
              <div className="sample-card__header-left">
                <span className="sample-card__icon" aria-hidden="true">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 2a6 6 0 0 0-6 6c0 2.22 1.2 4.15 3 5.19V17a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-3.81c1.8-1.04 3-2.97 3-5.19a6 6 0 0 0-6-6z" />
                    <line x1="9" y1="21" x2="15" y2="21" />
                  </svg>
                </span>
                <span className="sample-card__kicker">{activePrompt.kicker}</span>
              </div>

              <button
                type="button"
                className="sample-card__next-btn"
                onClick={handleNextPrompt}
                aria-label="Show another sample interview question"
              >
                <span>Next prompt</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>

            <p className="sample-card__quote" key={`${mode}-${promptIndex}`}>
              &ldquo;{activePrompt.quote}&rdquo;
            </p>

            <div className="sample-card__hint">
              <div className="sample-card__hint-top">
                <span className="sample-card__hint-title">What interviewers listen for</span>
                <span className="sample-card__pager">
                  {(promptIndex % modePrompts.length) + 1}/{modePrompts.length}
                </span>
              </div>
              <p className="sample-card__hint-text">{activePrompt.hint}</p>
            </div>
          </div>

          {/* Interactive Capability Cards (click to switch mode & focus) */}
          <div className="home-highlights" role="group" aria-label="Quick start features">
            <button
              type="button"
              className={`home-highlight-item ${
                mode === "voice" ? "home-highlight-item--active" : ""
              }`}
              onClick={() => handleHighlightAction("voice")}
            >
              <div className="home-highlight-item__top">
                <div className="home-highlight-item__icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                  </svg>
                </div>
                <span className="home-highlight-item__tag">Live</span>
              </div>
              <div className="home-highlight-item__text">
                <span className="home-highlight-item__title">Voice Mock Interview</span>
                <span className="home-highlight-item__label">
                  Spoken Q&amp;A, filler-word tracking &amp; follow-ups
                </span>
              </div>
              <span className="home-highlight-item__cta">Try voice &rarr;</span>
            </button>

            <button
              type="button"
              className={`home-highlight-item ${
                mode === "project" ? "home-highlight-item--active" : ""
              }`}
              onClick={() => handleHighlightAction("project")}
            >
              <div className="home-highlight-item__top">
                <div className="home-highlight-item__icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="16 18 22 12 16 6" />
                    <polyline points="8 6 2 12 8 18" />
                  </svg>
                </div>
                <span className="home-highlight-item__tag">10 / topic</span>
              </div>
              <div className="home-highlight-item__text">
                <span className="home-highlight-item__title">Repo &amp; Topic Deep-Dive</span>
                <span className="home-highlight-item__label">
                  10 sharp questions per link &amp; every core topic
                </span>
              </div>
              <span className="home-highlight-item__cta">Paste link &rarr;</span>
            </button>

            <button
              type="button"
              className={`home-highlight-item ${
                mode === "full" ? "home-highlight-item--active" : ""
              }`}
              onClick={() => handleHighlightAction("resume")}
            >
              <div className="home-highlight-item__top">
                <div className="home-highlight-item__icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <polyline points="9 15 11 17 15 13" />
                  </svg>
                </div>
                <span className="home-highlight-item__tag">0–100</span>
              </div>
              <div className="home-highlight-item__text">
                <span className="home-highlight-item__title">Resume Strength Audit</span>
                <span className="home-highlight-item__label">
                  ATS score, weak spots, missing proof &amp; fixes
                </span>
              </div>
              <span className="home-highlight-item__cta">Check score &rarr;</span>
            </button>
          </div>
        </section>

        {/* RIGHT COLUMN: Clean Vertical Stepper Card */}
        <section aria-label="Interview configuration form">
          <div className="home-stepper-card">
            <div className="home-stepper-card__top">
              <div className="mode-switcher" role="tablist" aria-label="Preparation mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "full"}
                  className={`mode-switcher__btn ${
                    mode === "full" ? "mode-switcher__btn--active" : ""
                  }`}
                  onClick={() => handleModeSwitch("full")}
                  disabled={loading}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <line x1="7" y1="9" x2="17" y2="9" />
                    <line x1="7" y1="13" x2="14" y2="13" />
                  </svg>
                  <span>Full Prep</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "voice"}
                  className={`mode-switcher__btn ${
                    mode === "voice" ? "mode-switcher__btn--active" : ""
                  }`}
                  onClick={() => handleModeSwitch("voice")}
                  disabled={loading}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  </svg>
                  <span>Voice Tutor</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "project"}
                  className={`mode-switcher__btn ${
                    mode === "project" ? "mode-switcher__btn--active" : ""
                  }`}
                  onClick={() => handleModeSwitch("project")}
                  disabled={loading}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  <span>Project Link</span>
                </button>
              </div>
              <p className="mode-switcher__caption">
                {mode === "voice"
                  ? "Enter your role & profile, then practice live in voice with an AI interviewer."
                  : mode === "project"
                  ? "Paste a GitHub repo or live link to get 10 project-specific interview questions."
                  : "Get 10 important questions per topic, project Qs, and an honest resume strength score."}
              </p>
            </div>

            <form className="home-form" onSubmit={handleSubmit} noValidate>
              {mode === "project" ? (
                <div className="stepper-steps-wrapper">
                  {/* Step 1: Project Links */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">1</div>
                      <div className="stepper-step__line" />
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="projectLinks" className="stepper-step__label">
                          Project link(s)
                        </label>
                        <span className="stepper-pill stepper-pill--required">Required</span>
                      </div>
                      <textarea
                        id="projectLinks"
                        name="projectLinks"
                        rows={3}
                        placeholder={"https://github.com/username/my-project\nhttps://my-project.vercel.app"}
                        value={formData.projectLinks}
                        onChange={handleChange}
                        disabled={loading}
                        aria-invalid={Boolean(hasSubmitted && errors.projectLinks)}
                        className={`stepper-step__textarea stepper-step__textarea--compact ${
                          hasSubmitted && errors.projectLinks
                            ? "stepper-step__textarea--error"
                            : ""
                        }`}
                      />
                      <p className="stepper-step__helper">
                        Public GitHub repos (reads README, languages &amp; files) or live URLs. Up to 5 links.
                      </p>
                      {hasSubmitted && errors.projectLinks && (
                        <p className="stepper-step__error-text" role="alert">
                          {errors.projectLinks}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Step 2: Notes */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">2</div>
                      <div className="stepper-step__line" />
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="selfDescription" className="stepper-step__label">
                          Project notes / your role
                        </label>
                        <span className="stepper-pill stepper-pill--optional">Optional</span>
                      </div>
                      <textarea
                        id="selfDescription"
                        name="selfDescription"
                        rows={2}
                        placeholder="e.g., Built auth, REST APIs, and payments — preparing for Full Stack interviews..."
                        value={formData.selfDescription}
                        onChange={handleChange}
                        disabled={loading}
                        className="stepper-step__textarea stepper-step__textarea--compact"
                      />
                    </div>
                  </div>

                  {/* Step 3: Resume */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">3</div>
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="resume" className="stepper-step__label">
                          Resume (PDF)
                        </label>
                        <span className="stepper-pill stepper-pill--optional">Optional</span>
                      </div>
                      <FileUpload
                        id="resume"
                        label=""
                        statusText=""
                        hideHeader
                        file={resume}
                        onFileSelect={handleResumeSelect}
                        onFileRemove={handleResumeRemove}
                        error={errors.resume}
                        disabled={loading}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="stepper-steps-wrapper">
                  {/* Step 1: Role / Job Description */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">1</div>
                      <div className="stepper-step__line" />
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="jobDescription" className="stepper-step__label">
                          {mode === "voice" ? "Target role / job description" : "Job description"}
                        </label>
                        <span className="stepper-pill stepper-pill--required">Required</span>
                      </div>
                      <textarea
                        id="jobDescription"
                        name="jobDescription"
                        rows={3}
                        placeholder={
                          mode === "voice"
                            ? "e.g., Full Stack Developer (React, Node.js, MongoDB) — or paste the full JD..."
                            : "Paste the role requirements, responsibilities, and qualifications..."
                        }
                        value={formData.jobDescription}
                        onChange={handleChange}
                        disabled={loading}
                        aria-invalid={Boolean(hasSubmitted && errors.jobDescription)}
                        className={`stepper-step__textarea ${
                          hasSubmitted && errors.jobDescription
                            ? "stepper-step__textarea--error"
                            : ""
                        }`}
                      />
                      {hasSubmitted && errors.jobDescription && (
                        <p className="stepper-step__error-text" role="alert">
                          {errors.jobDescription}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Step 2: About You */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">2</div>
                      <div className="stepper-step__line" />
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="selfDescription" className="stepper-step__label">
                          About you
                        </label>
                        <span className="stepper-pill stepper-pill--required">Required</span>
                      </div>
                      <textarea
                        id="selfDescription"
                        name="selfDescription"
                        rows={3}
                        placeholder="Summarize your core skills, recent projects, and work experience..."
                        value={formData.selfDescription}
                        onChange={handleChange}
                        disabled={loading}
                        aria-invalid={Boolean(hasSubmitted && errors.selfDescription)}
                        className={`stepper-step__textarea ${
                          hasSubmitted && errors.selfDescription
                            ? "stepper-step__textarea--error"
                            : ""
                        }`}
                      />
                      {hasSubmitted && errors.selfDescription && (
                        <p className="stepper-step__error-text" role="alert">
                          {errors.selfDescription}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Step 3: Project Link(s) — moved to 3rd */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">3</div>
                      <div className="stepper-step__line" />
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="projectLinks" className="stepper-step__label">
                          Project link(s)
                        </label>
                        <span className="stepper-pill stepper-pill--optional">Optional</span>
                      </div>
                      <div className="stepper-link-input-wrap">
                        <span className="stepper-link-icon" aria-hidden="true">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                          </svg>
                        </span>
                        <input
                          id="projectLinks"
                          name="projectLinks"
                          type="text"
                          placeholder="https://github.com/user/repo or live demo link"
                          value={formData.projectLinks}
                          onChange={handleChange}
                          disabled={loading}
                          aria-invalid={Boolean(hasSubmitted && errors.projectLinks)}
                          className={`stepper-step__input ${
                            hasSubmitted && errors.projectLinks
                              ? "stepper-step__textarea--error"
                              : ""
                          }`}
                        />
                      </div>
                      <p className="stepper-step__helper">
                        GitHub repo or live URL (comma-separate multiple links for 10 project Qs).
                      </p>
                      {hasSubmitted && errors.projectLinks && (
                        <p className="stepper-step__error-text" role="alert">
                          {errors.projectLinks}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Step 4: Resume (PDF) — moved to 4th */}
                  <div className="stepper-step" id="resume-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">4</div>
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="resume" className="stepper-step__label">
                          Resume (PDF)
                        </label>
                        <span className="stepper-pill stepper-pill--optional">Optional</span>
                      </div>
                      <FileUpload
                        id="resume"
                        label=""
                        statusText=""
                        hideHeader
                        file={resume}
                        onFileSelect={handleResumeSelect}
                        onFileRemove={handleResumeRemove}
                        error={errors.resume}
                        disabled={loading}
                      />
                    </div>
                  </div>
                </div>
              )}

              {errors.general && (
                <Alert variant="danger">{errors.general}</Alert>
              )}

              <Button
                type="submit"
                variant="primary"
                fullWidth
                className="home-submit-btn"
                loading={loading}
                disabled={loading}
              >
                {loading
                  ? mode === "project"
                    ? "Analyzing project link..."
                    : mode === "voice"
                    ? "Starting AI Voice Tutor..."
                    : "Preparing interview & resume audit..."
                  : mode === "project"
                  ? "Generate 10 project questions"
                  : mode === "voice"
                  ? "Start AI Voice Interview"
                  : "Start practice interview"}
              </Button>
            </form>
          </div>
        </section>
      </div>
    </AppLayout>
  );
};

export default Home;
