import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import ProgressBar from "../../../components/ui/ProgressBar";
import Alert from "../../../components/ui/Alert";
import { sendVoiceInterviewTurn } from "../services/interview.api";
import "../../../styles/voice-tutor.css";

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|like|basically|actually|literally|you know|matlab)\b/gi;

function countFillerWords(text) {
  if (!text) return 0;
  const matches = String(text).match(FILLER_REGEX);
  return matches ? matches.length : 0;
}

function formatSeconds(sec) {
  const total = Math.max(0, Math.floor(sec || 0));
  const m = String(Math.floor(total / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function getScoreVariant(score) {
  if (score >= 8) return "success";
  if (score >= 6) return "warning";
  return "danger";
}

function pickPreferredVoice(voices = []) {
  if (!voices.length) return null;
  const enIN = voices.find((v) => /^en-IN/i.test(v.lang));
  if (enIN) return enIN.name;
  const natural = voices.find(
    (v) => /^en/i.test(v.lang) && /natural|google|samantha|aria|jenny|zira/i.test(v.name)
  );
  if (natural) return natural.name;
  const anyEn = voices.find((v) => /^en/i.test(v.lang));
  return anyEn ? anyEn.name : voices[0].name;
}

const VoiceInterviewTutor = ({ report }) => {
  const speechRecognitionCtor =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition || null
      : null;
  const sttSupported = Boolean(speechRecognitionCtor);
  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  // Session settings
  const [focus, setFocus] = useState(
    report?.reportType === "project" ? "project" : "mixed"
  );
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [autoListen, setAutoListen] = useState(sttSupported);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [voices, setVoices] = useState([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState("");

  // Session state
  const [sessionState, setSessionState] = useState("setup"); // setup | active | complete
  const [tutorPhase, setTutorPhase] = useState("idle"); // idle | speaking | listening | thinking
  const [questionNumber, setQuestionNumber] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [isFollowUp, setIsFollowUp] = useState(false);
  const [transcriptList, setTranscriptList] = useState([]); // { role, text, evaluation?, isFollowUp?, durationSeconds?, fillerWords? }
  const [draftAnswer, setDraftAnswer] = useState("");
  const [interimText, setInterimText] = useState("");
  const [answerSeconds, setAnswerSeconds] = useState(0);
  const [finalSummary, setFinalSummary] = useState(null);
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const finalizedTranscriptRef = useRef("");
  const isMountedRef = useRef(true);

  const hasProject = Boolean(report?.projectContexts?.length || report?.projectQuestions?.length);

  // Load browser TTS voices
  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length) {
        setVoices(list);
        setSelectedVoiceName((prev) => prev || pickPreferredVoice(list) || "");
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
    };
  }, [ttsSupported]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = setInterval(() => {
      setAnswerSeconds((prev) => prev + 1);
    }, 1000);
  }, [stopTimer]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop race
      }
      recognitionRef.current = null;
    }
    setInterimText("");
    stopTimer();
  }, [stopTimer]);

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, [ttsSupported]);

  const startListening = useCallback(() => {
    if (!speechRecognitionCtor) {
      setError("Voice recognition is not supported in this browser (try Chrome or Edge). You can type your answer below.");
      return;
    }

    setError("");
    stopSpeaking();
    stopListening();

    try {
      const recognition = new speechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = selectedVoiceName && voices.find((v) => v.name === selectedVoiceName)?.lang
        ? voices.find((v) => v.name === selectedVoiceName).lang
        : "en-IN";

      finalizedTranscriptRef.current = draftAnswer ? `${draftAnswer.trim()} ` : "";

      recognition.onstart = () => {
        if (!isMountedRef.current) return;
        setTutorPhase("listening");
        startTimer();
      };

      recognition.onresult = (event) => {
        if (!isMountedRef.current) return;
        let interim = "";
        let newlyFinal = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            newlyFinal += `${piece} `;
          } else {
            interim += piece;
          }
        }
        if (newlyFinal) {
          finalizedTranscriptRef.current += newlyFinal;
          setDraftAnswer(finalizedTranscriptRef.current.trim());
        }
        setInterimText(interim.trim());
      };

      recognition.onerror = (event) => {
        if (!isMountedRef.current) return;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setError("Microphone permission denied. Allow mic access in your browser settings or type your answer.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setError(`Voice input notice: ${event.error}. You can retry mic or type below.`);
        }
      };

      recognition.onend = () => {
        if (!isMountedRef.current) return;
        setInterimText("");
        stopTimer();
        recognitionRef.current = null;
        setTutorPhase((prev) => (prev === "listening" ? "idle" : prev));
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setError("Could not start microphone. Please check mic permissions or type your answer.");
      setTutorPhase("idle");
    }
  }, [
    speechRecognitionCtor,
    stopSpeaking,
    stopListening,
    selectedVoiceName,
    voices,
    draftAnswer,
    startTimer,
    stopTimer,
  ]);

  const speakText = useCallback(
    (text, { onDone } = {}) => {
      if (!ttsSupported || !text) {
        if (onDone) onDone();
        return;
      }

      stopSpeaking();
      stopListening();

      try {
        const utterance = new SpeechSynthesisUtterance(text);
        const chosen = voices.find((v) => v.name === selectedVoiceName);
        if (chosen) {
          utterance.voice = chosen;
          utterance.lang = chosen.lang;
        } else {
          utterance.lang = "en-IN";
        }
        utterance.rate = speechRate;
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          if (!isMountedRef.current) return;
          setTutorPhase("speaking");
        };
        utterance.onend = () => {
          if (!isMountedRef.current) return;
          setTutorPhase("idle");
          if (onDone) onDone();
        };
        utterance.onerror = () => {
          if (!isMountedRef.current) return;
          setTutorPhase("idle");
          if (onDone) onDone();
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        setTutorPhase("idle");
        if (onDone) onDone();
      }
    },
    [ttsSupported, voices, selectedVoiceName, speechRate, stopSpeaking, stopListening]
  );

  // Full cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopListening();
      stopSpeaking();
      stopTimer();
    };
  }, [stopListening, stopSpeaking, stopTimer]);

  const combinedLiveText = `${draftAnswer}${interimText ? ` ${interimText}` : ""}`.trim();
  const liveFillerCount = useMemo(
    () => countFillerWords(combinedLiveText),
    [combinedLiveText]
  );

  const historyForBackend = useMemo(() => {
    const items = [];
    let lastQ = "";
    for (const msg of transcriptList) {
      if (msg.role === "tutor" && msg.question) {
        lastQ = msg.question;
      } else if (msg.role === "user" && lastQ) {
        items.push({
          question: lastQ,
          answer: msg.text,
          score: msg.evaluation?.score,
          fillerWords: msg.fillerWords || 0,
        });
      }
    }
    return items;
  }, [transcriptList]);

  const handleStartSession = async () => {
    setError("");
    stopSpeaking();
    stopListening();
    setFinalSummary(null);
    setTranscriptList([]);
    setDraftAnswer("");
    setInterimText("");
    setAnswerSeconds(0);
    setQuestionNumber(0);
    setCurrentQuestion("");
    setIsFollowUp(false);
    setSessionState("active");
    setTutorPhase("thinking");

    try {
      const data = await sendVoiceInterviewTurn({
        interviewId: report?._id,
        role: report?.title || "Software Developer",
        resume: report?.resume || "",
        selfDescription: report?.selfDescription || "",
        jobDescription: report?.jobDescription || "",
        focus,
        totalQuestions,
        questionNumber: 1,
        history: [],
      });

      const turn = data?.turn;
      if (!turn) throw new Error("AI Tutor could not start the session.");

      const qText = turn.nextQuestion || turn.tutorReply;
      setCurrentQuestion(qText);
      setQuestionNumber(1);
      setIsFollowUp(Boolean(turn.isFollowUp));
      setTranscriptList([
        {
          role: "tutor",
          text: turn.tutorReply,
          question: qText,
          isFollowUp: false,
        },
      ]);
      setTutorPhase("idle");

      if (autoSpeak) {
        speakText(turn.tutorReply, {
          onDone: () => {
            if (autoListen && sttSupported && isMountedRef.current) {
              startListening();
            }
          },
        });
      } else if (autoListen && sttSupported) {
        startListening();
      }
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || "Failed to start voice interview.");
      setSessionState("setup");
      setTutorPhase("idle");
    }
  };

  const handleSubmitAnswer = async ({ forceEnd = false } = {}) => {
    const answerText = combinedLiveText.trim();
    if (!forceEnd && !answerText) {
      setError("Please speak or type your answer before submitting.");
      return;
    }

    stopListening();
    stopSpeaking();
    setError("");
    setTutorPhase("thinking");

    const usedSeconds = answerSeconds;
    const fillerCount = countFillerWords(answerText);

    try {
      const data = await sendVoiceInterviewTurn({
        interviewId: report?._id,
        role: report?.title || "Software Developer",
        resume: report?.resume || "",
        selfDescription: report?.selfDescription || "",
        jobDescription: report?.jobDescription || "",
        focus,
        totalQuestions,
        questionNumber,
        history: historyForBackend,
        currentQuestion,
        userAnswer: answerText || "Skipped / ending interview early.",
        fillerWords: fillerCount,
        durationSeconds: usedSeconds,
        forceEnd,
      });

      const turn = data?.turn;
      if (!turn) throw new Error("No response from AI Tutor.");

      const newItems = [];
      if (answerText) {
        newItems.push({
          role: "user",
          text: answerText,
          evaluation: turn.evaluation || null,
          durationSeconds: usedSeconds,
          fillerWords: fillerCount,
        });
      }

      newItems.push({
        role: "tutor",
        text: turn.tutorReply,
        question: turn.nextQuestion || "",
        isFollowUp: Boolean(turn.isFollowUp),
      });

      setTranscriptList((prev) => [...prev, ...newItems]);
      setDraftAnswer("");
      setInterimText("");
      setAnswerSeconds(0);
      finalizedTranscriptRef.current = "";

      if (turn.isSessionComplete) {
        setFinalSummary(turn.finalSummary || null);
        setCurrentQuestion("");
        setSessionState("complete");
        setTutorPhase("idle");
        if (autoSpeak) {
          speakText(turn.tutorReply);
        }
      } else {
        setCurrentQuestion(turn.nextQuestion || "");
        setQuestionNumber((prev) => prev + 1);
        setIsFollowUp(Boolean(turn.isFollowUp));
        setTutorPhase("idle");
        if (autoSpeak) {
          speakText(turn.tutorReply, {
            onDone: () => {
              if (autoListen && sttSupported && isMountedRef.current) {
                startListening();
              }
            },
          });
        }
      }
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || "Failed to evaluate your answer. Please retry.");
      setTutorPhase("idle");
    }
  };

  const handleRestart = () => {
    stopSpeaking();
    stopListening();
    setSessionState("setup");
    setTutorPhase("idle");
    setTranscriptList([]);
    setCurrentQuestion("");
    setDraftAnswer("");
    setInterimText("");
    setAnswerSeconds(0);
    setFinalSummary(null);
    setError("");
  };

  const sessionStats = useMemo(() => {
    const userTurns = transcriptList.filter((m) => m.role === "user");
    const totalFillers = userTurns.reduce((s, m) => s + (m.fillerWords || 0), 0);
    const avgDuration = userTurns.length
      ? Math.round(
          userTurns.reduce((s, m) => s + (m.durationSeconds || 0), 0) / userTurns.length
        )
      : 0;
    return { answered: userTurns.length, totalFillers, avgDuration };
  }, [transcriptList]);

  const statusLabel = {
    idle: "Ready for your answer",
    speaking: "AI Tutor is speaking...",
    listening: "Listening to your voice...",
    thinking: "AI Tutor is thinking...",
  }[tutorPhase];

  return (
    <section className="voice-tutor-wrap" aria-label="AI Voice Interview Tutor">
      {/* ── SETUP SCREEN ── */}
      {sessionState === "setup" && (
        <Card className="voice-setup-card">
          <div className="voice-setup-card__header">
            <div>
              <span className="analysis-card__kicker">Live Voice Practice</span>
              <h2 className="analysis-card__title">
                AI Voice Interview Tutor — {report?.title || "Software Developer"}
              </h2>
              <p className="analysis-card__summary">
                Your AI tutor reads your role, resume, background{hasProject ? ", and linked project" : ""}, asks questions out loud in voice, listens to your spoken answers, asks smart follow-ups, and gives real feedback with score and speaking tips.
              </p>
            </div>
            <Badge variant="primary">Voice Enabled</Badge>
          </div>

          {!sttSupported && (
            <Alert variant="warning">
              Your browser does not support built-in voice recognition (best experience: Google Chrome or Microsoft Edge). You can still hear the AI tutor speak and type your replies!
            </Alert>
          )}

          <div className="voice-settings-grid">
            <div className="voice-setting-group">
              <label className="voice-setting-label">Interview Focus</label>
              <div className="voice-pill-group">
                {[
                  { id: "mixed", label: "Mixed" },
                  { id: "technical", label: "Technical" },
                  { id: "behavioral", label: "Behavioral" },
                  ...(hasProject ? [{ id: "project", label: "Project Deep-Dive" }] : []),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`topic-chip ${focus === opt.id ? "topic-chip--active" : ""}`}
                    onClick={() => setFocus(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="voice-setting-group">
              <label className="voice-setting-label">Number of Questions</label>
              <div className="voice-pill-group">
                {[5, 8, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`topic-chip ${totalQuestions === num ? "topic-chip--active" : ""}`}
                    onClick={() => setTotalQuestions(num)}
                  >
                    {num} Questions
                  </button>
                ))}
              </div>
            </div>

            {ttsSupported && voices.length > 0 && (
              <div className="voice-setting-group">
                <label htmlFor="tutorVoiceSelect" className="voice-setting-label">
                  AI Tutor Voice
                </label>
                <select
                  id="tutorVoiceSelect"
                  className="voice-select"
                  value={selectedVoiceName}
                  onChange={(e) => setSelectedVoiceName(e.target.value)}
                >
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="voice-setting-group">
              <label htmlFor="tutorSpeedSelect" className="voice-setting-label">
                Speaking Speed
              </label>
              <select
                id="tutorSpeedSelect"
                className="voice-select"
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
              >
                <option value={0.85}>0.85x (Relaxed)</option>
                <option value={0.95}>0.95x (Clear)</option>
                <option value={1.0}>1.0x (Normal)</option>
                <option value={1.1}>1.1x (Brisk)</option>
              </select>
            </div>
          </div>

          <div className="voice-toggles-row">
            <label className="voice-toggle">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                disabled={!ttsSupported}
              />
              <span>AI Tutor speaks questions aloud</span>
            </label>
            <label className="voice-toggle">
              <input
                type="checkbox"
                checked={autoListen}
                onChange={(e) => setAutoListen(e.target.checked)}
                disabled={!sttSupported}
              />
              <span>Auto-turn on microphone after question</span>
            </label>
          </div>

          {error && <Alert variant="danger">{error}</Alert>}

          <div className="voice-start-actions">
            <Button variant="primary" size="lg" onClick={handleStartSession}>
              Start Live Voice Interview
            </Button>
          </div>
        </Card>
      )}

      {/* ── ACTIVE LIVE INTERVIEW STAGE ── */}
      {sessionState === "active" && (
        <>
          <Card className="voice-stage-card">
            <div className="voice-stage-top">
              <div className="voice-stage-badges">
                <Badge variant="primary">
                  Question {questionNumber} of {totalQuestions}
                </Badge>
                {isFollowUp && <Badge variant="warning">Follow-up Cross-Question</Badge>}
                <Badge variant="neutral">{focus.toUpperCase()}</Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleSubmitAnswer({ forceEnd: true })}
                disabled={tutorPhase === "thinking"}
              >
                End & Get Summary
              </Button>
            </div>

            <ProgressBar
              value={(questionNumber / totalQuestions) * 100}
              variant="primary"
              ariaLabel={`Progress: question ${questionNumber} of ${totalQuestions}`}
            />

            {/* Animated AI Tutor Avatar */}
            <div className="voice-avatar-stage">
              <div className={`voice-avatar voice-avatar--${tutorPhase}`}>
                <span className="voice-avatar__ring" aria-hidden="true" />
                <span className="voice-avatar__ring voice-avatar__ring--outer" aria-hidden="true" />
                <div className="voice-avatar__core" aria-hidden="true">
                  {tutorPhase === "listening" ? (
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" y1="19" x2="12" y2="23" />
                      <line x1="8" y1="23" x2="16" y2="23" />
                    </svg>
                  ) : (
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                      <path d="M3 12h2M19 12h2M6.34 17.66l1.41-1.41M16.24 7.76l1.41-1.41" />
                    </svg>
                  )}
                </div>
              </div>
              <span className="voice-avatar-status">{statusLabel}</span>
            </div>

            {/* Active Question Display */}
            <div className="voice-current-question">
              <div className="voice-current-question__header">
                <span className="voice-setting-label">AI Tutor asks:</span>
                {ttsSupported && (
                  <div className="voice-inline-controls">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => speakText(currentQuestion)}
                      disabled={tutorPhase === "thinking" || !currentQuestion}
                    >
                      Repeat Question
                    </Button>
                    {tutorPhase === "speaking" && (
                      <Button variant="ghost" size="sm" onClick={stopSpeaking}>
                        Stop Voice
                      </Button>
                    )}
                  </div>
                )}
              </div>
              <p className="voice-current-question__text">
                {currentQuestion || "Preparing your next question..."}
              </p>
            </div>

            {/* Answer Box + Live Metrics */}
            <div className="voice-answer-panel">
              <div className="voice-answer-panel__meta">
                <span className="voice-setting-label">Your Spoken Answer (live transcript)</span>
                <div className="voice-live-stats">
                  <Badge variant="neutral">Timer: {formatSeconds(answerSeconds)}</Badge>
                  <Badge variant={liveFillerCount >= 3 ? "warning" : "neutral"}>
                    Filler words: {liveFillerCount}
                  </Badge>
                </div>
              </div>

              <textarea
                rows={4}
                className="voice-answer-textarea"
                placeholder={
                  sttSupported
                    ? "Click 'Start Speaking' and answer out loud — or type your response here..."
                    : "Type your answer here..."
                }
                value={combinedLiveText}
                onChange={(e) => {
                  finalizedTranscriptRef.current = `${e.target.value} `;
                  setDraftAnswer(e.target.value);
                  setInterimText("");
                }}
                disabled={tutorPhase === "thinking"}
              />

              {error && <Alert variant="danger">{error}</Alert>}

              <div className="voice-controls-bar">
                <div className="voice-controls-left">
                  {sttSupported && (
                    tutorPhase === "listening" ? (
                      <Button variant="secondary" onClick={stopListening}>
                        Stop Microphone
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={startListening}
                        disabled={tutorPhase === "thinking"}
                      >
                        Start Speaking
                      </Button>
                    )
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      finalizedTranscriptRef.current = "";
                      setDraftAnswer("");
                      setInterimText("");
                      setAnswerSeconds(0);
                    }}
                    disabled={tutorPhase === "thinking" || !combinedLiveText}
                  >
                    Clear
                  </Button>
                </div>

                <Button
                  variant="primary"
                  loading={tutorPhase === "thinking"}
                  disabled={tutorPhase === "thinking" || !combinedLiveText}
                  onClick={() => handleSubmitAnswer({ forceEnd: false })}
                >
                  {tutorPhase === "thinking"
                    ? "AI Tutor thinking..."
                    : questionNumber >= totalQuestions
                    ? "Submit & Finish Interview"
                    : "Submit Answer"}
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}

      {/* ── FINAL SUMMARY CARD ── */}
      {sessionState === "complete" && finalSummary && (
        <Card className="voice-summary-card">
          <div className="analysis-card__header">
            <div className="analysis-card__title-wrap">
              <span className="analysis-card__kicker">Voice Interview Complete</span>
              <h2 className="analysis-card__title">
                Overall Performance Summary
              </h2>
              <p className="analysis-card__summary">{finalSummary.summary}</p>
            </div>
            <Badge variant={getScoreVariant(finalSummary.overallScore)}>
              {finalSummary.readinessLevel}
            </Badge>
          </div>

          <div className="voice-summary-stats">
            <div className="results-stat-card">
              <span className="results-stat-num">
                {finalSummary.overallScore} / 10
              </span>
              <span className="results-stat-label">Overall Score</span>
              <ProgressBar
                value={finalSummary.overallScore * 10}
                variant={getScoreVariant(finalSummary.overallScore)}
              />
            </div>
            <div className="results-stat-card">
              <span className="results-stat-num">{sessionStats.answered}</span>
              <span className="results-stat-label">Questions Answered</span>
            </div>
            <div className="results-stat-card">
              <span className="results-stat-num">
                {formatSeconds(sessionStats.avgDuration)}
              </span>
              <span className="results-stat-label">Avg Answer Time</span>
            </div>
            <div className="results-stat-card">
              <span className="results-stat-num">{sessionStats.totalFillers}</span>
              <span className="results-stat-label">Total Filler Words</span>
            </div>
          </div>

          <div className="resume-feedback-grid">
            <div className="analysis-column">
              <span className="analysis-column__title">
                <Badge variant="success">Strengths</Badge>
              </span>
              <ul className="analysis-list">
                {(finalSummary.strengths || []).map((item, i) => (
                  <li key={i} className="analysis-list__item">
                    <span className="analysis-list__bullet" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="analysis-column">
              <span className="analysis-column__title">
                <Badge variant="warning">Next Improvements</Badge>
              </span>
              <ul className="analysis-list">
                {(finalSummary.improvements || []).map((item, i) => (
                  <li key={i} className="analysis-list__item">
                    <span className="analysis-list__bullet" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <Alert variant="info">
            <strong>Tutor Recommendation:</strong> {finalSummary.recommendation}
          </Alert>

          <div className="voice-start-actions">
            <Button variant="primary" onClick={handleRestart}>
              Start Another Voice Interview
            </Button>
          </div>
        </Card>
      )}

      {/* ── LIVE CONVERSATION TRANSCRIPT ── */}
      {transcriptList.length > 0 && (
        <Card className="voice-transcript-card">
          <span className="analysis-section-heading">Conversation Transcript</span>
          <div className="voice-transcript-list">
            {transcriptList.map((entry, idx) => (
              <div
                key={idx}
                className={`voice-bubble voice-bubble--${entry.role}`}
              >
                <div className="voice-bubble__top">
                  <span className="voice-bubble__sender">
                    {entry.role === "tutor" ? "AI Tutor" : "You"}
                  </span>
                  <div className="voice-bubble__meta">
                    {entry.role === "tutor" && ttsSupported && (
                      <button
                        type="button"
                        className="voice-replay-btn"
                        onClick={() => speakText(entry.text)}
                      >
                        Play
                      </button>
                    )}
                    {entry.evaluation?.score && (
                      <Badge variant={getScoreVariant(entry.evaluation.score)}>
                        {entry.evaluation.score}/10
                      </Badge>
                    )}
                    {entry.role === "user" && entry.durationSeconds > 0 && (
                      <Badge variant="neutral">
                        {formatSeconds(entry.durationSeconds)}
                      </Badge>
                    )}
                  </div>
                </div>
                <p className="voice-bubble__text">{entry.text}</p>

                {entry.evaluation && (
                  <div className="voice-bubble__feedback">
                    <p>
                      <strong className="feedback-item__title--good">Good:</strong>{" "}
                      {entry.evaluation.whatWasGood}
                    </p>
                    <p>
                      <strong className="feedback-item__title--improve">Improve:</strong>{" "}
                      {entry.evaluation.whatToImprove}
                    </p>
                    {entry.evaluation.speakingTip && (
                      <p>
                        <strong>Speaking tip:</strong> {entry.evaluation.speakingTip}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </section>
  );
};

export default VoiceInterviewTutor;
