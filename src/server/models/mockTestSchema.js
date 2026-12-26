const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
  questionText: { type: String, required: true, trim: true },
  questionImage: { type: String, trim: true, default: "" },
  questionType: {
    type: String,
    enum: ["MCQ", "MultiSelect", "TrueFalse"],
    default: "MCQ",
  },
  options: [{ type: String, required: true, trim: true }],
  correctAnswers: [{ type: Number, required: true }],
  marks: { type: Number, default: 1, min: 0.25 },
  negativeMarks: { type: Number, default: 0, min: 0 },
  topic: { type: String, trim: true, default: "General" },
  difficulty: {
    type: String,
    enum: ["Easy", "Medium", "Hard"],
    default: "Medium",
  },
  solution: { type: String, trim: true, default: "" },
});

const rewardTierSchema = new mongoose.Schema(
  {
    rankFrom: { type: Number, default: 1, min: 1 },
    rankTo: { type: Number, default: 1, min: 1 },
    minPercentage: { type: Number, default: 0, min: 0, max: 100 },
    badge: { type: String, trim: true, default: "Top Performer" },
    rewardTitle: { type: String, trim: true, default: "Merit Reward" },
    prizeDetails: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const mockTestSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["Mock Test", "Quiz", "Practice"],
      default: "Mock Test",
    },
    subject: { type: String, required: true, trim: true },
    eligibleClasses: [{ type: mongoose.Schema.Types.ObjectId, ref: "Class" }],
    scheduledStart: { type: Date, required: true },
    scheduledEnd: { type: Date, default: null },
    durationMinutes: { type: Number, required: true, min: 1, default: 30 },
    status: {
      type: String,
      enum: ["Draft", "Published", "Closed"],
      default: "Published",
    },
    maxAttempts: { type: Number, default: 1, min: 0 }, // 0 = unlimited
    resultPolicy: {
      type: String,
      enum: ["Instant", "AfterWindow"],
      default: "Instant",
    },
    showLeaderboardToStudents: { type: Boolean, default: true },
    shuffleQuestions: { type: Boolean, default: false },
    shuffleOptions: { type: Boolean, default: false },
    passingPercentage: { type: Number, default: 40, min: 0, max: 100 },
    instructions: { type: String, trim: true, default: "" },
    questions: [questionSchema],
    certificateConfig: {
      enabled: { type: Boolean, default: true },
      title: { type: String, trim: true, default: "Certificate of Achievement" },
      minPercentage: { type: Number, default: 50, min: 0, max: 100 },
      authorityName: { type: String, trim: true, default: "" },
      authorityRole: { type: String, trim: true, default: "Controller of Examinations" },
    },
    rewardTiers: [rewardTierSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    creatorRole: { type: String, default: "Teacher" },
  },
  { timestamps: true }
);

module.exports = (mongoose.models.MockTest || mongoose.model("MockTest", mockTestSchema));
