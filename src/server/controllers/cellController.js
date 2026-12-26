const Teacher = require("../models/teacherSchema");
const User = require("../models/userSchema");
const Discipline = require("../models/disciplineSchema");
const SportsRecord = require("../models/sportsRecordSchema");
const SportsEvent = require("../models/sportsEventSchema");

// Assign Teacher to a Cell (Admin Only)
exports.assignTeacherToCell = async (req, res) => {
  try {
    const { teacherId, cell } = req.body; // cell: "AdmissionCell", "ExamCell", etc.

    const teacher = await Teacher.findById(teacherId);
    if (!teacher) return res.status(404).json({ message: "Teacher not found" });

    // Update Teacher Profile
    teacher.schoolCell = cell;
    await teacher.save();

    // Update Linked User Account for Authorization
    await User.findByIdAndUpdate(teacher.user, { schoolCell: cell });

    res.status(200).json({ message: `Teacher assigned to ${cell} successfully`, teacher });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// --- Discipline Cell ---
exports.reportIncident = async (req, res) => {
    try {
        const { involvedStudents } = req.body;
        let primaryStudent = req.body.student;

        // If involvedStudents is provided but primary student is not, pick the first one
        if (involvedStudents && involvedStudents.length > 0 && !primaryStudent) {
            primaryStudent = involvedStudents[0].student;
        }

        const incident = await Discipline.create({
            ...req.body,
            student: primaryStudent,
            reportedBy: req.user._id
        });
        res.status(201).json(incident);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getAllIncidents = async (req, res) => {
    try {
        const incidents = await Discipline.find()
            .populate("student reportedBy lastUpdatedBy")
            .populate({
                path: 'involvedStudents.student',
                model: 'Student'
            });
        res.status(200).json(incidents);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateIncident = async (req, res) => {
    try {
        const { id } = req.params;
        const incident = await Discipline.findByIdAndUpdate(
            id,
            { ...req.body, lastUpdatedBy: req.user._id },
            { new: true }
        ).populate("student reportedBy lastUpdatedBy")
         .populate({
            path: 'involvedStudents.student',
            model: 'Student'
         });
        if (!incident) return res.status(404).json({ message: "Incident not found" });
        res.status(200).json(incident);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteIncident = async (req, res) => {
    try {
        const { id } = req.params;
        const incident = await Discipline.findByIdAndDelete(id);
        if (!incident) return res.status(404).json({ message: "Incident not found" });
        res.status(200).json({ message: "Incident deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// --- Sports Cell ---
exports.addSportsRecord = async (req, res) => {
    try {
        const record = await SportsRecord.create(req.body);
        res.status(201).json(record);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getSportsRecords = async (req, res) => {
    try {
        const records = await SportsRecord.find().populate("student");
        res.status(200).json(records);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateSportsRecord = async (req, res) => {
    try {
        const { id } = req.params;
        const record = await SportsRecord.findByIdAndUpdate(id, req.body, { new: true }).populate("student");
        if (!record) return res.status(404).json({ message: "Sports record not found" });
        res.status(200).json(record);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteSportsRecord = async (req, res) => {
    try {
        const { id } = req.params;
        const record = await SportsRecord.findByIdAndDelete(id);
        if (!record) return res.status(404).json({ message: "Sports record not found" });
        res.status(200).json({ message: "Sports record deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// --- Sports Events Calendar ---
const buildSportsEventPayload = (body) => {
    const {
        title,
        sport,
        sportsType,
        eventType,
        date,
        endDate,
        time,
        venue,
        teams,
        status,
        description,
    } = body;

    if (!title?.trim() || !sport?.trim() || !date) {
        return { error: "Event title, sport, and date are required" };
    }

    const start = new Date(date);
    if (Number.isNaN(start.getTime())) {
        return { error: "Invalid event date" };
    }

    let parsedEnd = null;
    if (endDate) {
        parsedEnd = new Date(endDate);
        if (Number.isNaN(parsedEnd.getTime())) {
            return { error: "Invalid end date" };
        }
        if (parsedEnd < start) {
            return { error: "End date cannot be earlier than start date" };
        }
    }

    return {
        payload: {
            title: title.trim(),
            sport: sport.trim(),
            sportsType: sportsType || "Outdoor",
            eventType: eventType || "Tournament",
            date: start,
            endDate: parsedEnd,
            time: time?.trim() || "09:00 AM",
            venue: venue?.trim() || "",
            teams: teams?.trim() || "",
            status: status || "Scheduled",
            description: description?.trim() || "",
        },
    };
};

exports.addSportsEvent = async (req, res) => {
    try {
        const { error, payload } = buildSportsEventPayload(req.body);
        if (error) return res.status(400).json({ message: error });

        const event = await SportsEvent.create({
            ...payload,
            createdBy: req.user?._id,
        });
        res.status(201).json(event);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getSportsEvents = async (req, res) => {
    try {
        const events = await SportsEvent.find().sort({ date: 1, createdAt: -1 });
        res.status(200).json(events);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateSportsEvent = async (req, res) => {
    try {
        const { id } = req.params;
        const { error, payload } = buildSportsEventPayload(req.body);
        if (error) return res.status(400).json({ message: error });

        const event = await SportsEvent.findByIdAndUpdate(id, payload, {
            new: true,
            runValidators: true,
        });
        if (!event) return res.status(404).json({ message: "Sports event not found" });
        res.status(200).json(event);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteSportsEvent = async (req, res) => {
    try {
        const { id } = req.params;
        const event = await SportsEvent.findByIdAndDelete(id);
        if (!event) return res.status(404).json({ message: "Sports event not found" });
        res.status(200).json({ message: "Sports event deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
