const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      default: null,
      index: true,
    },
    endpoint: {
      type: String,
      required: true,
      unique: true,
    },
    keys: {
      p256dh: { type: String, default: "" },
      auth: { type: String, default: "" },
    },
    alertDistanceMeters: {
      type: Number,
      default: 1000,
      min: 200,
      max: 5000,
    },
    lastNotifiedTripStartedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = (mongoose.models.PushSubscription || mongoose.model("PushSubscription", pushSubscriptionSchema));
