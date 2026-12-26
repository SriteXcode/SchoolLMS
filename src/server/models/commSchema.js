const mongoose = require("mongoose");

const commSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  message: { type: String, required: true },
  type: {
    type: String,
    enum: ["Contact", "Problem", "Feedback", "BusRequest"],
    default: "Contact",
  },
  status: {
    type: String,
    enum: ["Pending", "Unread", "Resolved", "Solved", "Approved"],
    default: "Pending",
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User", // The sender (Student)
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User", // The target Teacher (or null for Admin)
  },
  isAnonymous: {
    type: Boolean,
    default: false,
  },
  attachment: {
    type: String,
    default: "",
  },
  locationLink: {
    type: String,
    default: "",
  },
  locationCoords: {
    lat: { type: Number },
    lng: { type: Number },
  },
}, { timestamps: true });

module.exports = (mongoose.models.Communication || mongoose.model("Communication", commSchema));
