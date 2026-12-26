const mongoose = require("mongoose");

const schoolSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  address: {
    type: String,
  },
  email: {
    type: String,
  },
  phone: {
    type: String,
  },
  establishedYear: {
    type: Number,
  },
  logo: {
    type: String, // URL to image
  },
  sessionStart: {
    type: Date,
  },
  sessionEnd: {
    type: Date,
  },
  upiId: {
    type: String,
    default: "",
  },
  lateFeeConfig: {
    enabled: { type: Boolean, default: false },
    cutoffMode: { type: String, enum: ["specific_date", "monthly_day"], default: "specific_date" },
    cutoffDate: { type: Date },
    dueDayOfMonth: { type: Number, default: 10, min: 1, max: 28 },
    dailyAmount: { type: Number, default: 0, min: 0 },
    weeklyIncrement: {
      enabled: { type: Boolean, default: false },
      amount: { type: Number, default: 0, min: 0 },
      mode: { type: String, enum: ["per_day_step", "flat_surcharge"], default: "per_day_step" },
    },
    monthlyIncrement: {
      enabled: { type: Boolean, default: false },
      amount: { type: Number, default: 0, min: 0 },
      mode: { type: String, enum: ["per_day_step", "flat_surcharge"], default: "per_day_step" },
    },
    maxCapPerMonth: { type: Number, default: 0, min: 0 },
    applyToPastUnpaidMonths: { type: Boolean, default: false },
    lastSyncedAt: { type: Date },
  },
  studentCustomFields: [{
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: ["text", "number", "date", "select", "textarea"], default: "text" },
    placeholder: { type: String, default: "" },
    options: [{ type: String }],
    required: { type: Boolean, default: false }
  }],
  hiddenStudentFields: [{
    type: String
  }],
  staffCustomFields: [{
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: ["text", "number", "date", "select", "textarea"], default: "text" },
    placeholder: { type: String, default: "" },
    options: [{ type: String }],
    required: { type: Boolean, default: false }
  }],
}, { timestamps: true });

module.exports = (mongoose.models.School || mongoose.model("School", schoolSchema));
