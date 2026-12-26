const mongoose = require("mongoose");

const classSchema = new mongoose.Schema({
  grade: {
    type: String,
    required: true,
  },
  section: {
    type: String,
    required: true,
  },
  classTeacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Teacher",
  },
  subjects: [{
    subName: { type: String, required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher" }
  }],
  feeStructure: {
    isConfigured: { type: Boolean, default: false },
    baseMonthlyFee: { type: Number, default: 5000, min: 0 },
    admissionFee: { type: Number, default: 0, min: 0 },
    extraCharges: [{
      name: { type: String, required: true },
      amount: { type: Number, required: true, min: 0 },
      frequency: { type: String, enum: ["monthly", "annual"], default: "annual" },
      month: { type: String, default: "April" },
      description: { type: String, default: "" },
    }],
  }
}, { timestamps: true });

module.exports = (mongoose.models.Class || mongoose.model("Class", classSchema));
