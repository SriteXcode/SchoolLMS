const mongoose = require("mongoose");

const busSchema = new mongoose.Schema(
  {
    busNumber: {
      type: String,
      required: true,
      unique: true,
    },
    route: {
      type: String,
      required: true,
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
    },
    capacity: {
      type: Number,
    },
    stops: [
      {
        stopName: { type: String, required: true },
        fee: { type: Number, required: true },
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
        pickupTime: { type: String, default: "" },
        dropTime: { type: String, default: "" },
      },
    ],
    status: {
      type: String,
      enum: ["Active", "Maintenance", "Inactive"],
      default: "Active",
    },
    liveTrip: {
      isLive: { type: Boolean, default: false },
      tripType: {
        type: String,
        enum: ["Pickup", "Drop"],
        default: "Pickup",
      },
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      speedKmh: { type: Number, default: 0 },
      heading: { type: Number, default: 0 },
      accuracyMeters: { type: Number, default: null },
      currentStopIndex: { type: Number, default: -1 },
      completedStopNames: [{ type: String }],
      startedAt: { type: Date, default: null },
      lastPingAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = (mongoose.models.Bus || mongoose.model("Bus", busSchema));
