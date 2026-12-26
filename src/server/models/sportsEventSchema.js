const mongoose = require("mongoose");

const sportsEventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    sport: {
      type: String,
      required: true,
      trim: true,
    },
    sportsType: {
      type: String,
      enum: ["Indoor", "Outdoor", "Other"],
      default: "Outdoor",
    },
    eventType: {
      type: String,
      enum: ["Tournament", "Match", "Trials", "Practice", "Sports Day", "Other"],
      default: "Tournament",
    },
    date: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
    },
    time: {
      type: String,
      trim: true,
      default: "09:00 AM",
    },
    venue: {
      type: String,
      trim: true,
    },
    teams: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["Scheduled", "Ongoing", "Completed", "Cancelled"],
      default: "Scheduled",
    },
    description: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

module.exports = (mongoose.models.SportsEvent || mongoose.model("SportsEvent", sportsEventSchema));
