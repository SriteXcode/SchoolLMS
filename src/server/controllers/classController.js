const Class = require("../models/classSchema");
const Teacher = require("../models/teacherSchema");
const Student = require("../models/studentSchema");
const User = require("../models/userSchema");
const Timetable = require("../models/timetableSchema");
const Fee = require("../models/feeSchema");

exports.getUnassignedStudents = async (req, res) => {
  try {
    const students = await Student.find({ sClass: null }).populate("user", "-password");
    res.status(200).json(students);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.reassignStudentToClass = async (req, res) => {
  try {
    const { studentId, classId } = req.body;
    
    const sClass = await Class.findById(classId);
    if (!sClass) return res.status(404).json({ message: "Target class not found" });

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: "Student not found" });

    // Generate New Roll Number based on target class (Safe Generation)
    let nextNum = await Student.countDocuments({ sClass: classId }) + 1;
    let newRollNum, newEmail, userExists;

    do {
        newRollNum = `${sClass.grade}${sClass.section}${String(nextNum).padStart(3, '0')}`;
        newEmail = `${newRollNum}@school.com`.toLowerCase();
        userExists = await User.findOne({ email: newEmail });
        if (userExists) nextNum++;
    } while (userExists);

    // Update Student Profile
    student.sClass = classId;
    student.rollNum = newRollNum;
    await student.save();

    // Update Linked User Email
    await User.findByIdAndUpdate(student.user, { email: newEmail });

    res.status(200).json({ 
        message: "Student reassigned successfully", 
        student,
        newCredentials: { username: newEmail }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createClass = async (req, res) => {
  try {
    const { grade, section, teacherId } = req.body;
    const existingClass = await Class.findOne({ grade, section });
    if (existingClass) {
      return res.status(400).json({ message: "Class already exists" });
    }

    if (teacherId) {
        const teacherAssigned = await Class.findOne({ classTeacher: teacherId });
        if (teacherAssigned) {
            return res.status(400).json({ 
                message: "This teacher is already assigned to another class as a class teacher." 
            });
        }
    }

    const sClass = await Class.create({ 
        grade, 
        section, 
        classTeacher: teacherId || null 
    });

    // If a teacher was assigned, update the Teacher record
    if (teacherId) {
        await Teacher.findByIdAndUpdate(teacherId, { sClass: sClass._id });
    }

    res.status(201).json({ message: "Class created successfully", sClass });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.assignTeacher = async (req, res) => {
  try {
    const { classId, teacherId } = req.body;
    
    // Case 1: Unassigning the teacher
    if (teacherId === "None" || !teacherId) {
        const sClass = await Class.findById(classId);
        if (sClass.classTeacher) {
            await Teacher.findByIdAndUpdate(sClass.classTeacher, { sClass: null });
        }
        await Class.findByIdAndUpdate(classId, { classTeacher: null });
        return res.status(200).json({ message: "Teacher unassigned successfully" });
    }

    // Case 2: Assigning/Changing the teacher
    
    // Check if the teacher is already a class teacher for another class
    const existingAssignment = await Class.findOne({ classTeacher: teacherId });
    if (existingAssignment && existingAssignment._id.toString() !== classId) {
        return res.status(400).json({ 
            message: "This teacher is already assigned to another class as a class teacher." 
        });
    }

    // Get the current class to see if there's already a teacher assigned
    const targetClass = await Class.findById(classId);
    
    // If there was a previous teacher, clear their sClass reference
    if (targetClass.classTeacher && targetClass.classTeacher.toString() !== teacherId) {
        await Teacher.findByIdAndUpdate(targetClass.classTeacher, { sClass: null });
    }
    
    // Assign teacher to the class
    const sClass = await Class.findByIdAndUpdate(classId, { classTeacher: teacherId }, { new: true });
    
    // Update the Teacher's record
    await Teacher.findByIdAndUpdate(teacherId, { sClass: classId });

    res.status(200).json({ message: "Teacher assigned successfully", sClass });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getClasses = async (req, res) => {
  try {
    let query = {};
    
    // If user is a Teacher, only return classes where they are either Class Teacher or Subject Teacher
    if (req.user && req.user.role === "Teacher") {
        const teacher = await Teacher.findOne({ user: req.user._id });
        if (teacher) {
            query = {
                $or: [
                    { classTeacher: teacher._id },
                    { "subjects.teacher": teacher._id }
                ]
            };
        } else {
            return res.status(200).json([]);
        }
    }

    const classes = await Class.find(query)
      .populate("classTeacher", "name email")
      .populate("subjects.teacher", "name email");
    res.status(200).json(classes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getClassDetails = async (req, res) => {
  try {
    const sClass = await Class.findById(req.params.id)
      .populate("classTeacher", "name email phone user")
      .populate("subjects.teacher", "name email phone user");
      
    if (!sClass) {
      return res.status(404).json({ message: "Class not found" });
    }
    res.status(200).json(sClass);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateSubjects = async (req, res) => {
  try {
    const { classId, subjects } = req.body;
    
    // Validate that subjects is an array
    if (!Array.isArray(subjects)) {
      return res.status(400).json({ message: "Subjects must be an array" });
    }

    const sClass = await Class.findByIdAndUpdate(
      classId, 
      { subjects }, 
      { new: true }
    ).populate("subjects.teacher", "name email phone user");

    if (!sClass) {
      return res.status(404).json({ message: "Class not found" });
    }

    res.status(200).json({ message: "Subjects updated successfully", subjects: sClass.subjects });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteClass = async (req, res) => {
  try {
    const { id } = req.params;
    const sClass = await Class.findById(id);
    if (!sClass) return res.status(404).json({ message: "Class not found" });

    // 1. Unassign Class Teacher
    if (sClass.classTeacher) {
        await Teacher.findByIdAndUpdate(sClass.classTeacher, { sClass: null });
    }

    // 2. Unassign Students
    await Student.updateMany({ sClass: id }, { sClass: null });

    // 3. Delete related Timetables
    await Timetable.deleteMany({ sClass: id });

    // 4. Delete the class itself
    await Class.findByIdAndDelete(id);

    res.status(200).json({ message: "Class and related records cleaned up successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// --- Class Fixed Fee Structure CRUD ---
exports.getClassFeeStructures = async (req, res) => {
  try {
    const classes = await Class.find().select("grade section feeStructure").sort({ grade: 1, section: 1 });
    res.status(200).json(classes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.upsertClassFeeStructure = async (req, res) => {
  try {
    const { classId } = req.params;
    const {
      baseMonthlyFee = 5000,
      admissionFee = 0,
      extraCharges = [],
      syncExistingStudents = false,
    } = req.body;

    const monthlyVal = Number(baseMonthlyFee);
    const admissionVal = Number(admissionFee);
    if (Number.isNaN(monthlyVal) || monthlyVal < 0 || Number.isNaN(admissionVal) || admissionVal < 0) {
      return res.status(400).json({ message: "Fees must be valid non-negative numbers." });
    }

    const sanitizedExtras = Array.isArray(extraCharges)
      ? extraCharges
          .filter((c) => c && c.name && String(c.name).trim() && Number(c.amount) >= 0)
          .map((c) => ({
            name: String(c.name).trim(),
            amount: Number(c.amount),
            frequency: c.frequency === "monthly" ? "monthly" : "annual",
            month: c.month || "April",
            description: c.description ? String(c.description).trim() : "",
          }))
      : [];

    const sClass = await Class.findByIdAndUpdate(
      classId,
      {
        $set: {
          feeStructure: {
            isConfigured: true,
            baseMonthlyFee: monthlyVal,
            admissionFee: admissionVal,
            extraCharges: sanitizedExtras,
          },
        },
      },
      { new: true, runValidators: true }
    );

    if (!sClass) {
      return res.status(404).json({ message: "Class not found" });
    }

    let syncedCount = 0;
    if (syncExistingStudents) {
      const students = await Student.find({ sClass: classId }).select("_id");
      const studentIds = students.map((s) => s._id);
      const feeRecords = await Fee.find({ student: { $in: studentIds } });

      for (const fee of feeRecords) {
        fee.baseMonthlyFee = monthlyVal;
        fee.monthlyFees.forEach((m) => {
          const tuition = m.charges.find(
            (ch) => ch.name === "Monthly Tuition Fee" && ch.status !== "Paid" && !ch.isManuallyPaid
          );
          if (tuition) {
            tuition.amount = monthlyVal;
          }

          if (m.month === "April") {
            const admIdx = m.charges.findIndex(
              (ch) => (ch.isAdmissionFee || ch.name === "Admission Fee") && ch.status !== "Paid" && !ch.isManuallyPaid
            );
            if (admIdx !== -1) {
              if (admissionVal > 0) {
                m.charges[admIdx].amount = admissionVal;
              } else {
                m.charges.splice(admIdx, 1);
              }
            } else if (admissionVal > 0 && m.status !== "Paid") {
              m.charges.push({ name: "Admission Fee", amount: admissionVal, isAdmissionFee: true });
            }
          }

          // Remove previously synced unpaid fixed class charges before re-applying
          m.charges = m.charges.filter(
            (ch) => !(ch.description?.startsWith("[ClassFixed]") && ch.status !== "Paid" && !ch.isManuallyPaid)
          );

          sanitizedExtras.forEach((extra) => {
            if (extra.amount <= 0) return;
            const appliesHere = extra.frequency === "monthly" || extra.month === m.month;
            if (appliesHere && m.status !== "Paid") {
              m.charges.push({
                name: extra.name,
                amount: extra.amount,
                description: `[ClassFixed] ${extra.description || `Class ${sClass.grade}-${sClass.section} fixed fee`}`.trim(),
              });
            }
          });
        });

        await fee.save();
        syncedCount += 1;
      }
    }

    res.status(200).json({
      message: syncExistingStudents
        ? `Fee structure saved for Grade ${sClass.grade}-${sClass.section} and synced to ${syncedCount} student ledger(s)`
        : `Fee structure saved for Grade ${sClass.grade}-${sClass.section}`,
      sClass,
      syncedCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteClassFeeStructure = async (req, res) => {
  try {
    const { classId } = req.params;
    const sClass = await Class.findByIdAndUpdate(
      classId,
      {
        $set: {
          feeStructure: {
            isConfigured: false,
            baseMonthlyFee: 5000,
            admissionFee: 0,
            extraCharges: [],
          },
        },
      },
      { new: true }
    );

    if (!sClass) {
      return res.status(404).json({ message: "Class not found" });
    }

    res.status(200).json({
      message: `Fixed fee structure removed for Grade ${sClass.grade}-${sClass.section}`,
      sClass,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
