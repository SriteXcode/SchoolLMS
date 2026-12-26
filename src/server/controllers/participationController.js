const crypto = require("crypto");
const QRCode = require("qrcode");
const ParticipationForm = require("../models/participationFormSchema");
const ParticipationEntry = require("../models/participationEntrySchema");
const Student = require("../models/studentSchema");
const School = require("../models/schoolSchema");

const slugifyFieldKey = (label, index) => {
  const base = String(label || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || `field_${index + 1}`;
};

const normalizeCustomFields = (fields = []) => {
  if (!Array.isArray(fields)) return [];
  const usedKeys = new Set();
  return fields
    .filter((f) => f && String(f.label || "").trim())
    .map((f, idx) => {
      let key = String(f.key || "").trim() || slugifyFieldKey(f.label, idx);
      while (usedKeys.has(key)) {
        key = `${key}_${idx + 1}`;
      }
      usedKeys.add(key);

      const type = ["text", "number", "date", "select", "radio", "checkbox", "textarea"].includes(f.type)
        ? f.type
        : "text";
      const rawOptions = Array.isArray(f.options)
        ? f.options
        : typeof f.options === "string"
        ? f.options.split(/[\n,]/)
        : [];
      const options = rawOptions.map((o) => String(o).trim()).filter(Boolean);

      return {
        key,
        label: String(f.label).trim(),
        type,
        placeholder: String(f.placeholder || "").trim(),
        options: ["select", "radio", "checkbox"].includes(type) ? options : [],
        required: Boolean(f.required),
      };
    });
};

const getRazorpayClient = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error("Razorpay API credentials are not configured on the server.");
  }
  const Razorpay = require("razorpay");
  return { razorpay: new Razorpay({ key_id, key_secret }), key_id, key_secret };
};

const buildFormPayload = (body) => {
  const {
    title,
    category,
    linkedEventId,
    linkedEventType,
    eventDate,
    eventTime,
    venue,
    lastDate,
    isActive,
    posterUrl,
    logoUrl,
    audience,
    participationMode,
    minTeamSize,
    maxTeamSize,
    maxParticipants,
    eligibility,
    customFields,
    paymentRequired,
    feeAmount,
    allowRazorpay,
    allowUpiQr,
    instructions,
  } = body;

  if (!String(title || "").trim() || !lastDate) {
    return { error: "Form title and registration last date are required." };
  }

  const parsedLastDate = new Date(lastDate);
  if (Number.isNaN(parsedLastDate.getTime())) {
    return { error: "Invalid registration last date." };
  }

  let parsedEventDate = null;
  if (eventDate) {
    parsedEventDate = new Date(eventDate);
    if (Number.isNaN(parsedEventDate.getTime())) {
      return { error: "Invalid event date." };
    }
  }

  const isPaid = Boolean(paymentRequired);
  const numericFee = isPaid ? Number(feeAmount) : 0;
  if (isPaid && (!numericFee || numericFee <= 0)) {
    return { error: "Please enter a valid fee amount greater than 0 for paid forms." };
  }

  const minTeam = Math.max(1, Number(minTeamSize) || 1);
  const maxTeam = Math.max(minTeam, Number(maxTeamSize) || minTeam);

  return {
    payload: {
      title: String(title).trim(),
      category: ["Event", "Quiz", "Sports"].includes(category) ? category : "Event",
      linkedEventId: linkedEventId || null,
      linkedEventType: ["Event", "SportsEvent"].includes(linkedEventType) ? linkedEventType : "None",
      eventDate: parsedEventDate,
      eventTime: String(eventTime || "").trim(),
      venue: String(venue || "").trim(),
      lastDate: parsedLastDate,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      posterUrl: String(posterUrl || "").trim(),
      logoUrl: String(logoUrl || "").trim(),
      audience: audience === "Open" ? "Open" : "Students Only",
      participationMode: participationMode === "Team" ? "Team" : "Individual",
      minTeamSize: participationMode === "Team" ? minTeam : 1,
      maxTeamSize: participationMode === "Team" ? maxTeam : 1,
      maxParticipants: Math.max(0, Number(maxParticipants) || 0),
      eligibility: {
        eligibleClasses: Array.isArray(eligibility?.eligibleClasses)
          ? eligibility.eligibleClasses.filter(Boolean)
          : [],
        gender: ["All", "Male", "Female"].includes(eligibility?.gender)
          ? eligibility.gender
          : "All",
        ageGroup: String(eligibility?.ageGroup || "Open / All").trim(),
        customRequirement: String(eligibility?.customRequirement || "").trim(),
      },
      customFields: normalizeCustomFields(customFields),
      paymentRequired: isPaid,
      feeAmount: numericFee,
      allowRazorpay: allowRazorpay !== undefined ? Boolean(allowRazorpay) : true,
      allowUpiQr: allowUpiQr !== undefined ? Boolean(allowUpiQr) : true,
      instructions: String(instructions || "").trim(),
    },
  };
};

const evaluateEligibilityAndWindow = async (form, student = null) => {
  if (!form.isActive) {
    return { eligible: false, reason: "This participation form is currently paused or closed." };
  }

  const todayYmd = new Date().toISOString().slice(0, 10);
  const lastYmd = new Date(form.lastDate).toISOString().slice(0, 10);
  if (todayYmd > lastYmd) {
    return { eligible: false, reason: `Registration deadline (${lastYmd}) has passed.` };
  }

  const currentCount = await ParticipationEntry.countDocuments({
    form: form._id,
    approvalStatus: { $ne: "Rejected" },
  });
  if (form.maxParticipants > 0 && currentCount >= form.maxParticipants) {
    return { eligible: false, reason: "Maximum participant capacity has been reached." };
  }

  if (student) {
    const classIds = (form.eligibility?.eligibleClasses || []).map((c) =>
      String(c._id || c)
    );
    const studentClassId = String(student.sClass?._id || student.sClass || "");
    if (classIds.length > 0 && !classIds.includes(studentClassId)) {
      return {
        eligible: false,
        reason: "Your current class is not listed in the eligible classes for this form.",
      };
    }

    const reqGender = form.eligibility?.gender || "All";
    if (reqGender !== "All" && student.gender && student.gender !== reqGender) {
      return {
        eligible: false,
        reason: `This form is restricted to ${reqGender} participants.`,
      };
    }
  }

  return {
    eligible: true,
    remainingSeats: form.maxParticipants > 0 ? Math.max(0, form.maxParticipants - currentCount) : null,
  };
};

const validateCustomResponses = (customFields = [], customResponses = {}) => {
  const sanitized = {};
  for (const field of customFields) {
    const rawVal = customResponses ? customResponses[field.key] : undefined;

    if (field.type === "checkbox") {
      const arr = Array.isArray(rawVal)
        ? rawVal.map((v) => String(v).trim()).filter(Boolean)
        : [];
      if (field.required && arr.length === 0) {
        return { error: `Please select at least one option for "${field.label}".` };
      }
      if (field.options?.length > 0 && arr.some((v) => !field.options.includes(v))) {
        return { error: `Invalid option selected for "${field.label}".` };
      }
      sanitized[field.key] = arr;
      continue;
    }

    const strVal = rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : "";
    if (field.required && !strVal) {
      return { error: `Field "${field.label}" is required.` };
    }
    if (strVal && ["select", "radio"].includes(field.type) && field.options?.length > 0) {
      if (!field.options.includes(strVal)) {
        return { error: `Invalid choice "${strVal}" for "${field.label}".` };
      }
    }
    sanitized[field.key] = strVal;
  }
  return { sanitized };
};

const resolveStudentContext = async (req) => {
  if (!req.user || req.user.role !== "Student") return null;
  return Student.findOne({ user: req.user._id }).populate("sClass", "grade section").populate("user", "name email phone");
};

exports.createParticipationForm = async (req, res) => {
  try {
    const { error, payload } = buildFormPayload(req.body);
    if (error) return res.status(400).json({ message: error });

    const created = await ParticipationForm.create({
      ...payload,
      createdBy: req.user?._id,
    });
    const populated = await ParticipationForm.findById(created._id).populate(
      "eligibility.eligibleClasses",
      "grade section"
    );
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateParticipationForm = async (req, res) => {
  try {
    const { error, payload } = buildFormPayload(req.body);
    if (error) return res.status(400).json({ message: error });

    const updated = await ParticipationForm.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate("eligibility.eligibleClasses", "grade section");

    if (!updated) return res.status(404).json({ message: "Participation form not found." });
    res.status(200).json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteParticipationForm = async (req, res) => {
  try {
    const deleted = await ParticipationForm.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Participation form not found." });
    await ParticipationEntry.deleteMany({ form: req.params.id });
    res.status(200).json({ message: "Participation form and responses deleted." });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAllParticipationFormsAdmin = async (req, res) => {
  try {
    const forms = await ParticipationForm.find()
      .populate("eligibility.eligibleClasses", "grade section")
      .sort({ createdAt: -1 })
      .lean();

    const statsAgg = await ParticipationEntry.aggregate([
      {
        $group: {
          _id: "$form",
          totalEntries: { $sum: 1 },
          approvedEntries: {
            $sum: { $cond: [{ $eq: ["$approvalStatus", "Approved"] }, 1, 0] },
          },
          paidTotal: {
            $sum: {
              $cond: [{ $eq: ["$payment.status", "Paid"] }, "$payment.amount", 0],
            },
          },
        },
      },
    ]);

    const statMap = {};
    statsAgg.forEach((s) => {
      statMap[String(s._id)] = s;
    });

    const enriched = forms.map((f) => ({
      ...f,
      stats: statMap[String(f._id)] || { totalEntries: 0, approvedEntries: 0, paidTotal: 0 },
    }));

    res.status(200).json(enriched);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getFormResponses = async (req, res) => {
  try {
    const form = await ParticipationForm.findById(req.params.id).populate(
      "eligibility.eligibleClasses",
      "grade section"
    );
    if (!form) return res.status(404).json({ message: "Form not found." });

    const entries = await ParticipationEntry.find({ form: form._id })
      .populate({
        path: "student",
        select: "name rollNum sClass gender",
        populate: { path: "sClass", select: "grade section" },
      })
      .sort({ createdAt: -1 });

    res.status(200).json({ form, entries });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateEntryStatus = async (req, res) => {
  try {
    const { approvalStatus, paymentStatus, remarks } = req.body;
    const entry = await ParticipationEntry.findById(req.params.entryId);
    if (!entry) return res.status(404).json({ message: "Registration entry not found." });

    if (["Submitted", "Approved", "Rejected"].includes(approvalStatus)) {
      entry.approvalStatus = approvalStatus;
    }
    if (["Not Required", "Pending", "Paid", "Rejected"].includes(paymentStatus)) {
      entry.payment.status = paymentStatus;
      if (paymentStatus === "Paid" && !entry.payment.paidAt) {
        entry.payment.paidAt = new Date();
      }
    }
    if (remarks !== undefined) {
      entry.remarks = String(remarks).trim();
    }

    await entry.save();
    res.status(200).json(entry);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getActiveParticipationForms = async (req, res) => {
  try {
    const student = await resolveStudentContext(req);
    const query = { isActive: true };
    if (!req.user) {
      query.audience = "Open";
    }

    const forms = await ParticipationForm.find(query)
      .populate("eligibility.eligibleClasses", "grade section")
      .sort({ lastDate: 1, createdAt: -1 })
      .lean();

    let submittedFormIds = new Set();
    if (student) {
      const myEntries = await ParticipationEntry.find({ student: student._id }).select("form").lean();
      submittedFormIds = new Set(myEntries.map((e) => String(e.form)));
    }

    const enriched = await Promise.all(
      forms.map(async (f) => {
        const check = await evaluateEligibilityAndWindow(f, student);
        return {
          ...f,
          eligibilityCheck: check,
          hasSubmitted: submittedFormIds.has(String(f._id)),
        };
      })
    );

    res.status(200).json(enriched);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getParticipationFormById = async (req, res) => {
  try {
    const form = await ParticipationForm.findById(req.params.id)
      .populate("eligibility.eligibleClasses", "grade section")
      .lean();
    if (!form) return res.status(404).json({ message: "Participation form not found." });

    if (form.audience === "Students Only" && !req.user) {
      return res.status(401).json({
        message: "Please login with your student account to access this form.",
        requiresLogin: true,
        title: form.title,
        category: form.category,
        posterUrl: form.posterUrl,
        logoUrl: form.logoUrl,
      });
    }

    const student = await resolveStudentContext(req);
    const check = await evaluateEligibilityAndWindow(form, student);
    let existingEntry = null;
    if (student) {
      existingEntry = await ParticipationEntry.findOne({
        form: form._id,
        student: student._id,
      }).lean();
    }

    const school = await School.findOne().select("name logo upiId address phone email").lean();

    res.status(200).json({
      form,
      eligibilityCheck: check,
      hasSubmitted: Boolean(existingEntry),
      existingEntry,
      schoolConfig: school || {},
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyParticipationEntries = async (req, res) => {
  try {
    const student = await resolveStudentContext(req);
    const filter = student ? { student: student._id } : { submittedBy: req.user._id };
    const entries = await ParticipationEntry.find(filter)
      .populate({
        path: "form",
        select: "title category eventDate eventTime venue lastDate posterUrl logoUrl feeAmount paymentRequired",
      })
      .sort({ createdAt: -1 });
    res.status(200).json(entries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createParticipationRazorpayOrder = async (req, res) => {
  try {
    const form = await ParticipationForm.findById(req.params.id);
    if (!form) return res.status(404).json({ message: "Form not found." });
    if (!form.paymentRequired || form.feeAmount <= 0) {
      return res.status(400).json({ message: "This participation form does not require payment." });
    }
    if (form.audience === "Students Only" && !req.user) {
      return res.status(401).json({ message: "Please authenticate as a student." });
    }

    const student = await resolveStudentContext(req);
    if (student) {
      const existing = await ParticipationEntry.findOne({ form: form._id, student: student._id });
      if (existing) {
        return res.status(400).json({ message: "You have already registered for this form." });
      }
    }

    const check = await evaluateEligibilityAndWindow(form, student);
    if (!check.eligible) {
      return res.status(400).json({ message: check.reason });
    }

    const { razorpay, key_id } = getRazorpayClient();
    const amountPaise = Math.round(Number(form.feeAmount) * 100);
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `part_${String(form._id).slice(-6)}_${Date.now()}`,
      notes: {
        formId: String(form._id),
        title: form.title,
      },
    });

    res.status(200).json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: key_id,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.generateParticipationUpiQr = async (req, res) => {
  try {
    const form = await ParticipationForm.findById(req.params.id).lean();
    if (!form) return res.status(404).json({ message: "Form not found." });
    if (!form.paymentRequired || form.feeAmount <= 0) {
      return res.status(400).json({ message: "Payment is not required for this form." });
    }

    const school = await School.findOne().select("name upiId").lean();
    const upiId = String(school?.upiId || "").trim();
    if (!upiId) {
      return res.status(400).json({
        message: "School Receiving UPI ID is not configured. Contact Management/Admission Cell.",
      });
    }

    const payeeName = encodeURIComponent(school?.name || "School");
    const note = encodeURIComponent(`${form.title}`.slice(0, 40));
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${payeeName}&am=${Number(
      form.feeAmount
    ).toFixed(2)}&cu=INR&tn=${note}`;
    const qrDataUrl = await QRCode.toDataURL(upiUri, { width: 280, margin: 1 });

    res.status(200).json({ qrDataUrl, upiUri, upiId, amount: form.feeAmount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.submitParticipationEntry = async (req, res) => {
  try {
    const form = await ParticipationForm.findById(req.params.id);
    if (!form) return res.status(404).json({ message: "Participation form not found." });

    if (form.audience === "Students Only" && !req.user) {
      return res.status(401).json({ message: "Please log in to submit this form." });
    }

    const student = await resolveStudentContext(req);
    if (student) {
      const existing = await ParticipationEntry.findOne({ form: form._id, student: student._id });
      if (existing) {
        return res.status(400).json({ message: "You have already registered for this event." });
      }
    }

    const check = await evaluateEligibilityAndWindow(form, student);
    if (!check.eligible) {
      return res.status(400).json({ message: check.reason });
    }

    const { sanitized, error: fieldError } = validateCustomResponses(
      form.customFields,
      req.body.customResponses || {}
    );
    if (fieldError) {
      return res.status(400).json({ message: fieldError });
    }

    const participantName = student
      ? student.name
      : String(req.body.participantName || "").trim();
    if (!participantName) {
      return res.status(400).json({ message: "Participant name is required." });
    }

    let teamMembers = [];
    if (form.participationMode === "Team") {
      teamMembers = Array.isArray(req.body.teamMembers)
        ? req.body.teamMembers
            .filter((m) => m && String(m.name || "").trim())
            .map((m) => ({
              name: String(m.name).trim(),
              rollOrClass: String(m.rollOrClass || "").trim(),
              phone: String(m.phone || "").trim(),
            }))
        : [];
      if (teamMembers.length < form.minTeamSize || teamMembers.length > form.maxTeamSize) {
        return res.status(400).json({
          message: `Team size must be between ${form.minTeamSize} and ${form.maxTeamSize} members.`,
        });
      }
    }

    let paymentRecord = {
      required: false,
      amount: 0,
      status: "Not Required",
      method: "Free",
    };

    if (form.paymentRequired && form.feeAmount > 0) {
      const method = req.body.paymentMethod;
      if (method === "Razorpay") {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
          return res.status(400).json({ message: "Incomplete Razorpay verification details." });
        }
        const { key_secret } = getRazorpayClient();
        const expectedSig = crypto
          .createHmac("sha256", key_secret)
          .update(`${razorpay_order_id}|${razorpay_payment_id}`)
          .digest("hex");
        const bufA = Buffer.from(expectedSig, "utf8");
        const bufB = Buffer.from(String(razorpay_signature), "utf8");
        if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
          return res.status(400).json({ message: "Invalid Razorpay payment signature." });
        }
        paymentRecord = {
          required: true,
          amount: form.feeAmount,
          status: "Paid",
          method: "Razorpay",
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          paidAt: new Date(),
        };
      } else if (method === "UPI_QR") {
        const utr = String(req.body.upiTransactionRef || "").trim();
        if (!utr || utr.length < 6) {
          return res.status(400).json({
            message: "Please enter a valid UPI Transaction ID / UTR reference (min 6 characters).",
          });
        }
        paymentRecord = {
          required: true,
          amount: form.feeAmount,
          status: "Pending",
          method: "UPI_QR",
          upiTransactionRef: utr,
        };
      } else {
        return res.status(400).json({ message: "Please complete the required payment to register." });
      }
    }

    const entry = await ParticipationEntry.create({
      form: form._id,
      student: student?._id || null,
      submittedBy: req.user?._id || null,
      participantName,
      participantEmail: student?.user?.email || String(req.body.participantEmail || "").trim(),
      participantPhone:
        student?.user?.phone ||
        student?.guardianPhone ||
        String(req.body.participantPhone || "").trim(),
      rollNum: student?.rollNum || "",
      className: student?.sClass
        ? `${student.sClass.grade}-${student.sClass.section}`
        : String(req.body.className || "").trim(),
      institutionName: String(req.body.institutionName || "").trim(),
      teamName: form.participationMode === "Team" ? String(req.body.teamName || "").trim() : "",
      teamMembers,
      customResponses: sanitized,
      payment: paymentRecord,
      approvalStatus: paymentRecord.status === "Paid" || !form.paymentRequired ? "Submitted" : "Submitted",
    });

    res.status(201).json(entry);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: "You have already registered for this form." });
    }
    res.status(500).json({ message: error.message });
  }
};
