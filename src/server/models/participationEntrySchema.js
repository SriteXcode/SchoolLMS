const mongoose = require("mongoose");

const teamMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    rollOrClass: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const participationEntrySchema = new mongoose.Schema(
  {
    form: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ParticipationForm",
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      default: null,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    participantName: { type: String, required: true, trim: true },
    participantEmail: { type: String, trim: true, default: "" },
    participantPhone: { type: String, trim: true, default: "" },
    rollNum: { type: String, trim: true, default: "" },
    className: { type: String, trim: true, default: "" },
    institutionName: { type: String, trim: true, default: "" },
    teamName: { type: String, trim: true, default: "" },
    teamMembers: [teamMemberSchema],
    customResponses: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    payment: {
      required: { type: Boolean, default: false },
      amount: { type: Number, default: 0, min: 0 },
      status: {
        type: String,
        enum: ["Not Required", "Pending", "Paid", "Rejected"],
        default: "Not Required",
      },
      method: {
        type: String,
        enum: ["Free", "Razorpay", "UPI_QR", "Cash"],
        default: "Free",
      },
      razorpayOrderId: { type: String, default: "" },
      razorpayPaymentId: { type: String, default: "" },
      upiTransactionRef: { type: String, default: "" },
      paidAt: { type: Date },
    },
    approvalStatus: {
      type: String,
      enum: ["Submitted", "Approved", "Rejected"],
      default: "Submitted",
    },
    remarks: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

participationEntrySchema.index(
  { form: 1, student: 1 },
  { unique: true, partialFilterExpression: { student: { $type: "objectId" } } }
);

module.exports = (mongoose.models.ParticipationEntry || mongoose.model("ParticipationEntry", participationEntrySchema));
