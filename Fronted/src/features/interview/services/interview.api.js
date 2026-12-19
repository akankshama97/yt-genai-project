import api from "../../../services/apiClient";

export const generateInterviewReport = async ({
  jobDescription,
  selfDescription,
  resumeFile,
  projectLinks,
}) => {
  const formData = new FormData();

  formData.append("jobDescription", jobDescription);
  formData.append("selfDescription", selfDescription);

  if (projectLinks && projectLinks.trim()) {
    formData.append("projectLinks", projectLinks.trim());
  }

  if (resumeFile) {
    formData.append("resume", resumeFile);
  }

  const response = await api.post("/api/interview/", formData);
  return response.data;
};

export const generateProjectReport = async ({
  projectLinks,
  selfDescription = "",
  jobDescription = "",
  resumeFile,
}) => {
  const formData = new FormData();

  formData.append("projectLinks", projectLinks.trim());
  if (selfDescription.trim()) {
    formData.append("selfDescription", selfDescription.trim());
  }
  if (jobDescription.trim()) {
    formData.append("jobDescription", jobDescription.trim());
  }
  if (resumeFile) {
    formData.append("resume", resumeFile);
  }

  const response = await api.post("/api/interview/project", formData);
  return response.data;
};

export const addProjectLinksToReport = async ({
  interviewId,
  projectLinks,
}) => {
  const response = await api.post(
    `/api/interview/${interviewId}/project-links`,
    { projectLinks }
  );
  return response.data;
};

export const fetchTopicQuestions = async ({
  interviewId,
  topic,
  forceRefresh = false,
}) => {
  const response = await api.post(
    `/api/interview/${interviewId}/topic-questions`,
    { topic, forceRefresh }
  );
  return response.data;
};

export const getInterviewReportById = async (interviewId) => {
  const response = await api.get(`/api/interview/report/${interviewId}`);
  return response.data;
};

export const getAllInterviewReports = async () => {
  const response = await api.get("/api/interview/");
  return response.data;
};

export const generateResumePdf = async ({ interviewReportId }) => {
  const response = await api.post(
    `/api/interview/resume/pdf/${interviewReportId}`,
    null,
    {
      responseType: "blob",
      headers: {
        Accept: "application/pdf, application/json, */*",
      },
    }
  );
  return response.data;
};

export const evaluateQuestionAnswer = async ({
  question,
  answer,
  intention,
  modelAnswer,
  role,
}) => {
  const response = await api.post("/api/interview/feedback", {
    question,
    answer,
    intention,
    modelAnswer,
    role,
  });
  return response.data;
};

export const sendVoiceInterviewTurn = async (payload) => {
  const response = await api.post("/api/interview/voice-turn", payload);
  return response.data;
};
