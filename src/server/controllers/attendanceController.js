const mongoose = require("mongoose");
const Attendance = require("../models/attendanceSchema");
const Student = require("../models/studentSchema");
const Class = require("../models/classSchema");
const Teacher = require("../models/teacherSchema");
const Leave = require("../models/leaveSchema");
const { validateSessionDate } = require("../middleware/sessionMiddleware");

exports.markAttendance = async (req, res) => {
  try {
    const { date, attendanceData, sClass } = req.body; 
    
    // Academic Session Validation
    try {
        await validateSessionDate(date);
    } catch (sessionError) {
        return res.status(400).json({ message: sessionError.message });
    }
    
    // Validate Class Teacher Permission
    // We assume the middleware adds 'req.user'
    const teacher = await Teacher.findOne({ user: req.user._id });
    if (teacher) {
        const targetClass = await Class.findById(sClass);
        
        if (!targetClass) {
            return res.status(404).json({ message: "Class not found" });
        }
        
        // Strict Check: Only the assigned Class Teacher can mark attendance
        if (targetClass.classTeacher.toString() !== teacher._id.toString()) {
            return res.status(403).json({ message: "Only the Class Teacher can mark attendance." });
        }
    }

    const updates = attendanceData.map(async (record) => {
      const { student, status } = record;
      return await Attendance.findOneAndUpdate(
        { student, date, sClass },
        { status },
        { upsert: true, new: true }
      );
    });

    await Promise.all(updates);

    res.status(200).json({ message: "Attendance marked successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAttendance = async (req, res) => {
  try {
    const { sClass, date } = req.params;
    const attendance = await Attendance.find({ sClass, date }).populate("student", "name rollNum");
    res.status(200).json(attendance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudentAttendance = async (req, res) => {
  try {
    const { studentId } = req.params;
    const attendance = await Attendance.find({ student: studentId }).sort({ date: -1 });
    res.status(200).json(attendance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getClassAttendanceStats = async (req, res) => {
  try {
    const { sClass } = req.params;
    const stats = await Attendance.aggregate([
      { $match: { sClass: new mongoose.Types.ObjectId(sClass) } },
      {
        $group: {
          _id: "$student",
          total: { $sum: 1 },
          present: {
            $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] }
          }
        }
      }
    ]);
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const normalizeGender = (gender) => {
  if (gender === "Male") return "male";
  if (gender === "Female") return "female";
  return "other";
};

const parseDayRange = (dateQuery) => {
  const isoDate =
    typeof dateQuery === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateQuery)
      ? dateQuery
      : new Date().toISOString().split("T")[0];
  const dayStart = new Date(`${isoDate}T00:00:00.000Z`);
  const dayEnd = new Date(`${isoDate}T23:59:59.999Z`);
  return { isoDate, dayStart, dayEnd };
};

const createEmptyAttendanceBucket = () => ({
  present: 0,
  absent: 0,
  late: 0,
  halfDay: 0,
  onLeave: 0,
  marked: 0,
  unmarked: 0,
  total: 0,
});

const incrementStatusCount = (bucket, status) => {
  if (status === "Present") bucket.present += 1;
  else if (status === "Absent") bucket.absent += 1;
  else if (status === "Late") bucket.late += 1;
  else if (status === "Half Day") bucket.halfDay += 1;
  else if (status === "On Leave") bucket.onLeave += 1;
};

exports.getAdminAttendanceSummary = async (req, res) => {
  try {
    const { isoDate, dayStart, dayEnd } = parseDayRange(req.query.date);

    const [students, teachers, classes, dailyRecords, approvedLeaves] = await Promise.all([
      Student.find({}, "name gender sClass").lean(),
      Teacher.find({}, "name email gender sClass").populate("sClass", "grade section").lean(),
      Class.find({}, "grade section classTeacher").populate("classTeacher", "name").lean(),
      Attendance.find({ date: { $gte: dayStart, $lte: dayEnd } }).lean(),
      Leave.find({
        status: "Approved",
        startDate: { $lte: dayEnd },
        endDate: { $gte: dayStart },
      }).lean(),
    ]);

    const studentStatusMap = new Map();
    const teacherStatusMap = new Map();
    dailyRecords.forEach((rec) => {
      if (rec.student) {
        studentStatusMap.set(rec.student.toString(), rec.status);
      } else if (rec.staff && rec.staffModel === "Teacher") {
        teacherStatusMap.set(rec.staff.toString(), rec.status);
      }
    });

    const leaveTeacherIds = new Set(approvedLeaves.map((l) => l.teacher?.toString()).filter(Boolean));

    // Student totals & gender breakdown
    const studentGenderCounts = { male: 0, female: 0, other: 0 };
    const studentAttOverall = createEmptyAttendanceBucket();
    studentAttOverall.total = students.length;
    const studentAttByGender = {
      male: createEmptyAttendanceBucket(),
      female: createEmptyAttendanceBucket(),
      other: createEmptyAttendanceBucket(),
    };

    const classLookup = new Map();
    classes.forEach((cls) => {
      classLookup.set(cls._id.toString(), {
        _id: cls._id,
        grade: cls.grade,
        section: cls.section,
        classTeacherName: cls.classTeacher?.name || "Unassigned",
        studentCount: 0,
        genderCount: { male: 0, female: 0, other: 0 },
        dailyAttendance: {
          ...createEmptyAttendanceBucket(),
          rate: 0,
          byGender: {
            male: createEmptyAttendanceBucket(),
            female: createEmptyAttendanceBucket(),
            other: createEmptyAttendanceBucket(),
          },
        },
      });
    });

    students.forEach((st) => {
      const gKey = normalizeGender(st.gender);
      studentGenderCounts[gKey] += 1;
      studentAttByGender[gKey].total += 1;

      const status = studentStatusMap.get(st._id.toString());
      if (status) {
        studentAttOverall.marked += 1;
        incrementStatusCount(studentAttOverall, status);
        studentAttByGender[gKey].marked += 1;
        incrementStatusCount(studentAttByGender[gKey], status);
      } else {
        studentAttOverall.unmarked += 1;
        studentAttByGender[gKey].unmarked += 1;
      }

      const classId = st.sClass?.toString();
      const clsEntry = classId ? classLookup.get(classId) : null;
      if (clsEntry) {
        clsEntry.studentCount += 1;
        clsEntry.genderCount[gKey] += 1;
        clsEntry.dailyAttendance.total += 1;
        clsEntry.dailyAttendance.byGender[gKey].total += 1;

        if (status) {
          clsEntry.dailyAttendance.marked += 1;
          incrementStatusCount(clsEntry.dailyAttendance, status);
          clsEntry.dailyAttendance.byGender[gKey].marked += 1;
          incrementStatusCount(clsEntry.dailyAttendance.byGender[gKey], status);
        } else {
          clsEntry.dailyAttendance.unmarked += 1;
          clsEntry.dailyAttendance.byGender[gKey].unmarked += 1;
        }
      }
    });

    const classSummaries = Array.from(classLookup.values())
      .map((cls) => {
        const presentEquiv = cls.dailyAttendance.present + cls.dailyAttendance.late;
        cls.dailyAttendance.rate =
          cls.studentCount > 0 ? Number(((presentEquiv / cls.studentCount) * 100).toFixed(1)) : 0;
        return cls;
      })
      .sort((a, b) => {
        const gDiff = String(a.grade).localeCompare(String(b.grade), undefined, { numeric: true });
        return gDiff !== 0 ? gDiff : String(a.section).localeCompare(String(b.section));
      });

    // Teacher totals, gender breakdown & daily attendance
    const teacherGenderCounts = { male: 0, female: 0, other: 0 };
    const teacherAttOverall = createEmptyAttendanceBucket();
    teacherAttOverall.total = teachers.length;
    const teacherAttByGender = {
      male: createEmptyAttendanceBucket(),
      female: createEmptyAttendanceBucket(),
      other: createEmptyAttendanceBucket(),
    };

    const teacherRecords = teachers.map((t) => {
      const gKey = normalizeGender(t.gender);
      teacherGenderCounts[gKey] += 1;
      teacherAttByGender[gKey].total += 1;

      const explicitStatus = teacherStatusMap.get(t._id.toString());
      const isLeave = !explicitStatus && leaveTeacherIds.has(t._id.toString());
      const effectiveStatus = explicitStatus || (isLeave ? "On Leave" : "Unmarked");

      if (explicitStatus) {
        teacherAttOverall.marked += 1;
        incrementStatusCount(teacherAttOverall, explicitStatus);
        teacherAttByGender[gKey].marked += 1;
        incrementStatusCount(teacherAttByGender[gKey], explicitStatus);
      } else if (isLeave) {
        teacherAttOverall.onLeave += 1;
        teacherAttByGender[gKey].onLeave += 1;
      } else {
        teacherAttOverall.unmarked += 1;
        teacherAttByGender[gKey].unmarked += 1;
      }

      return {
        _id: t._id,
        name: t.name,
        email: t.email,
        gender: t.gender || "Other",
        classAssigned: t.sClass ? `${t.sClass.grade}-${t.sClass.section}` : "Subject Faculty",
        status: effectiveStatus,
      };
    });

    const studentRate =
      students.length > 0
        ? Number((((studentAttOverall.present + studentAttOverall.late) / students.length) * 100).toFixed(1))
        : 0;
    const teacherRate =
      teachers.length > 0
        ? Number((((teacherAttOverall.present + teacherAttOverall.late) / teachers.length) * 100).toFixed(1))
        : 0;

    res.status(200).json({
      date: isoDate,
      students: {
        total: students.length,
        genderCount: studentGenderCounts,
        dailyAttendance: {
          ...studentAttOverall,
          rate: studentRate,
          byGender: studentAttByGender,
        },
      },
      teachers: {
        total: teachers.length,
        genderCount: teacherGenderCounts,
        dailyAttendance: {
          ...teacherAttOverall,
          rate: teacherRate,
          byGender: teacherAttByGender,
        },
        records: teacherRecords,
      },
      classes: classSummaries,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.markTeacherAttendance = async (req, res) => {
  try {
    const { date, attendanceData } = req.body;
    const { dayStart } = parseDayRange(date);

    const updates = (attendanceData || []).map(async ({ teacherId, status }) => {
      return await Attendance.findOneAndUpdate(
        { staff: teacherId, staffModel: "Teacher", date: dayStart },
        { staff: teacherId, staffModel: "Teacher", date: dayStart, status },
        { upsert: true, new: true }
      );
    });

    await Promise.all(updates);
    res.status(200).json({ message: "Teacher attendance saved successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
