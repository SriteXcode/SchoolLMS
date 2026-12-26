const mongoose = require("mongoose");

const attemptAnswerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    selectedOptions: [{ type: Number }],
    isCorrect: { type: Boolean, default: false },
    marksAwarded: { type: Number, default: 0 },
  },
  { _id: false }
);

const topicStatSchema = new mongoose.Schema(
  {
    topic: { type: String, trim: true },
    total: { type: Number, default: 0 },
    correct: { type: Number, default: 0 },
    accuracyPct: { type: Number, default: 0 },
  },
  { _id: false }
);

const mockTestAttemptSchema = new mongoose.Schema(
  {
    mockTest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MockTest",
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    sClass: { type: mongoose.Schema.Types.ObjectId, ref: "Class" },
    attemptNumber: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ["InProgress", "Submitted", "AutoSubmitted"],
      default: "InProgress",
    },
    startedAt: { type: Date, required: true, default: Date.now },
    submittedAt: { type: Date },
    timeTakenSeconds: { type: Number, default: 0 },
    questionOrder: [{ type: mongoose.Schema.Types.ObjectId }],
    answers: [attemptAnswerSchema],
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    correctCount: { type: Number, default: 0 },
    wrongCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    topicBreakdown: [topicStatSchema],
    certificate: {
      issued: { type: Boolean, default: false },
      serialNo: { type: String, default: "" },
      issuedAt: { type: Date },
      title: { type: String, default: "" },
    },
    reward: {
      eligible: { type: Boolean, default: false },
      tierLabel: { type: String, default: "" },
      rewardTitle: { type: String, default: "" },
      status: {
        type: String,
        enum: ["None", "Pending", "Approved", "Distributed"],
        default: "None",
      },
      distributedAt: { type: Date },
      notes: { type: String, default: "" },
      publishedToWall: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

module.exports = (mongoose.models.MockTestAttempt || mongoose.model("MockTestAttempt", mockTestAttemptSchema));
