const mongoose = require("mongoose");

const customFieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["text", "number", "date", "select", "radio", "checkbox", "textarea"],
      default: "text",
    },
    placeholder: { type: String, default: "" },
    options: [{ type: String, trim: true }],
    required: { type: Boolean, default: false },
  },
  { _id: false }
);

const participationFormSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["Event", "Quiz", "Sports"],
      default: "Event",
    },
    linkedEventId: { type: mongoose.Schema.Types.ObjectId, default: null },
    linkedEventType: {
      type: String,
      enum: ["None", "Event", "SportsEvent"],
      default: "None",
    },
    eventDate: { type: Date },
    eventTime: { type: String, trim: true, default: "" },
    venue: { type: String, trim: true, default: "" },
    lastDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    posterUrl: { type: String, trim: true, default: "" },
    logoUrl: { type: String, trim: true, default: "" },
    audience: {
      type: String,
      enum: ["Students Only", "Open"],
      default: "Students Only",
    },
    participationMode: {
      type: String,
      enum: ["Individual", "Team"],
      default: "Individual",
    },
    minTeamSize: { type: Number, default: 1, min: 1 },
    maxTeamSize: { type: Number, default: 1, min: 1 },
    maxParticipants: { type: Number, default: 0, min: 0 },
    eligibility: {
      eligibleClasses: [{ type: mongoose.Schema.Types.ObjectId, ref: "Class" }],
      gender: {
        type: String,
        enum: ["All", "Male", "Female"],
        default: "All",
      },
      ageGroup: { type: String, trim: true, default: "Open / All" },
      customRequirement: { type: String, trim: true, default: "" },
    },
    customFields: [customFieldSchema],
    paymentRequired: { type: Boolean, default: false },
    feeAmount: { type: Number, default: 0, min: 0 },
    allowRazorpay: { type: Boolean, default: true },
    allowUpiQr: { type: Boolean, default: true },
    instructions: { type: String, trim: true, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

module.exports = (mongoose.models.ParticipationForm || mongoose.model("ParticipationForm", participationFormSchema));
