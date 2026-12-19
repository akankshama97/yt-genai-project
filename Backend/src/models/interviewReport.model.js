const mongoose = require('mongoose');

/**
 * - job description schema: String
 * - resume text
 * - Self description
 * 
 * -matchscore : {
 *           type : Number,
 *            min : Number,
 *           max : Number
 * }
 * 
 * - Technical questions : [{
 *      question : String,
 *      intention : String,
 *      answer : String
 * }]
 * - Behavioral questions : [{
 *      question : String,
 *      intention : String,
 *      answer : String
 * }]
 * - skill gaps : [{
 *      skill : String,
 *      severity : {
 *         type : String,
 *        enum : ['low', 'medium', 'high']}
 * }]
 * - presentation plan : [{
 *          day : Number,
 *          focus : String,
 *          task : [String]
 * }]
 */

const technicalQuestionSchema = new mongoose.Schema({
    question: {
        type: String,
        required: [true, 'Question is required']
    },
    intention: {
        type: String,
        required: [true, 'Intention is required']
    },
    answer: {
        type: String,
        required: [true, 'Answer is required']
    },
    difficulty: {
        type: String,
        default: ''
    },
    topic: {
        type: String,
        default: ''
    }
}, {
    _id: false

});
const behavioralQuestionSchema = new mongoose.Schema({
    question: {
        type: String,
        required: [true, 'Question is required']
    },
    intention: {
        type: String,
        required: [true, 'Intention is required']
    },
    answer: {
        type: String,
        required: [true, 'Answer is required']
    },
    difficulty: {
        type: String,
        default: ''
    }
}, {
    _id: false
});

const topicQuestionGroupSchema = new mongoose.Schema({
    topic: {
        type: String,
        required: true
    },
    questions: [technicalQuestionSchema],
    generatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    _id: false
});

const projectContextSchema = new mongoose.Schema({
    url: { type: String, required: true },
    type: { type: String, enum: ['github', 'website'], default: 'website' },
    name: { type: String, default: '' },
    description: { type: String, default: '' },
    languages: [{ type: String }],
    topics: [{ type: String }],
    techStack: [{ type: String }],
    fileTree: [{ type: String }],
    readmeSnippet: { type: String, default: '' },
    stars: { type: Number, default: 0 },
    fetchedOk: { type: Boolean, default: false },
    note: { type: String, default: '' }
}, { _id: false });

const resumeMetricSchema = new mongoose.Schema({
    impactAndMetrics: { type: Number, min: 0, max: 100, default: 50 },
    technicalDepth: { type: Number, min: 0, max: 100, default: 50 },
    structureAndClarity: { type: Number, min: 0, max: 100, default: 50 },
    atsCompatibility: { type: Number, min: 0, max: 100, default: 50 },
    projectQuality: { type: Number, min: 0, max: 100, default: 50 }
}, { _id: false });

const resumeSectionAuditSchema = new mongoose.Schema({
    section: { type: String, required: true },
    status: { type: String, enum: ['strong', 'weak', 'missing'], required: true },
    feedback: { type: String, default: '' }
}, { _id: false });

const resumeAnalysisSchema = new mongoose.Schema({
    overallScore: { type: Number, min: 0, max: 100, default: 0 },
    strengthLevel: {
        type: String,
        enum: ['Weak', 'Needs Improvement', 'Average', 'Strong', 'Very Strong'],
        default: 'Average'
    },
    verdict: { type: String, default: '' },
    hasResume: { type: Boolean, default: false },
    metrics: { type: resumeMetricSchema, default: () => ({}) },
    sectionAudit: [resumeSectionAuditSchema],
    strongPoints: [{ type: String }],
    weakPoints: [{ type: String }],
    missingElements: [{ type: String }],
    actionableTips: [{ type: String }]
}, { _id: false });

const skillGapSchema = new mongoose.Schema({
    skill: {
        type: String,
        required: [true, 'Skill is required']
    },
    severity: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
    }
}, {
    _id: false
});
const presentationPlanSchema = new mongoose.Schema({
    day: {
        type: Number,
        required: [true, 'Day is required']
    },
    focus: {
        type: String,
        required: [true, 'Focus is required']
    },
    tasks: [{
        type: String,
        required: [true, 'Task is required']
    }]
}, {
    _id: false
});

const analysisSkillSchema = new mongoose.Schema({
    name: { type: String, required: true },
    level: { type: Number, required: true, min: 0, max: 100 },
    status: { type: String, enum: ['strong', 'partial', 'missing'], required: true }
}, { _id: false });

const analysisSchema = new mongoose.Schema({
    matchScore: { type: Number, min: 0, max: 100 },
    summary: { type: String, default: "" },
    skills: [analysisSkillSchema],
    strengths: [{ type: String }],
    gaps: [{ type: String }],
    focusAreas: [{ type: String }]
}, { _id: false });

const interviewReportSchema = new mongoose.Schema({
    reportType: {
        type: String,
        enum: ["interview", "project"],
        default: "interview"
    },

    jobDescription: {
        type: String,
        default: ""
    },

    resume: {
        type: String,
        default: ""
    },

    selfDescription: {
        type: String,
        default: ""
    },

    projectLinks: [{
        type: String
    }],

    projectContexts: [projectContextSchema],

    matchScore: {
        type: Number,
        min: 0,
        max: 100
    },

    analysis: {
        type: analysisSchema,
        default: null
    },

    resumeAnalysis: {
        type: resumeAnalysisSchema,
        default: null
    },

    technicalQuestions: [technicalQuestionSchema],

    behavioralQuestions: [behavioralQuestionSchema],

    projectQuestions: [technicalQuestionSchema],

    detectedTopics: [{
        type: String
    }],

    topicQuestions: [topicQuestionGroupSchema],

    skillGaps: [skillGapSchema],

    preparationPlan: [presentationPlanSchema],

    title: {
        type: String,
        default: ""
    },

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true
    }
}, {
    timestamps: true
});

const InterviewReportModel = mongoose.model('InterviewReport', interviewReportSchema);

module.exports = InterviewReportModel;