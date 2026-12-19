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

const Home = () => {
  const navigate = useNavigate();
  const { loading, generateReport, generateFromProject } = useInterview();

  // "full" = Full Interview Prep (JD + About + Resume + Optional Project Link)
  // "voice" = Live AI Voice Tutor (Role + About + Resume -> straight into voice interview!)
  // "project" = Quick Project Link Prep (GitHub / Live URL -> 10 Project Qs + Topics)
  const [mode, setMode] = useState("full");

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

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setHasSubmitted(false);
    setErrors({
      jobDescription: "",
      selfDescription: "",
      projectLinks: "",
      resume: "",
      general: "",
    });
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
        newErrors.jobDescription = "Please enter your target role or job description (e.g., MERN Stack Developer).";
        isValid = false;
      } else if (trimmedJob.length < 3) {
        newErrors.jobDescription = "Please enter at least 3 characters for your target role.";
        isValid = false;
      }

      const trimmedSelf = formData.selfDescription.trim();
      if (!trimmedSelf) {
        newErrors.selfDescription = "Please tell the AI tutor a bit about yourself.";
        isValid = false;
      } else if (trimmedSelf.length < 10) {
        newErrors.selfDescription = "Please write at least 10 characters about yourself.";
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
        {/* LEFT COLUMN: Spacious Hero & Minimal Sample Question */}
        <section className="home-intro" aria-labelledby="intro-heading">
          <div className="home-intro__header">
            <span className="home-intro__badge">
              AI INTERVIEW PREPARATION
            </span>

            <h1 id="intro-heading" className="home-intro__title">
              Prepare for your next interview
            </h1>

            <p className="home-intro__subtext">
              Upload your resume, paste a job description, or drop a GitHub / live
              project link. Get 10 important questions per topic, project deep-dive
              questions, and an honest resume strength score.
            </p>
          </div>

          {/* Sample Question Card */}
          <div className="sample-card">
            <div className="sample-card__header">
              <span className="sample-card__icon" aria-hidden="true">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#6495ED"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2a6 6 0 0 0-6 6c0 2.22 1.2 4.15 3 5.19V17a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-3.81c1.8-1.04 3-2.97 3-5.19a6 6 0 0 0-6-6z" />
                  <line x1="9" y1="21" x2="15" y2="21" />
                </svg>
              </span>
              <span className="sample-card__kicker">SAMPLE QUESTION</span>
            </div>

            <p className="sample-card__quote">
              {mode === "voice"
                ? `"Hi! I'm your AI Interview Tutor. Based on your resume and role, let's start: tell me about one project you built and the hardest bug you solved."`
                : mode === "project"
                ? `"Walk me through the end-to-end architecture of your project. If it got 100x more users tomorrow, what would break first?"`
                : `"Tell me about a time when the project requirements changed midway through. How did you handle scope and timelines?"`}
            </p>

            <div className="sample-card__hint">
              <span className="sample-card__hint-title">What a strong answer includes:</span>
              <p className="sample-card__hint-text">
                {mode === "voice"
                  ? "Speak naturally for 45–90 seconds. The AI tutor listens live, counts filler words, asks follow-up questions, and scores every answer."
                  : mode === "project"
                  ? "Data flow from UI to database, real bottlenecks (queries, caching, rate limits), and specific scaling trade-offs based on your stack."
                  : "How you communicated early with stakeholders, evaluated trade-offs between delivery and scope, and maintained engineering quality."}
              </p>
            </div>
          </div>

          {/* Highlight Pills */}
          <div className="home-highlights">
            <div className="home-highlight-item">
              <span className="home-highlight-item__num">Voice</span>
              <span className="home-highlight-item__label">
                Live AI tutor voice mock interview
              </span>
            </div>
            <div className="home-highlight-item">
              <span className="home-highlight-item__num">10 Qs</span>
              <span className="home-highlight-item__label">
                Project links & every core topic
              </span>
            </div>
            <div className="home-highlight-item">
              <span className="home-highlight-item__num">Score</span>
              <span className="home-highlight-item__label">
                Honest resume strength & weak-point audit
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Minimalist Vertical Stepper Form Card */}
        <section aria-label="Interview configuration form">
          <div className="home-stepper-card">
            {/* Mode Switcher */}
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
                Full Prep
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
                AI Voice Tutor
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
                Project Link
              </button>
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
                        <span className="stepper-step__status">Required</span>
                      </div>
                      <textarea
                        id="projectLinks"
                        name="projectLinks"
                        rows={4}
                        placeholder={"Paste GitHub repo or live deployed link(s), one per line:\nhttps://github.com/username/my-project\nhttps://my-project.vercel.app"}
                        value={formData.projectLinks}
                        onChange={handleChange}
                        disabled={loading}
                        aria-invalid={Boolean(hasSubmitted && errors.projectLinks)}
                        className={`stepper-step__textarea ${
                          hasSubmitted && errors.projectLinks
                            ? "stepper-step__textarea--error"
                            : ""
                        }`}
                      />
                      <p className="stepper-step__helper">
                        Supports public GitHub repositories (reads README, languages & files) and live websites. Up to 5 links.
                      </p>
                      {hasSubmitted && errors.projectLinks && (
                        <p className="stepper-step__error-text" role="alert">
                          {errors.projectLinks}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Step 2: Optional Context */}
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
                        <span className="stepper-step__status stepper-step__status--optional">
                          Optional
                        </span>
                      </div>
                      <textarea
                        id="selfDescription"
                        name="selfDescription"
                        rows={3}
                        placeholder="e.g., Built the backend auth & payment API, preparing for Full Stack Developer interviews..."
                        value={formData.selfDescription}
                        onChange={handleChange}
                        disabled={loading}
                        className="stepper-step__textarea stepper-step__textarea--compact"
                      />
                    </div>
                  </div>

                  {/* Step 3: Optional Resume */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">3</div>
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="resume" className="stepper-step__label">
                          Resume (for strength analysis)
                        </label>
                        <span className="stepper-step__status stepper-step__status--optional">
                          Optional
                        </span>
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
                  {/* Step 1: Job Description */}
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
                        <span className="stepper-step__status">Required</span>
                      </div>
                      <textarea
                        id="jobDescription"
                        name="jobDescription"
                        rows={mode === "voice" ? 3 : 4}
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
                        <span className="stepper-step__status">Required</span>
                      </div>
                      <textarea
                        id="selfDescription"
                        name="selfDescription"
                        rows={4}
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

                  {/* Step 3: Resume */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">3</div>
                      <div className="stepper-step__line" />
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="resume" className="stepper-step__label">
                          Resume (PDF for strength audit)
                        </label>
                        <span className="stepper-step__status stepper-step__status--optional">
                          Optional
                        </span>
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

                  {/* Step 4: Project Link(s) */}
                  <div className="stepper-step">
                    <div className="stepper-step__timeline">
                      <div className="stepper-step__badge">4</div>
                    </div>
                    <div className="stepper-step__content">
                      <div className="stepper-step__header">
                        <label htmlFor="projectLinks" className="stepper-step__label">
                          Project link(s)
                        </label>
                        <span className="stepper-step__status stepper-step__status--optional">
                          Optional
                        </span>
                      </div>
                      <textarea
                        id="projectLinks"
                        name="projectLinks"
                        rows={2}
                        placeholder="Paste GitHub repo or live demo URL(s) to get 10 project-specific questions..."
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
                        GitHub repos or live URLs (separate multiple links with a comma or new line).
                      </p>
                      {hasSubmitted && errors.projectLinks && (
                        <p className="stepper-step__error-text" role="alert">
                          {errors.projectLinks}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* General Submission Error */}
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
