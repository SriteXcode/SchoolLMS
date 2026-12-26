const crypto = require("crypto");
const QRCode = require("qrcode");
const Fee = require("../models/feeSchema");
const Student = require("../models/studentSchema");
const School = require("../models/schoolSchema");
const Notice = require("../models/noticeSchema");
const { syncLateFeeOnRecord } = require("../utils/lateFeeCalculator");

const getRazorpayClient = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error("Razorpay API credentials are not configured on the server.");
  }
  const Razorpay = require("razorpay");
  return { razorpay: new Razorpay({ key_id, key_secret }), key_id, key_secret };
};

const recordSuccessfulFeePayment = async (
  fee,
  {
    month,
    amount,
    paymentMethod = "Online",
    remarks = "",
    selectedCharges = [],
    razorpayOrderId = "",
    razorpayPaymentId = "",
    upiId = "",
    requestId = "",
  }
) => {
  if (
    razorpayPaymentId &&
    (fee.transactions || []).some((t) => t.razorpayPaymentId === razorpayPaymentId)
  ) {
    return fee;
  }

  let targetMonthName = month;
  if (!targetMonthName || targetMonthName === "All Dues") {
    const firstPending = fee.monthlyFees.find((m) => m.status !== "Paid");
    targetMonthName = firstPending ? firstPending.month : fee.monthlyFees[0]?.month || "April";
  }

  const monthRecord = fee.monthlyFees.find((m) => m.month === targetMonthName);
  if (!monthRecord) {
    throw new Error("Invalid month specified");
  }

  if (Array.isArray(selectedCharges) && selectedCharges.length > 0) {
    monthRecord.charges.forEach((charge) => {
      if (selectedCharges.includes(charge._id.toString())) {
        charge.isManuallyPaid = true;
        charge.status = "Paid";
      }
    });
  }

  fee.allPaymentsTotal += Number(amount);
  monthRecord.lastPaymentDate = new Date();

  fee.transactions.push({
    amount: Number(amount),
    month: month && month !== "All Dues" ? month : targetMonthName,
    paymentMethod,
    remarks,
    razorpayOrderId,
    razorpayPaymentId,
    upiId,
    date: new Date(),
  });

  if (requestId || razorpayOrderId) {
    (fee.upiRequests || []).forEach((reqItem) => {
      if (
        (requestId && reqItem.requestId === requestId) ||
        (razorpayOrderId && reqItem.razorpayOrderId === razorpayOrderId)
      ) {
        reqItem.status = "Paid";
        reqItem.paidAt = new Date();
      }
    });
  }

  await fee.save();
  return fee;
};

// Get all fees (Admission Cell / Admin) with filtering
exports.getAllFees = async (req, res) => {
  try {
    const { minDue, pendingMonth } = req.query;
    let query = {};

    if (minDue) {
        query.totalDue = { $gte: Number(minDue) };
    }

    if (pendingMonth) {
        query.monthlyFees = {
            $elemMatch: {
                month: pendingMonth,
                status: { $ne: "Paid" }
            }
        };
    }

    const schoolConfig = await School.findOne();
    const fees = await Fee.find(query).populate({
      path: 'student',
      populate: { path: 'sClass' }
    });

    if (schoolConfig?.lateFeeConfig) {
      for (const fee of fees) {
        if (syncLateFeeOnRecord(fee, schoolConfig.lateFeeConfig)) {
          await fee.save();
        }
      }
    }

    res.status(200).json(fees);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Toggle defaulter status for a student
exports.toggleDefaulterStatus = async (req, res) => {
    try {
        const { studentId } = req.params;
        const { isDefaulter, defaulterNote } = req.body;
        const Notice = require("../models/noticeSchema");

        const fee = await Fee.findOneAndUpdate(
            { student: studentId },
            { isDefaulter, defaulterNote },
            { new: true }
        ).populate('student');

        if (!fee) return res.status(404).json({ message: "Fee record not found" });

        // Create a Notice for this student
        await Notice.create({
            title: isDefaulter ? "Urgent: Fee Default Notice" : "Fee Status Updated",
            details: isDefaulter 
                ? `Our records indicate that fee payments for ${fee.student.name} are pending. Please clear your dues at the earliest.`
                : `Your fee status for ${fee.student.name} has been updated to Regular.`,
            targetAudience: 'Student',
            date: new Date()
        });

        res.status(200).json({ message: `Student status updated successfully`, fee });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Get single student fee (Student / Admission Cell / Admin)
exports.getStudentFee = async (req, res) => {
  try {
    let studentId;
    if (req.user.role === 'Student') {
        const student = await Student.findOne({ user: req.user._id });
        if (!student) return res.status(404).json({ message: "Student profile not found" });
        studentId = student._id;
    } else {
        studentId = req.params.studentId;
    }
    
    const fee = await Fee.findOne({ student: studentId }).populate({
        path: 'student',
        populate: { path: 'sClass' }
    });
    
    if (!fee) {
      return res.status(404).json({ message: "Monthly fee records not initialized." });
    }

    const School = require("../models/schoolSchema");
    const schoolConfig = await School.findOne();

    if (schoolConfig?.lateFeeConfig && syncLateFeeOnRecord(fee, schoolConfig.lateFeeConfig)) {
      await fee.save();
    }

    res.status(200).json({ fee, schoolConfig });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update specific month fee (Admission Cell)
exports.updateFeeStatus = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { month, amount, paymentMethod, remarks, selectedCharges } = req.body; // selectedCharges is an array of charge IDs

    let fee = await Fee.findOne({ student: studentId });
    if (!fee) return res.status(404).json({ message: "Fee record not found" });

    await recordSuccessfulFeePayment(fee, {
      month,
      amount,
      paymentMethod: paymentMethod || "Cash",
      remarks: remarks || "",
      selectedCharges,
    });

    res.status(200).json({ message: "Fee updated successfully", fee });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Initial fee setup for new student (Admission Cell)
exports.createFeeRecord = async (req, res) => {
  try {
    const { studentId, baseMonthlyFee, admissionFee } = req.body;
    const existingFee = await Fee.findOne({ student: studentId });
    if (existingFee) {
        return res.status(400).json({ message: "Fee record already exists" });
    }

    const months = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];
    const monthlyFees = months.map((m, idx) => {
        const charges = [{ name: "Monthly Tuition Fee", amount: baseMonthlyFee }];
        if (m === "April" && admissionFee > 0) {
            charges.push({ name: "Admission Fee", amount: admissionFee, isAdmissionFee: true });
        }
        return {
            month: m,
            charges,
            paidAmount: 0,
            status: "Pending",
            dueDate: new Date(2023, (idx + 3) % 12, 10) // 10th of each month
        };
    });

    const fee = await Fee.create({
      student: studentId,
      baseMonthlyFee,
      monthlyFees
    });

    res.status(201).json({ message: "Fee records initialized", fee });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Add extra charge to a specific month
exports.addAppliedCharges = async (req, res) => {
    try {
        const { studentId } = req.params;
        const { month, name, amount, description } = req.body;

        const fee = await Fee.findOne({ student: studentId });
        const monthRecord = fee.monthlyFees.find(m => m.month === month);
        
        if (monthRecord) {
            monthRecord.charges.push({ name, amount: Number(amount), description });
            await fee.save();
            res.status(200).json(fee);
        } else {
            res.status(404).json({ message: "Month not found" });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

// Bulk apply extra charge across all, grades, sections, or selected students
exports.bulkApplyCharges = async (req, res) => {
    try {
        const { type = "all", targetIds = [], month, name, amount, description = "" } = req.body;
        const numericAmount = Number(amount);

        if (!month || !name || !Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({ message: "Valid month, charge name, and positive amount are required." });
        }

        let studentQuery = {};
        if (type === "class") {
            const Class = require("../models/classSchema");
            const matchedClasses = await Class.find({ grade: { $in: targetIds } }).select("_id");
            const classIds = matchedClasses.map((c) => c._id);
            studentQuery = { sClass: { $in: classIds } };
        } else if (type === "section") {
            studentQuery = { sClass: { $in: targetIds } };
        } else if (type === "students") {
            studentQuery = { _id: { $in: targetIds } };
        }

        let feeFilter = {};
        if (type !== "all") {
            if (!Array.isArray(targetIds) || targetIds.length === 0) {
                return res.status(400).json({ message: "Please select at least one target." });
            }
            const students = await Student.find(studentQuery).select("_id");
            const studentIds = students.map((s) => s._id);
            feeFilter = { student: { $in: studentIds } };
        }

        const feeRecords = await Fee.find(feeFilter);
        let updatedCount = 0;

        for (const fee of feeRecords) {
            const monthRecord = fee.monthlyFees.find((m) => m.month === month);
            if (monthRecord) {
                monthRecord.charges.push({
                    name: String(name).trim(),
                    amount: numericAmount,
                    description: String(description || "").trim(),
                });
                await fee.save();
                updatedCount += 1;
            }
        }

        res.status(200).json({
            message: `Bulk charge applied to ${updatedCount} student fee record(s).`,
            updatedCount,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Bulk update defaulter status (Admission Cell / Admin)
exports.bulkUpdateDefaulterStatus = async (req, res) => {
    try {
        const { studentIds, isDefaulter, defaulterNote } = req.body;
        const Notice = require("../models/noticeSchema");

        // 1. Update Fee Records
        const result = await Fee.updateMany(
            { student: { $in: studentIds } },
            { isDefaulter, defaulterNote }
        );

        // 2. Create a Notice for these students
        if (studentIds.length > 0) {
            const studentNames = await Student.find({ _id: { $in: studentIds } }).select('name');
            const namesStr = studentNames.slice(0, 3).map(s => s.name).join(', ') + (studentNames.length > 3 ? '...' : '');

            await Notice.create({
                title: isDefaulter ? "Urgent: Fee Default Notice" : "Fee Status Updated: Regular",
                details: isDefaulter 
                    ? `Our records indicate that fee payments for ${namesStr} are pending. Please clear your dues at the earliest to avoid further action. Contact Admission Cell for details.`
                    : `Your fee status for ${namesStr} has been updated to Regular. Thank you for your cooperation.`,
                targetAudience: 'Student', // In a real system, we might want a 'SpecificStudents' audience, but here we can use a general notice or send to their classes
                date: new Date()
            });
        }

        res.status(200).json({ 
            message: `Bulk update successful. ${result.modifiedCount} records updated.`,
            modifiedCount: result.modifiedCount
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Create Razorpay Order (Student Portal & Admission Portal)
exports.createRazorpayOrder = async (req, res) => {
  try {
    const { month, amount, selectedCharges = [], paymentScope = "month" } = req.body;
    let student;

    if (req.user.role === "Student") {
      student = await Student.findOne({ user: req.user._id }).populate("user", "name email phone");
    } else if (req.body.studentId) {
      student = await Student.findById(req.body.studentId).populate("user", "name email phone");
    }

    if (!student) {
      return res.status(404).json({ message: "Student profile not found" });
    }

    const fee = await Fee.findOne({ student: student._id });
    if (!fee) {
      return res.status(404).json({ message: "Fee record not found" });
    }

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      return res.status(400).json({ message: "Valid payment amount is required" });
    }
    if (numericAmount > fee.totalYearlyDue) {
      return res.status(400).json({
        message: `Amount ₹${numericAmount} exceeds total remaining yearly due (₹${fee.totalYearlyDue}).`,
      });
    }

    const { razorpay, key_id } = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: Math.round(numericAmount * 100),
      currency: "INR",
      receipt: `fee_${fee._id.toString().slice(-8)}_${Date.now().toString().slice(-6)}`,
      notes: {
        studentId: student._id.toString(),
        rollNum: student.rollNum || "",
        month: month || "All Dues",
        paymentScope,
        selectedCharges: Array.isArray(selectedCharges) ? selectedCharges.join(",") : "",
      },
    });

    res.status(201).json({
      orderId: order.id,
      amount: order.amount,
      amountInr: numericAmount,
      currency: order.currency,
      keyId: key_id,
      student: {
        _id: student._id,
        name: student.name,
        rollNum: student.rollNum,
        email: student.user?.email || "",
        phone: student.user?.phone || "",
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.error?.description || error.message });
  }
};

// Verify Razorpay Checkout Payment Signature and update ledger
exports.verifyRazorpayPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      month,
      selectedCharges = [],
      paymentMethod = "Online",
      upiId = "",
      requestId = "",
      remarks = "",
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Incomplete Razorpay payment verification payload." });
    }

    const { razorpay, key_secret } = getRazorpayClient();
    const expectedSignature = crypto
      .createHmac("sha256", key_secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const sigBufferA = Buffer.from(expectedSignature, "utf8");
    const sigBufferB = Buffer.from(String(razorpay_signature), "utf8");
    if (sigBufferA.length !== sigBufferB.length || !crypto.timingSafeEqual(sigBufferA, sigBufferB)) {
      return res.status(400).json({ message: "Invalid Razorpay payment signature." });
    }

    let student;
    if (req.user.role === "Student") {
      student = await Student.findOne({ user: req.user._id });
    } else if (req.body.studentId) {
      student = await Student.findById(req.body.studentId);
    }

    if (!student) {
      return res.status(404).json({ message: "Student profile not found" });
    }

    const order = await razorpay.orders.fetch(razorpay_order_id);
    if (order.notes?.studentId && order.notes.studentId !== student._id.toString()) {
      return res.status(403).json({ message: "Order does not belong to this student." });
    }

    const fee = await Fee.findOne({ student: student._id }).populate({
      path: "student",
      populate: { path: "sClass" },
    });
    if (!fee) {
      return res.status(404).json({ message: "Fee record not found" });
    }

    const paidAmountInr = Number(order.amount) / 100;
    const resolvedRemarks =
      remarks || `Razorpay Ref: ${razorpay_payment_id}${upiId ? ` (UPI: ${upiId})` : ""}`;

    await recordSuccessfulFeePayment(fee, {
      month: month || order.notes?.month || "All Dues",
      amount: paidAmountInr,
      paymentMethod: upiId ? "UPI" : paymentMethod,
      remarks: resolvedRemarks,
      selectedCharges,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      upiId,
      requestId,
    });

    res.status(200).json({
      message: `Payment of ₹${paidAmountInr} verified and recorded!`,
      fee,
    });
  } catch (error) {
    res.status(500).json({ message: error.error?.description || error.message });
  }
};

// Admission Portal: Send Amount Request to a UPI ID (Razorpay Order + Payment Link / Collect Request)
exports.createUpiAmountRequest = async (req, res) => {
  try {
    const { studentId, month, amount, upiId, selectedCharges = [], remarks = "" } = req.body;
    const trimmedUpi = String(upiId || "").trim();

    if (!trimmedUpi || !/^[\w.-]{2,}@[a-zA-Z0-9]{2,}$/.test(trimmedUpi)) {
      return res.status(400).json({ message: "Please enter a valid UPI ID (e.g. name@okicici)." });
    }

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      return res.status(400).json({ message: "Valid amount is required." });
    }

    const student = await Student.findById(studentId).populate("user", "name email phone");
    if (!student) return res.status(404).json({ message: "Student not found" });

    const fee = await Fee.findOne({ student: studentId });
    if (!fee) return res.status(404).json({ message: "Fee record not found" });

    const { razorpay, key_id, key_secret } = getRazorpayClient();
    const requestId = `REQ_${Date.now().toString(36).toUpperCase()}`;
    const isTestMode = key_id.startsWith("rzp_test_");

    const order = await razorpay.orders.create({
      amount: Math.round(numericAmount * 100),
      currency: "INR",
      receipt: requestId,
      notes: {
        studentId: student._id.toString(),
        month,
        requestedUpiId: trimmedUpi,
        requestId,
      },
    });

    // Attempt direct Razorpay S2S UPI Collect push (requires Live Razorpay account with S2S UPI enabled)
    let collectDispatched = false;
    let razorpayCollectPaymentId = "";
    let collectNote = "";
    try {
      const authHeader = Buffer.from(`${key_id}:${key_secret}`).toString("base64");
      const rawPhone = String(student.user?.phone || "").replace(/\D/g, "");
      const validContact = rawPhone.length >= 10 ? rawPhone.slice(-10) : "9999999999";
      const s2sRes = await fetch("https://api.razorpay.com/v1/payments/create/upi", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(numericAmount * 100),
          currency: "INR",
          order_id: order.id,
          email: student.user?.email || "fees@school.com",
          contact: validContact,
          method: "upi",
          upi: {
            flow: "collect",
            vpa: trimmedUpi,
          },
          notes: {
            studentId: student._id.toString(),
            month,
            requestId,
          },
        }),
      });
      const s2sData = await s2sRes.json();
      if (s2sRes.ok && s2sData?.razorpay_payment_id) {
        collectDispatched = true;
        razorpayCollectPaymentId = s2sData.razorpay_payment_id;
        collectNote = `Direct UPI collect notification pushed to ${trimmedUpi}.`;
      } else {
        collectNote =
          s2sData?.error?.description ||
          (isTestMode
            ? "Razorpay Test Mode cannot push real phone notifications. Complete via Razorpay Checkout or Student Portal."
            : "S2S UPI Collect is not enabled on this Razorpay key; use Razorpay Checkout below to trigger the UPI prompt.");
      }
    } catch {
      collectNote = isTestMode
        ? "Razorpay Test Mode cannot push real phone notifications. Complete via Razorpay Checkout or Student Portal."
        : "Use Razorpay Checkout below to trigger the live UPI collect prompt.";
    }

    let paymentLinkUrl = "";
    let razorpayPaymentLinkId = "";
    try {
      const linkPayload = {
        amount: Math.round(numericAmount * 100),
        currency: "INR",
        accept_partial: false,
        description: `${student.name} (${student.rollNum}) — ${month} Fee`,
        customer: {
          name: student.name,
          email: student.user?.email || undefined,
          contact: student.user?.phone || undefined,
        },
        notify: {
          sms: Boolean(student.user?.phone),
          email: Boolean(student.user?.email),
        },
        notes: {
          studentId: student._id.toString(),
          month,
          requestedUpiId: trimmedUpi,
          requestId,
        },
      };
      const linkRes = await razorpay.paymentLink.create(linkPayload);
      paymentLinkUrl = linkRes.short_url || "";
      razorpayPaymentLinkId = linkRes.id || "";
    } catch {
      // Payment Link creation is optional
    }

    const schoolConfig = await School.findOne();
    const schoolUpi = schoolConfig?.upiId || "";
    const schoolName = schoolConfig?.name || "School Fee Desk";
    const fallbackUpiUri = schoolUpi
      ? `upi://pay?pa=${encodeURIComponent(schoolUpi)}&pn=${encodeURIComponent(
          schoolName.slice(0, 40)
        )}&am=${numericAmount.toFixed(2)}&cu=INR&tr=${encodeURIComponent(
          requestId
        )}&tn=${encodeURIComponent(`${student.rollNum || "FEE"} ${month}`)}`
      : "";

    const requestRecord = {
      requestId,
      month,
      amount: numericAmount,
      upiId: trimmedUpi,
      mode: "collect",
      razorpayOrderId: order.id,
      razorpayPaymentLinkId,
      paymentLinkUrl,
      upiUri: fallbackUpiUri,
      selectedCharges: Array.isArray(selectedCharges) ? selectedCharges : [],
      status: "Pending",
      createdAt: new Date(),
    };

    fee.upiRequests.push(requestRecord);
    await fee.save();

    await Notice.create({
      title: `UPI Fee Request: ₹${numericAmount} (${month})`,
      details: `Admission Cell sent a fee payment request of ₹${numericAmount} for ${month} to UPI ID ${trimmedUpi}${remarks ? ` — ${remarks}` : ""}. You can complete this payment directly from your Fee Ledger.`,
      targetAudience: "Student",
      date: new Date(),
    });

    res.status(201).json({
      message: collectDispatched
        ? `UPI collect request pushed to ${trimmedUpi}`
        : `Request #${requestId} created for ${trimmedUpi} (open Checkout to initiate UPI prompt)`,
      collectDispatched,
      collectNote,
      razorpayCollectPaymentId,
      keyMode: isTestMode ? "test" : "live",
      request: requestRecord,
      keyId: key_id,
      student: {
        _id: student._id,
        name: student.name,
        rollNum: student.rollNum,
        email: student.user?.email || "",
        phone: student.user?.phone || "",
      },
      fee,
    });
  } catch (error) {
    res.status(500).json({ message: error.error?.description || error.message });
  }
};

// Admission Portal: Generate Native UPI Intent QR Code (opens GPay/PhonePe/Paytm directly, never a website)
exports.generateUpiQr = async (req, res) => {
  try {
    const { studentId, month, amount, schoolUpiId = "", selectedCharges = [] } = req.body;
    const numericAmount = Number(amount);

    if (!numericAmount || numericAmount <= 0) {
      return res.status(400).json({ message: "Valid payment amount is required to generate QR." });
    }

    const student = await Student.findById(studentId).populate("user", "name email phone");
    if (!student) return res.status(404).json({ message: "Student not found" });

    const fee = await Fee.findOne({ student: studentId });
    if (!fee) return res.status(404).json({ message: "Fee record not found" });

    let schoolConfig = await School.findOne();
    const cleanedUpi = String(schoolUpiId || "").trim();
    if (cleanedUpi && !/^[\w.-]{2,}@[a-zA-Z0-9]{2,}$/.test(cleanedUpi)) {
      return res.status(400).json({
        message: "Enter a valid School Receiving UPI ID (e.g. schoolfees@okicici or 9876543210@ybl).",
      });
    }

    if (cleanedUpi && cleanedUpi !== schoolConfig?.upiId) {
      schoolConfig = await School.findOneAndUpdate(
        {},
        { $set: { upiId: cleanedUpi }, $setOnInsert: { name: "School" } },
        { new: true, upsert: true }
      );
    }

    const resolvedSchoolUpi = cleanedUpi || schoolConfig?.upiId || "";
    if (!resolvedSchoolUpi) {
      return res.status(400).json({
        message: "Please enter the School Receiving UPI ID (e.g. name@okicici) so GPay/Paytm/PhonePe opens the native UPI payment screen.",
      });
    }

    const schoolName = schoolConfig?.name || "School Fee Desk";
    const { razorpay } = getRazorpayClient();
    const requestId = `QR_${Date.now().toString(36).toUpperCase()}`;

    let razorpayOrderId = "";
    try {
      const order = await razorpay.orders.create({
        amount: Math.round(numericAmount * 100),
        currency: "INR",
        receipt: requestId,
        notes: { studentId: student._id.toString(), month, requestId },
      });
      razorpayOrderId = order.id || "";
    } catch {
      // Optional tracking order
    }

    // Standard NPCI BHIM UPI Intent URI (never an https:// website link!)
    const upiUri = `upi://pay?pa=${encodeURIComponent(resolvedSchoolUpi)}&pn=${encodeURIComponent(
      schoolName.slice(0, 40)
    )}&am=${numericAmount.toFixed(2)}&cu=INR&tr=${encodeURIComponent(
      requestId
    )}&tn=${encodeURIComponent(`${student.rollNum || "FEE"} ${month} Fee`.slice(0, 50))}`;

    const qrCodeDataUrl = await QRCode.toDataURL(upiUri, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: "M",
    });

    const requestRecord = {
      requestId,
      month,
      amount: numericAmount,
      upiId: resolvedSchoolUpi,
      mode: "qr",
      razorpayOrderId,
      upiUri,
      selectedCharges: Array.isArray(selectedCharges) ? selectedCharges : [],
      status: "Pending",
      createdAt: new Date(),
    };

    fee.upiRequests.push(requestRecord);
    await fee.save();

    res.status(201).json({
      message: "Native UPI QR Code ready — scan with GPay, PhonePe, Paytm, or BHIM",
      request: requestRecord,
      qrCodeDataUrl,
      upiUri,
      schoolUpiId: resolvedSchoolUpi,
      fee,
    });
  } catch (error) {
    res.status(500).json({ message: error.error?.description || error.message });
  }
};

// Check Razorpay / UPI Request Payment Status
exports.checkUpiRequestStatus = async (req, res) => {
  try {
    const { studentId, requestId } = req.body;
    let resolvedStudentId = studentId;

    if (req.user.role === "Student") {
      const s = await Student.findOne({ user: req.user._id });
      if (!s) return res.status(404).json({ message: "Student profile not found" });
      resolvedStudentId = s._id;
    }

    const fee = await Fee.findOne({ student: resolvedStudentId }).populate({
      path: "student",
      populate: { path: "sClass" },
    });
    if (!fee) return res.status(404).json({ message: "Fee record not found" });

    const reqItem = (fee.upiRequests || []).find((r) => r.requestId === requestId);
    if (!reqItem) return res.status(404).json({ message: "Payment request not found" });

    if (reqItem.status === "Paid") {
      return res.status(200).json({ status: "Paid", message: "Payment already confirmed.", fee });
    }

    const { razorpay } = getRazorpayClient();
    let paidPaymentId = "";

    if (reqItem.razorpayPaymentLinkId) {
      const link = await razorpay.paymentLink.fetch(reqItem.razorpayPaymentLinkId);
      if (link.status === "paid") {
        paidPaymentId = link.payments?.[0]?.payment_id || reqItem.razorpayPaymentLinkId;
      }
    }

    if (!paidPaymentId && reqItem.razorpayQrId) {
      const qr = await razorpay.qrCodes.fetch(reqItem.razorpayQrId);
      if (Number(qr.payments_count_received || 0) > 0) {
        const qrPayments = await razorpay.qrCodes.fetchAllPayments(reqItem.razorpayQrId);
        const captured = (qrPayments.items || []).find((p) => p.status === "captured");
        if (captured) paidPaymentId = captured.id;
      }
    }

    if (!paidPaymentId && reqItem.razorpayOrderId) {
      const orderPayments = await razorpay.orders.fetchPayments(reqItem.razorpayOrderId);
      const captured = (orderPayments.items || []).find((p) => p.status === "captured");
      if (captured) paidPaymentId = captured.id;
    }

    if (paidPaymentId) {
      await recordSuccessfulFeePayment(fee, {
        month: reqItem.month,
        amount: reqItem.amount,
        paymentMethod: "UPI",
        remarks: `UPI Verified Ref: ${paidPaymentId}${reqItem.upiId ? ` (${reqItem.upiId})` : ""}`,
        selectedCharges: reqItem.selectedCharges || [],
        razorpayOrderId: reqItem.razorpayOrderId,
        razorpayPaymentId: paidPaymentId,
        upiId: reqItem.upiId,
        requestId: reqItem.requestId,
      });
      return res.status(200).json({
        status: "Paid",
        message: `UPI payment of ₹${reqItem.amount} confirmed!`,
        fee,
      });
    }

    res.status(200).json({
      status: "Pending",
      message: "Payment is still pending confirmation on Razorpay.",
      fee,
    });
  } catch (error) {
    res.status(500).json({ message: error.error?.description || error.message });
  }
};

// Get Late Fee Configuration
exports.getLateFeeConfig = async (req, res) => {
  try {
    const school = await School.findOne().select("lateFeeConfig");
    res.status(200).json(
      school?.lateFeeConfig || {
        enabled: false,
        cutoffMode: "specific_date",
        cutoffDate: null,
        dueDayOfMonth: 10,
        dailyAmount: 0,
        weeklyIncrement: { enabled: false, amount: 0, mode: "per_day_step" },
        monthlyIncrement: { enabled: false, amount: 0, mode: "per_day_step" },
        maxCapPerMonth: 0,
        applyToPastUnpaidMonths: false,
      }
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update Late Fee Rules (Admin) & Apply Across Student Ledgers
exports.updateLateFeeConfig = async (req, res) => {
  try {
    const {
      enabled = false,
      cutoffMode = "specific_date",
      cutoffDate = null,
      dueDayOfMonth = 10,
      dailyAmount = 0,
      weeklyIncrement = {},
      monthlyIncrement = {},
      maxCapPerMonth = 0,
      applyToPastUnpaidMonths = false,
    } = req.body;

    const parsedDate = cutoffDate ? new Date(cutoffDate) : null;
    if (enabled && cutoffMode === "specific_date" && (!parsedDate || Number.isNaN(parsedDate.getTime()))) {
      return res.status(400).json({ message: "Please select a valid cutoff date." });
    }

    const sanitizedConfig = {
      enabled: Boolean(enabled),
      cutoffMode: cutoffMode === "monthly_day" ? "monthly_day" : "specific_date",
      cutoffDate: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null,
      dueDayOfMonth: Math.min(28, Math.max(1, Number(dueDayOfMonth || (parsedDate ? parsedDate.getDate() : 10)))),
      dailyAmount: Math.max(0, Number(dailyAmount || 0)),
      weeklyIncrement: {
        enabled: Boolean(weeklyIncrement.enabled),
        amount: Math.max(0, Number(weeklyIncrement.amount || 0)),
        mode: weeklyIncrement.mode === "flat_surcharge" ? "flat_surcharge" : "per_day_step",
      },
      monthlyIncrement: {
        enabled: Boolean(monthlyIncrement.enabled),
        amount: Math.max(0, Number(monthlyIncrement.amount || 0)),
        mode: monthlyIncrement.mode === "flat_surcharge" ? "flat_surcharge" : "per_day_step",
      },
      maxCapPerMonth: Math.max(0, Number(maxCapPerMonth || 0)),
      applyToPastUnpaidMonths: Boolean(applyToPastUnpaidMonths),
      lastSyncedAt: new Date(),
    };

    const school = await School.findOneAndUpdate(
      {},
      {
        $set: { lateFeeConfig: sanitizedConfig },
        $setOnInsert: { name: "School" },
      },
      { new: true, upsert: true, runValidators: true }
    );

    // Sync across all Fee records
    const allFees = await Fee.find();
    let updatedLedgersCount = 0;
    for (const fee of allFees) {
      if (syncLateFeeOnRecord(fee, sanitizedConfig)) {
        await fee.save();
        updatedLedgersCount += 1;
      }
    }

    res.status(200).json({
      message: sanitizedConfig.enabled
        ? `Late fee rules saved & synced across ${updatedLedgersCount} student ledger(s)`
        : `Late fees disabled & cleared from ${updatedLedgersCount} student ledger(s)`,
      lateFeeConfig: school.lateFeeConfig,
      updatedLedgersCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Manually Recalculate / Apply Late Fees Now
exports.recalculateLateFees = async (req, res) => {
  try {
    const school = await School.findOne();
    const config = school?.lateFeeConfig;
    if (!config) {
      return res.status(400).json({ message: "Late fee rules are not configured yet." });
    }

    const allFees = await Fee.find();
    let updatedCount = 0;
    for (const fee of allFees) {
      if (syncLateFeeOnRecord(fee, config)) {
        await fee.save();
        updatedCount += 1;
      }
    }

    await School.findOneAndUpdate({}, { $set: { "lateFeeConfig.lastSyncedAt": new Date() } });

    res.status(200).json({
      message: `Late fees recalculated. ${updatedCount} student ledger(s) updated.`,
      updatedCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
