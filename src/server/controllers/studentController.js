const User = require("../models/userSchema");
const Student = require("../models/studentSchema");
const Class = require("../models/classSchema");
const Fee = require("../models/feeSchema");
const School = require("../models/schoolSchema");
const Bus = require("../models/busSchema");

exports.registerStudent = async (req, res) => {
  try {
    const { name, classId, gender, guardianName, phone, transportMode, bus, busStop, isNewStopRequest, 
            bikeNumber, drivingLicense, roomNumber, hostelName, 
            baseMonthlyFee = 5000, admissionFee = 0, customData } = req.body;
    const ContactMessage = require("../models/contactMessageSchema");

    if (!classId || !name || !phone) {
        return res.status(400).json({ message: "Name, Class, and Phone are required." });
    }

    const sClass = await Class.findById(classId);
    if (!sClass) {
      return res.status(404).json({ message: "Class not found" });
    }

    // 1. Auto-generate Roll Number (Safe Generation)
    // Format: [Grade][Section][00X] (e.g., 10A005)
    let nextNum = await Student.countDocuments({ sClass: classId }) + 1;
    let rollNum, email, userExists;

    do {
      rollNum = `${sClass.grade}${sClass.section}${String(nextNum).padStart(3, '0')}`;
      email = `${rollNum}@school.com`.toLowerCase();
      userExists = await User.findOne({ email });
      if (userExists) nextNum++;
    } while (userExists);

    // 3. Password is Phone Number
    const password = phone;

    // Create User
    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: "Student",
      status: "Approved"
    });

    const normalizedCustomData = Array.isArray(customData)
      ? customData
          .filter((item) => item && item.key && item.label)
          .map((item) => ({
            key: String(item.key).trim(),
            label: String(item.label).trim(),
            value: item.value ?? "",
          }))
      : [];

    // Create Student Profile
    const student = await Student.create({
      user: user._id,
      name,
      rollNum,
      sClass: classId,
      gender: gender || "Male",
      guardianName: guardianName || "",
      transportMode: transportMode || "By Foot",
      bus: transportMode === "Bus" ? bus : null,
      busStop: transportMode === "Bus" ? busStop : "",
      bikeNumber: transportMode === "Bike" ? bikeNumber : "",
      drivingLicense: transportMode === "Bike" ? drivingLicense : "",
      roomNumber: transportMode === "Hostel" ? roomNumber : "",
      hostelName: transportMode === "Hostel" ? hostelName : "",
      customData: normalizedCustomData,
    });

    // If a new stop is requested, create a request for management
    if (transportMode === "Bus" && isNewStopRequest) {
        await ContactMessage.create({
            name: "SYSTEM ADMISSION",
            email: "noreply@school.com",
            subject: "NEW BUS STOP REQUEST",
            message: `Student ${name} (${rollNum}) has requested a new bus stop: "${busStop}" on their route. Please approve and update the Fleet Manager.`
        });
    }

    let busDoc = null;
    let transportFeeAmount = 0;
    if (transportMode === "Bus" && bus) {
      busDoc = await Bus.findById(bus);
      if (busDoc && busStop) {
        const matchedStop = (busDoc.stops || []).find((s) => s.stopName === busStop);
        transportFeeAmount = matchedStop ? Number(matchedStop.fee || 0) : 0;
      }
    }

    const classHasFixedFee = Boolean(sClass.feeStructure?.isConfigured);
    const effectiveMonthlyFee =
      req.body.baseMonthlyFee !== undefined && req.body.baseMonthlyFee !== ""
        ? Number(req.body.baseMonthlyFee)
        : classHasFixedFee
        ? Number(sClass.feeStructure.baseMonthlyFee ?? 5000)
        : Number(baseMonthlyFee);

    const effectiveAdmissionFee =
      req.body.admissionFee !== undefined && req.body.admissionFee !== ""
        ? Number(req.body.admissionFee)
        : classHasFixedFee
        ? Number(sClass.feeStructure.admissionFee ?? 0)
        : Number(admissionFee);

    const classExtraCharges = classHasFixedFee && Array.isArray(sClass.feeStructure.extraCharges)
      ? sClass.feeStructure.extraCharges
      : [];

    // Initial Fee Record with full monthly breakdown (Academic Year starts in April)
    const months = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];
    const monthlyFees = months.map((m, idx) => {
        const charges = [{ name: "Monthly Tuition Fee", amount: effectiveMonthlyFee }];
        if (m === "April" && effectiveAdmissionFee > 0) {
            charges.push({ name: "Admission Fee", amount: effectiveAdmissionFee, isAdmissionFee: true });
        }
        classExtraCharges.forEach((extra) => {
            if (Number(extra.amount) > 0 && (extra.frequency === "monthly" || extra.month === m)) {
                charges.push({
                    name: extra.name,
                    amount: Number(extra.amount),
                    description: `[ClassFixed] ${extra.description || `Class ${sClass.grade}-${sClass.section} fixed fee`}`.trim(),
                });
            }
        });
        if (transportFeeAmount > 0 && busDoc) {
            charges.push({
                name: "Transport Fee",
                amount: transportFeeAmount,
                description: `Bus: ${busDoc.busNumber} (${busDoc.route}), Stop: ${busStop}`,
            });
        }
        return {
            month: m,
            charges,
            paidAmount: 0,
            status: "Pending",
            dueDate: new Date(new Date().getFullYear(), (idx + 3) % 12, 10) // Approx 10th of each month
        };
    });

    const feeRecord = await Fee.create({
        student: student._id,
        baseMonthlyFee: effectiveMonthlyFee,
        allPaymentsTotal: 0,
        monthlyFees
    });

    res.status(201).json({ 
        message: isNewStopRequest ? "Student registered. Bus stop request sent to Management." : "Student registered successfully", 
        student,
        fee: feeRecord,
        credentials: { username: email, password: password } 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudents = async (req, res) => {
  try {
    const students = await Student.find()
      .populate("user", "-password")
      .populate("sClass")
      .populate({ path: "bus", populate: { path: "driver" } });
    res.status(200).json(students);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudentsByClass = async (req, res) => {
  try {
    const { id } = req.params;
    const students = await Student.find({ sClass: id })
      .populate("user", "-password")
      .populate("bus")
      .populate("reviews.reviewer", "name role");
    
    // Fetch fee records to check for defaulters
    const studentIds = students.map(s => s._id);
    const fees = await Fee.find({ student: { $in: studentIds } }, 'student isDefaulter');

    // Create a map for quick lookup
    const feeMap = {};
    fees.forEach(f => feeMap[f.student.toString()] = f.isDefaulter);

    // Attach fee status to each student
    const studentsWithFeeStatus = students.map(s => {
        const studentObj = s.toObject();
        studentObj.isDefaulter = feeMap[s._id.toString()] || false;
        return studentObj;
    });

    res.status(200).json(studentsWithFeeStatus);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.addStudentReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;
    
    const staffRoles = ["Admin", "Teacher", "AdmissionCell", "ExamCell", "DisciplineCell", "SportsCell", "ManagementCell"];
    if (!staffRoles.includes(req.user.role)) {
         return res.status(403).json({ message: "Only teachers or staff can add reviews" });
    }

    const student = await Student.findByIdAndUpdate(
      id,
      { 
        $push: { 
          reviews: {
            reviewer: req.user._id,
            rating,
            comment,
            date: new Date()
          } 
        } 
      },
      { new: true }
    ).populate("reviews.reviewer", "name role");

    res.status(200).json({ message: "Review added successfully", student });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudentProfile = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.user._id })
        .populate("sClass")
        .populate({ path: "bus", populate: { path: "driver" } })
        .populate("reviews.reviewer", "name role");
    if (!student) {
      return res.status(404).json({ message: "Student profile not found" });
    }
    res.status(200).json(student);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateStudent = async (req, res) => {
  try {
    const { id } = req.params; // Student ID (from Student collection)
    const {
      name,
      rollNum,
      gender,
      dob,
      guardianName,
      guardianPhone,
      email,
      phone,
      classId,
      category,
      address,
      achievements,
      bloodGroup,
      profileImage,
      remark,
      transportMode,
      bus,
      busStop,
      busJoiningDate,
      bikeNumber,
      drivingLicense,
      hostelName,
      roomNumber,
      customData,
    } = req.body;

    const student = await Student.findById(id);
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    // Permission Check: Admin, Teacher, AdmissionCell, or the student themselves
    const authorizedRoles = ["Admin", "Teacher", "AdmissionCell"];
    const isStaffEditor = authorizedRoles.includes(req.user.role);
    if (!isStaffEditor && req.user._id.toString() !== student.user.toString()) {
      return res.status(403).json({ message: "You are not authorized to update this profile" });
    }

    // Update Student Profile Fields
    if (name !== undefined && String(name).trim()) student.name = String(name).trim();
    if (gender !== undefined) student.gender = gender;
    if (dob !== undefined) student.dob = dob ? new Date(dob) : null;
    if (guardianName !== undefined) student.guardianName = guardianName;
    if (guardianPhone !== undefined) student.guardianPhone = guardianPhone;
    if (address !== undefined) student.address = address;
    if (achievements !== undefined) student.achievements = achievements;
    if (bloodGroup !== undefined) student.bloodGroup = bloodGroup;
    if (profileImage) student.profileImage = profileImage;
    if (remark !== undefined) student.remark = remark;

    if (isStaffEditor) {
      if (rollNum !== undefined && String(rollNum).trim()) student.rollNum = String(rollNum).trim();
      if (classId !== undefined) student.sClass = classId || null;
      if (category !== undefined) student.category = category;
      if (Array.isArray(customData)) {
        student.customData = customData
          .filter((item) => item && item.key && item.label)
          .map((item) => ({
            key: String(item.key).trim(),
            label: String(item.label).trim(),
            value: item.value ?? "",
          }));
      }
    }

    // Update Transport & Bus Fields
    const transportUpdated =
      transportMode !== undefined || bus !== undefined || busStop !== undefined;

    if (transportMode) student.transportMode = transportMode;
    const effectiveMode = student.transportMode;

    if (effectiveMode === "Bus") {
      if (bus !== undefined) student.bus = bus || null;
      if (busStop !== undefined) student.busStop = busStop || "";
      if (busJoiningDate) student.busJoiningDate = new Date(busJoiningDate);
      else if (!student.busJoiningDate) student.busJoiningDate = new Date();
      student.bikeNumber = "";
      student.drivingLicense = "";
      student.hostelName = "";
      student.roomNumber = "";
    } else if (effectiveMode === "Bike") {
      if (bikeNumber !== undefined) student.bikeNumber = bikeNumber;
      if (drivingLicense !== undefined) student.drivingLicense = drivingLicense;
      student.bus = null;
      student.busStop = "";
      student.hostelName = "";
      student.roomNumber = "";
    } else if (effectiveMode === "Hostel") {
      if (hostelName !== undefined) student.hostelName = hostelName;
      if (roomNumber !== undefined) student.roomNumber = roomNumber;
      student.bus = null;
      student.busStop = "";
      student.bikeNumber = "";
      student.drivingLicense = "";
    } else if (transportMode) {
      student.bus = null;
      student.busStop = "";
      student.bikeNumber = "";
      student.drivingLicense = "";
      student.hostelName = "";
      student.roomNumber = "";
    }

    await student.save();

    // Sync Transport Fee if bus / transport mode changed
    if (transportUpdated) {
      const feeRecord = await Fee.findOne({ student: student._id });
      if (feeRecord) {
        let transportFeeAmount = 0;
        let busDoc = null;
        if (student.transportMode === "Bus" && student.bus) {
          busDoc = await Bus.findById(student.bus);
          if (busDoc && student.busStop) {
            const matchedStop = (busDoc.stops || []).find((s) => s.stopName === student.busStop);
            transportFeeAmount = matchedStop ? Number(matchedStop.fee || 0) : 0;
          }
        }
        const joinDate = student.busJoiningDate ? new Date(student.busJoiningDate) : new Date();
        const startMonthIndex = (joinDate.getMonth() - 3 + 12) % 12;

        feeRecord.monthlyFees.forEach((monthEntry, idx) => {
          monthEntry.charges = monthEntry.charges.filter(
            (c) => !(c.name === "Transport Fee" && c.status !== "Paid" && !c.isManuallyPaid)
          );
          if (
            student.transportMode === "Bus" &&
            busDoc &&
            idx >= startMonthIndex &&
            transportFeeAmount > 0 &&
            !monthEntry.charges.some((c) => c.name === "Transport Fee")
          ) {
            monthEntry.charges.push({
              name: "Transport Fee",
              amount: transportFeeAmount,
              description: `Bus: ${busDoc.busNumber} (${busDoc.route}), Stop: ${student.busStop}`,
            });
          }
        });
        await feeRecord.save();
      }
    }

    // Update Linked User Fields (Email/Phone/Name/ProfileImage/Address/BloodGroup/Remark)
    const user = await User.findById(student.user);
    if (user) {
      if (email !== undefined && String(email).trim()) {
        user.email = String(email).trim().toLowerCase();
      }
      if (name !== undefined && String(name).trim()) user.name = String(name).trim();
      if (phone !== undefined && String(phone).trim()) user.phone = String(phone).trim();
      if (profileImage) user.profileImage = profileImage;
      if (address !== undefined) user.address = address;
      if (bloodGroup !== undefined) user.bloodGroup = bloodGroup;
      if (remark !== undefined) user.remark = remark;
      await user.save();
    }

    const populatedStudent = await Student.findById(student._id)
      .populate("user", "-password")
      .populate("sClass")
      .populate({ path: "bus", populate: { path: "driver" } });

    res.status(200).json({
      message: "Student details updated and synced everywhere",
      student: populatedStudent,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.transferClass = async (req, res) => {
  try {
    const { sourceClassId, targetClassId } = req.body;
    
    if (!sourceClassId || !targetClassId) {
      return res.status(400).json({ message: "Source and Target class IDs are required." });
    }

    const targetClass = await Class.findById(targetClassId);
    if (!targetClass) return res.status(404).json({ message: "Target class not found" });

    const result = await Student.updateMany(
      { sClass: sourceClassId },
      { sClass: targetClassId }
    );

    res.status(200).json({ 
      message: `Successfully transferred ${result.modifiedCount} students to Class ${targetClass.grade}-${targetClass.section}`,
      count: result.modifiedCount 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.unassignClass = async (req, res) => {
  try {
    const { classId } = req.body;
    
    if (!classId) {
      return res.status(400).json({ message: "Class ID is required." });
    }

    const result = await Student.updateMany(
      { sClass: classId },
      { sClass: null }
    );

    res.status(200).json({ 
      message: `Successfully unassigned ${result.modifiedCount} students from the class.`,
      count: result.modifiedCount 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const student = await Student.findById(id);
    if (!student) return res.status(404).json({ message: "Student not found" });

    // 1. Delete Linked Records
    await Fee.deleteMany({ student: id });
    await require("../models/attendanceSchema").deleteMany({ student: id });
    await require("../models/marksSchema").deleteMany({ student: id });
    await require("../models/homeworkStatusSchema").deleteMany({ student: id });

    // 2. Delete linked User and Student Profile
    await User.findByIdAndDelete(student.user);
    await Student.findByIdAndDelete(id);

    res.status(200).json({ message: "Student and all academic records deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudentFormFields = async (req, res) => {
  try {
    const school = await School.findOne()
      .sort({ updatedAt: -1 })
      .select("studentCustomFields hiddenStudentFields");
    res.status(200).json({
      customFields: school?.studentCustomFields || [],
      hiddenFields: school?.hiddenStudentFields || [],
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateStudentFormFields = async (req, res) => {
  try {
    const { customFields = [], hiddenFields = [] } = req.body;
    const allowedTypes = ["text", "number", "date", "select", "textarea"];
    const optionalBuiltIns = ["gender", "guardianName", "transportMode", "baseMonthlyFee", "admissionFee"];

    const sanitizedCustomFields = Array.isArray(customFields)
      ? customFields
          .filter((f) => f && f.label && String(f.label).trim())
          .map((f, idx) => {
            const label = String(f.label).trim();
            const rawKey = f.key ? String(f.key).trim() : label.toLowerCase().replace(/[^a-z0-9]+/g, "_");
            const key = rawKey || `field_${idx + 1}`;
            const type = allowedTypes.includes(f.type) ? f.type : "text";
            const options =
              type === "select" && Array.isArray(f.options)
                ? f.options.map((o) => String(o).trim()).filter(Boolean)
                : [];
            return {
              key,
              label,
              type,
              placeholder: f.placeholder ? String(f.placeholder).trim() : "",
              options,
              required: Boolean(f.required),
            };
          })
      : [];

    const sanitizedHiddenFields = Array.isArray(hiddenFields)
      ? [...new Set(hiddenFields.filter((k) => optionalBuiltIns.includes(k)))]
      : [];

    const existingSchool = await School.findOne().sort({ updatedAt: -1 }).select("_id");
    const school = existingSchool
      ? await School.findByIdAndUpdate(
          existingSchool._id,
          {
            $set: {
              studentCustomFields: sanitizedCustomFields,
              hiddenStudentFields: sanitizedHiddenFields,
            },
          },
          { new: true, runValidators: true }
        )
      : await School.create({
          name: "School",
          studentCustomFields: sanitizedCustomFields,
          hiddenStudentFields: sanitizedHiddenFields,
        });

    res.status(200).json({
      message: "Student admission fields updated",
      customFields: school.studentCustomFields || [],
      hiddenFields: school.hiddenStudentFields || [],
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
