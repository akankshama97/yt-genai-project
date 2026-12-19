const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware")
const interviewController = require("../controllers/interview.controller")
const upload = require("../middlewares/file.middleware")

const interviewRouter = express.Router()



/**
 * @route POST /api/interview/
 * @description generate new interview report on the basis of user self description, resume pdf, project links and job description.
 * @access private
 */
interviewRouter.post("/", authMiddleware.authUser, upload.single("resume"), interviewController.generateInterViewReportController)

/**
 * @route POST /api/interview/project
 * @description generate project-specific interview questions from pasted project link(s) (and optional resume/notes).
 * @access private
 */
interviewRouter.post("/project", authMiddleware.authUser, upload.single("resume"), interviewController.generateProjectReportController)

/**
 * @route POST /api/interview/:interviewId/project-links
 * @description attach or update project link(s) on an existing report and generate 10 project-specific interview questions.
 * @access private
 */
interviewRouter.post("/:interviewId/project-links", authMiddleware.authUser, interviewController.addProjectLinksToReportController)

/**
 * @route POST /api/interview/:interviewId/topic-questions
 * @description get or generate 10 important interview questions for any topic.
 * @access private
 */
interviewRouter.post("/:interviewId/topic-questions", authMiddleware.authUser, interviewController.getTopicQuestionsController)

/**
 * @route GET /api/interview/report/:interviewId
 * @description get interview report by interviewId.
 * @access private
 */
interviewRouter.get("/report/:interviewId", authMiddleware.authUser, interviewController.getInterviewReportByIdController)


/**
 * @route GET /api/interview/
 * @description get all interview reports of logged in user.
 * @access private
 */
interviewRouter.get("/", authMiddleware.authUser, interviewController.getAllInterviewReportsController)


/**
 * @route GET /api/interview/resume/pdf
 * @description generate resume pdf on the basis of user self description, resume content and job description.
 * @access private
 */
interviewRouter.post("/resume/pdf/:interviewReportId", authMiddleware.authUser, interviewController.generateResumePdfController)

/**
 * @route POST /api/interview/feedback
 * @description evaluate candidate's answer to an interview question.
 * @access private
 */
interviewRouter.post("/feedback", authMiddleware.authUser, interviewController.evaluateAnswerController)

/**
 * @route POST /api/interview/voice-turn
 * @description conduct one live conversational turn of the AI Voice Interview Tutor.
 * @access private
 */
interviewRouter.post("/voice-turn", authMiddleware.authUser, interviewController.voiceInterviewTurnController)

module.exports = interviewRouter