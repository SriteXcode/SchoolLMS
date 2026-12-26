const crypto = require("crypto");
const MockTest = require("../models/mockTestSchema");
const MockTestAttempt = require("../models/mockTestAttemptSchema");
const Student = require("../models/studentSchema");
const Achievement = require("../models/achievementSchema");

const normalizeQuestions = (questions = []) => {
  if (!Array.isArray(questions)) return { error: "Questions list is invalid." };
  const cleaned = [];

  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const qText = String(q?.questionText || "").trim();
    if (!qText) {
      return { error: `Question #${i + 1} is missing question text.` };
    }

    const qType = ["MCQ", "MultiSelect", "TrueFalse"].includes(q.questionType)
      ? q.questionType
      : "MCQ";

    const opts =
      qType === "TrueFalse"
        ? ["True", "False"]
        : (Array.isArray(q.options) ? q.options : [])
            .map((o) => String(o || "").trim())
            .filter(Boolean);

    if (opts.length < 2) {
      return { error: `Question #${i + 1} requires at least 2 options.` };
    }

    const correctIndices = [
      ...new Set(
        (Array.isArray(q.correctAnswers) ? q.correctAnswers : [])
          .map((idx) => Number(idx))
          .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < opts.length)
      ),
    ].sort((a, b) => a - b);

    if (correctIndices.length === 0) {
      return { error: `Question #${i + 1} must have at least one correct answer selected.` };
    }

    if (qType !== "MultiSelect" && correctIndices.length > 1) {
      correctIndices.length = 1;
    }

    cleaned.push({
      questionText: qText,
      questionImage: String(q.questionImage || "").trim(),
      questionType: qType,
      options: opts,
      correctAnswers: correctIndices,
      marks: Math.max(0.25, Number(q.marks) || 1),
      negativeMarks: Math.max(0, Number(q.negativeMarks) || 0),
      topic: String(q.topic || "General").trim() || "General",
      difficulty: ["Easy", "Medium", "Hard"].includes(q.difficulty) ? q.difficulty : "Medium",
      solution: String(q.solution || "").trim(),
    });
  }

  return { questions: cleaned };
};

const buildMockTestPayload = (body) => {
  const {
    title,
    category,
    subject,
    eligibleClasses,
    scheduledStart,
    scheduledEnd,
    durationMinutes,
    status,
    maxAttempts,
    resultPolicy,
    showLeaderboardToStudents,
    shuffleQuestions,
    shuffleOptions,
    passingPercentage,
    instructions,
    questions,
    certificateConfig,
    rewardTiers,
  } = body;

  if (!String(title || "").trim() || !String(subject || "").trim() || !scheduledStart) {
    return { error: "Test title, subject, and scheduled start time are required." };
  }

  const start = new Date(scheduledStart);
  if (Number.isNaN(start.getTime())) {
    return { error: "Invalid scheduled start date/time." };
  }

  let end = null;
  if (scheduledEnd) {
    end = new Date(scheduledEnd);
    if (Number.isNaN(end.getTime())) {
      return { error: "Invalid scheduled end date/time." };
    }
    if (end <= start) {
      return { error: "Closing time must be later than start time." };
    }
  }

  const { questions: normalizedQuestions, error: qError } = normalizeQuestions(questions);
  if (qError) return { error: qError };
  if (normalizedQuestions.length === 0) {
    return { error: "Please add at least 1 question before saving." };
  }

  const cleanedTiers = (Array.isArray(rewardTiers) ? rewardTiers : [])
    .filter((t) => t && String(t.rewardTitle || "").trim())
    .map((t) => {
      const rankFrom = Math.max(1, Number(t.rankFrom) || 1);
      const rankTo = Math.max(rankFrom, Number(t.rankTo) || rankFrom);
      return {
        rankFrom,
        rankTo,
        minPercentage: Math.min(100, Math.max(0, Number(t.minPercentage) || 0)),
        badge: String(t.badge || "Top Performer").trim(),
        rewardTitle: String(t.rewardTitle).trim(),
        prizeDetails: String(t.prizeDetails || "").trim(),
      };
    });

  return {
    payload: {
      title: String(title).trim(),
      category: ["Mock Test", "Quiz", "Practice"].includes(category) ? category : "Mock Test",
      subject: String(subject).trim(),
      eligibleClasses: Array.isArray(eligibleClasses) ? eligibleClasses.filter(Boolean) : [],
      scheduledStart: start,
      scheduledEnd: end,
      durationMinutes: Math.max(1, Number(durationMinutes) || 30),
      status: ["Draft", "Published", "Closed"].includes(status) ? status : "Published",
      maxAttempts: Math.max(0, Number(maxAttempts ?? 1)),
      resultPolicy: resultPolicy === "AfterWindow" ? "AfterWindow" : "Instant",
      showLeaderboardToStudents:
        showLeaderboardToStudents !== undefined ? Boolean(showLeaderboardToStudents) : true,
      shuffleQuestions: Boolean(shuffleQuestions),
      shuffleOptions: Boolean(shuffleOptions),
      passingPercentage: Math.min(100, Math.max(0, Number(passingPercentage ?? 40))),
      instructions: String(instructions || "").trim(),
      questions: normalizedQuestions,
      certificateConfig: {
        enabled: certificateConfig?.enabled !== false,
        title: String(certificateConfig?.title || "Certificate of Achievement").trim(),
        minPercentage: Math.min(100, Math.max(0, Number(certificateConfig?.minPercentage ?? 50))),
        authorityName: String(certificateConfig?.authorityName || "").trim(),
        authorityRole: String(
          certificateConfig?.authorityRole || "Controller of Examinations"
        ).trim(),
      },
      rewardTiers: cleanedTiers,
    },
  };
};

// Pure grading evaluator (deterministic & testable)
const evaluateAttemptAnswers = (mockTest, rawAnswers = []) => {
  const answerMap = new Map();
  (Array.isArray(rawAnswers) ? rawAnswers : []).forEach((a) => {
    if (a?.questionId) {
      const uniqueSelected = [
        ...new Set(
          (Array.isArray(a.selectedOptions) ? a.selectedOptions : [])
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 0)
        ),
      ].sort((a, b) => a - b);
      answerMap.set(String(a.questionId), uniqueSelected);
    }
  });

  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const topicStatsMap = {};
  const evaluatedAnswers = [];

  mockTest.questions.forEach((q) => {
    const qId = String(q._id);
    const qMarks = Number(q.marks) || 1;
    const qNeg = Number(q.negativeMarks) || 0;
    const topic = q.topic || "General";

    maxScore += qMarks;
    if (!topicStatsMap[topic]) {
      topicStatsMap[topic] = { topic, total: 0, correct: 0 };
    }
    topicStatsMap[topic].total += 1;

    const selected = answerMap.get(qId) || [];
    const expected = [...(q.correctAnswers || [])].map(Number).sort((a, b) => a - b);

    let isCorrect = false;
    let marksAwarded = 0;

    if (selected.length === 0) {
      unansweredCount += 1;
    } else {
      isCorrect =
        selected.length === expected.length &&
        selected.every((val, idx) => val === expected[idx]);
      if (isCorrect) {
        correctCount += 1;
        marksAwarded = qMarks;
        topicStatsMap[topic].correct += 1;
      } else {
        wrongCount += 1;
        marksAwarded = -qNeg;
      }
    }

    score += marksAwarded;
    evaluatedAnswers.push({
      questionId: q._id,
      selectedOptions: selected,
      isCorrect,
      marksAwarded,
    });
  });

  const clampedScore = Math.max(0, Number(score.toFixed(2)));
  const percentage =
    maxScore > 0 ? Number(((clampedScore / maxScore) * 100).toFixed(2)) : 0;
  const passed = percentage >= (Number(mockTest.passingPercentage) || 40);

  const topicBreakdown = Object.values(topicStatsMap).map((t) => ({
    topic: t.topic,
    total: t.total,
    correct: t.correct,
    accuracyPct: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
  }));

  return {
    evaluatedAnswers,
    score: clampedScore,
    maxScore: Number(maxScore.toFixed(2)),
    percentage,
    passed,
    correctCount,
    wrongCount,
    unansweredCount,
    topicBreakdown,
  };
};

const stripAnswersForStudent = (questions, questionOrder = null) => {
  const map = new Map(questions.map((q) => [String(q._id), q]));
  const ordered = Array.isArray(questionOrder) && questionOrder.length > 0
    ? questionOrder.map((id) => map.get(String(id))).filter(Boolean)
    : questions;

  return ordered.map((q) => ({
    _id: q._id,
    questionText: q.questionText,
    questionImage: q.questionImage,
    questionType: q.questionType,
    options: q.options,
    marks: q.marks,
    negativeMarks: q.negativeMarks,
    topic: q.topic,
    difficulty: q.difficulty,
  }));
};

const generateSerialNumber = () => {
  const yr = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `CERT-MT-${yr}-${suffix}`;
};

const canUnlockSolutions = (test) => {
  if (test.resultPolicy !== "AfterWindow") return true;
  if (test.status === "Closed") return true;
  if (!test.scheduledEnd) return true;
  return new Date() >= new Date(test.scheduledEnd);
};

// --- Staff Management Handlers ---

exports.createMockTest = async (req, res) => {
  try {
    const { payload, error } = buildMockTestPayload(req.body);
    if (error) return res.status(400).json({ message: error });

    const test = await MockTest.create({
      ...payload,
      createdBy: req.user._id,
      creatorRole: req.user.schoolCell !== "None" ? req.user.schoolCell : req.user.role,
    });
    const populated = await MockTest.findById(test._id).populate(
      "eligibleClasses",
      "grade section"
    );
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateMockTest = async (req, res) => {
  try {
    const { payload, error } = buildMockTestPayload(req.body);
    if (error) return res.status(400).json({ message: error });

    const updated = await MockTest.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate("eligibleClasses", "grade section");

    if (!updated) return res.status(404).json({ message: "Mock test not found." });
    res.status(200).json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteMockTest = async (req, res) => {
  try {
    const deleted = await MockTest.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Mock test not found." });
    await MockTestAttempt.deleteMany({ mockTest: req.params.id });
    res.status(200).json({ message: "Mock test and all attempts deleted." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAuthorMockTests = async (req, res) => {
  try {
    const tests = await MockTest.find()
      .populate("eligibleClasses", "grade section")
      .populate("createdBy", "name role")
      .sort({ createdAt: -1 })
      .lean();

    const statsAgg = await MockTestAttempt.aggregate([
      { $match: { status: { $in: ["Submitted", "AutoSubmitted"] } } },
      {
        $group: {
          _id: "$mockTest",
          attemptCount: { $sum: 1 },
          avgPct: { $avg: "$percentage" },
          maxScore: { $max: "$score" },
          certificatesIssued: { $sum: { $cond: ["$certificate.issued", 1, 0] } },
          rewardsDistributed: {
            $sum: { $cond: [{ $eq: ["$reward.status", "Distributed"] }, 1, 0] },
          },
        },
      },
    ]);

    const statMap = {};
    statsAgg.forEach((s) => {
      statMap[String(s._id)] = s;
    });

    const enriched = tests.map((t) => ({
      ...t,
      stats: statMap[String(t._id)] || {
        attemptCount: 0,
        avgPct: 0,
        maxScore: 0,
        certificatesIssued: 0,
        rewardsDistributed: 0,
      },
    }));

    res.status(200).json(enriched);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMockTestAnalytics = async (req, res) => {
  try {
    const test = await MockTest.findById(req.params.id)
      .populate("eligibleClasses", "grade section")
      .lean();
    if (!test) return res.status(404).json({ message: "Mock test not found." });

    const attempts = await MockTestAttempt.find({
      mockTest: test._id,
      status: { $in: ["Submitted", "AutoSubmitted"] },
    })
      .populate("student", "name rollNum profileImage")
      .populate("sClass", "grade section")
      .sort({ score: -1, timeTakenSeconds: 1, submittedAt: 1 })
      .lean();

    const questionStats = test.questions.map((q, index) => {
      const qId = String(q._id);
      let attempted = 0;
      let correct = 0;
      attempts.forEach((att) => {
        const ans = (att.answers || []).find((a) => String(a.questionId) === qId);
        if (ans && ans.selectedOptions?.length > 0) {
          attempted += 1;
          if (ans.isCorrect) correct += 1;
        }
      });
      return {
        index: index + 1,
        questionId: q._id,
        questionText: q.questionText,
        topic: q.topic,
        difficulty: q.difficulty,
        attempted,
        correct,
        accuracyPct: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
      };
    });

    const totalAttempts = attempts.length;
    const passedCount = attempts.filter((a) => a.passed).length;
    const avgPercentage =
      totalAttempts > 0
        ? Math.round(attempts.reduce((s, a) => s + (a.percentage || 0), 0) / totalAttempts)
        : 0;
    const highestScore = totalAttempts > 0 ? attempts[0].score : 0;

    const rankedAttempts = attempts.map((att, idx) => ({
      ...att,
      rank: idx + 1,
    }));

    res.status(200).json({
      test,
      summary: {
        totalAttempts,
        passedCount,
        passRate: totalAttempts > 0 ? Math.round((passedCount / totalAttempts) * 100) : 0,
        avgPercentage,
        highestScore,
      },
      questionStats,
      attempts: rankedAttempts,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateAttemptRewardOrCert = async (req, res) => {
  try {
    const attempt = await MockTestAttempt.findById(req.params.attemptId)
      .populate("student", "name rollNum")
      .populate("mockTest", "title subject certificateConfig");
    if (!attempt) return res.status(404).json({ message: "Attempt not found." });

    const { rewardStatus, rewardTitle, tierLabel, notes, issueCertificate, publishToWall } = req.body;

    if (issueCertificate === true && !attempt.certificate.issued) {
      attempt.certificate = {
        issued: true,
        serialNo: generateSerialNumber(),
        issuedAt: new Date(),
        title: attempt.mockTest?.certificateConfig?.title || "Certificate of Achievement",
      };
    }

    if (["None", "Pending", "Approved", "Distributed"].includes(rewardStatus)) {
      attempt.reward.status = rewardStatus;
      attempt.reward.eligible = rewardStatus !== "None";
      if (rewardStatus === "Distributed" && !attempt.reward.distributedAt) {
        attempt.reward.distributedAt = new Date();
      }
    }
    if (rewardTitle !== undefined) attempt.reward.rewardTitle = String(rewardTitle).trim();
    if (tierLabel !== undefined) attempt.reward.tierLabel = String(tierLabel).trim();
    if (notes !== undefined) attempt.reward.notes = String(notes).trim();

    if (publishToWall && !attempt.reward.publishedToWall) {
      await Achievement.create({
        title: `${attempt.student?.name || "Student"} — ${
          attempt.reward.rewardTitle || attempt.reward.tierLabel || "Top Scorer"
        }`,
        description: `Scored ${attempt.score}/${attempt.maxScore} (${attempt.percentage}%) in ${
          attempt.mockTest?.title || "Mock Test"
        } (${attempt.mockTest?.subject || ""}).`,
        type: "WallOfFame",
        date: new Date(),
      });
      attempt.reward.publishedToWall = true;
    }

    await attempt.save();
    res.status(200).json(attempt);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// --- Student Portal Handlers ---

exports.getStudentMockTests = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.user._id }).populate("sClass", "grade section");
    if (!student) return res.status(404).json({ message: "Student profile not found." });

    const studentClassId = student.sClass?._id;
    const tests = await MockTest.find({
      status: { $in: ["Published", "Closed"] },
      $or: [{ eligibleClasses: { $size: 0 } }, { eligibleClasses: studentClassId }],
    })
      .select("-questions.correctAnswers -questions.solution")
      .populate("eligibleClasses", "grade section")
      .sort({ scheduledStart: -1 })
      .lean();

    const myAttempts = await MockTestAttempt.find({ student: student._id })
      .sort({ createdAt: -1 })
      .lean();

    const attemptsByTest = {};
    myAttempts.forEach((a) => {
      const tid = String(a.mockTest);
      if (!attemptsByTest[tid]) attemptsByTest[tid] = [];
      attemptsByTest[tid].push(a);
    });

    const sanitizedTests = tests.map((t) => {
      const list = attemptsByTest[String(t._id)] || [];
      const inProgress = list.find((a) => a.status === "InProgress") || null;
      const completedCount = list.filter((a) => a.status !== "InProgress").length;
      const bestPct =
        completedCount > 0 ? Math.max(...list.map((a) => a.percentage || 0)) : null;

      return {
        _id: t._id,
        title: t.title,
        category: t.category,
        subject: t.subject,
        eligibleClasses: t.eligibleClasses,
        scheduledStart: t.scheduledStart,
        scheduledEnd: t.scheduledEnd,
        durationMinutes: t.durationMinutes,
        status: t.status,
        maxAttempts: t.maxAttempts,
        resultPolicy: t.resultPolicy,
        showLeaderboardToStudents: t.showLeaderboardToStudents,
        passingPercentage: t.passingPercentage,
        instructions: t.instructions,
        questionCount: (t.questions || []).length,
        totalMarks: (t.questions || []).reduce((acc, q) => acc + (Number(q.marks) || 1), 0),
        certificateConfig: t.certificateConfig,
        rewardTiers: t.rewardTiers,
        inProgressAttemptId: inProgress?._id || null,
        completedAttemptsCount: completedCount,
        bestPercentage: bestPct,
      };
    });

    const testLookup = new Map(tests.map((t) => [String(t._id), t]));
    const myHistory = myAttempts
      .filter((a) => a.status !== "InProgress")
      .map((a) => {
        const t = testLookup.get(String(a.mockTest));
        return {
          ...a,
          mockTestTitle: t?.title || "Mock Test",
          subject: t?.subject || "",
          category: t?.category || "",
          certificateConfig: t?.certificateConfig || {},
        };
      });

    res.status(200).json({ tests: sanitizedTests, history: myHistory });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.startMockTestAttempt = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) return res.status(404).json({ message: "Student profile not found." });

    const test = await MockTest.findById(req.params.id);
    if (!test || test.status !== "Published") {
      return res.status(404).json({ message: "Mock test is not available." });
    }

    if (
      test.eligibleClasses?.length > 0 &&
      !test.eligibleClasses.some((id) => String(id) === String(student.sClass))
    ) {
      return res.status(403).json({ message: "You are not enrolled in an eligible class for this test." });
    }

    const now = new Date();
    if (now < new Date(test.scheduledStart)) {
      return res.status(400).json({ message: "This test has not started yet." });
    }
    if (test.scheduledEnd && now > new Date(test.scheduledEnd)) {
      return res.status(400).json({ message: "The test window has already closed." });
    }

    // Resume an existing InProgress attempt if timer still has time left
    const activeAttempt = await MockTestAttempt.findOne({
      mockTest: test._id,
      student: student._id,
      status: "InProgress",
    });

    if (activeAttempt) {
      const elapsedSec = Math.floor((now - new Date(activeAttempt.startedAt)) / 1000);
      const totalDurationSec = test.durationMinutes * 60;
      const remainingSeconds = Math.max(0, totalDurationSec - elapsedSec);
      return res.status(200).json({
        attempt: activeAttempt,
        remainingSeconds,
        test: {
          _id: test._id,
          title: test.title,
          subject: test.subject,
          category: test.category,
          durationMinutes: test.durationMinutes,
          passingPercentage: test.passingPercentage,
          instructions: test.instructions,
          questions: stripAnswersForStudent(test.questions, activeAttempt.questionOrder),
        },
      });
    }

    const priorCount = await MockTestAttempt.countDocuments({
      mockTest: test._id,
      student: student._id,
      status: { $ne: "InProgress" },
    });

    if (test.maxAttempts > 0 && priorCount >= test.maxAttempts) {
      return res.status(400).json({
        message: `You have already used all ${test.maxAttempts} allowed attempt(s) for this test.`,
      });
    }

    let order = test.questions.map((q) => q._id);
    if (test.shuffleQuestions) {
      order = [...order].sort(() => Math.random() - 0.5);
    }

    const attempt = await MockTestAttempt.create({
      mockTest: test._id,
      student: student._id,
      sClass: student.sClass,
      attemptNumber: priorCount + 1,
      status: "InProgress",
      startedAt: now,
      questionOrder: order,
      answers: [],
    });

    res.status(201).json({
      attempt,
      remainingSeconds: test.durationMinutes * 60,
      test: {
        _id: test._id,
        title: test.title,
        subject: test.subject,
        category: test.category,
        durationMinutes: test.durationMinutes,
        passingPercentage: test.passingPercentage,
        instructions: test.instructions,
        questions: stripAnswersForStudent(test.questions, order),
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.saveAttemptProgress = async (req, res) => {
  try {
    const attempt = await MockTestAttempt.findById(req.params.attemptId);
    if (!attempt || attempt.status !== "InProgress") {
      return res.status(400).json({ message: "Attempt is not active." });
    }

    const student = await Student.findOne({ user: req.user._id });
    if (!student || String(attempt.student) !== String(student._id)) {
      return res.status(403).json({ message: "Unauthorized access to attempt." });
    }

    const rawAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
    attempt.answers = rawAnswers
      .filter((a) => a?.questionId)
      .map((a) => ({
        questionId: a.questionId,
        selectedOptions: Array.isArray(a.selectedOptions) ? a.selectedOptions.map(Number) : [],
      }));
    await attempt.save();
    res.status(200).json({ saved: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.submitMockTestAttempt = async (req, res) => {
  try {
    const attempt = await MockTestAttempt.findById(req.params.attemptId);
    if (!attempt) return res.status(404).json({ message: "Attempt not found." });

    const student = await Student.findOne({ user: req.user._id });
    if (!student || String(attempt.student) !== String(student._id)) {
      return res.status(403).json({ message: "Unauthorized submission." });
    }

    const test = await MockTest.findById(attempt.mockTest);
    if (!test) return res.status(404).json({ message: "Mock test not found." });

    if (attempt.status !== "InProgress") {
      return exports.getAttemptDetails(req, res);
    }

    const now = new Date();
    const maxSec = test.durationMinutes * 60;
    const elapsedSec = Math.max(1, Math.floor((now - new Date(attempt.startedAt)) / 1000));
    const isTimedOut = Boolean(req.body.autoSubmitted) || elapsedSec > maxSec;

    const {
      evaluatedAnswers,
      score,
      maxScore,
      percentage,
      passed,
      correctCount,
      wrongCount,
      unansweredCount,
      topicBreakdown,
    } = evaluateAttemptAnswers(test, req.body.answers);

    attempt.answers = evaluatedAnswers;
    attempt.score = score;
    attempt.maxScore = maxScore;
    attempt.percentage = percentage;
    attempt.passed = passed;
    attempt.correctCount = correctCount;
    attempt.wrongCount = wrongCount;
    attempt.unansweredCount = unansweredCount;
    attempt.topicBreakdown = topicBreakdown;
    attempt.submittedAt = now;
    attempt.timeTakenSeconds = Math.min(elapsedSec, maxSec);
    attempt.status = isTimedOut ? "AutoSubmitted" : "Submitted";

    // Auto-issue Certificate if threshold met
    if (
      test.certificateConfig?.enabled &&
      percentage >= (Number(test.certificateConfig.minPercentage) || 0)
    ) {
      attempt.certificate = {
        issued: true,
        serialNo: generateSerialNumber(),
        issuedAt: now,
        title: test.certificateConfig.title || "Certificate of Achievement",
      };
    }

    // Match percentage-based reward tier if configured (rank-based tiers finalized below)
    await attempt.save();

    // Compute rank & evaluate reward tiers against submitted attempts
    const allSubmitted = await MockTestAttempt.find({
      mockTest: test._id,
      status: { $in: ["Submitted", "AutoSubmitted"] },
    })
      .sort({ score: -1, timeTakenSeconds: 1, submittedAt: 1 })
      .select("_id score percentage");

    const rankIndex = allSubmitted.findIndex((a) => String(a._id) === String(attempt._id));
    const rank = rankIndex >= 0 ? rankIndex + 1 : 1;

    if (Array.isArray(test.rewardTiers) && test.rewardTiers.length > 0) {
      const matchedTier = test.rewardTiers.find(
        (tier) =>
          rank >= tier.rankFrom &&
          rank <= tier.rankTo &&
          percentage >= (tier.minPercentage || 0)
      );
      if (matchedTier) {
        attempt.reward = {
          eligible: true,
          tierLabel: matchedTier.badge,
          rewardTitle: matchedTier.rewardTitle,
          status: "Pending",
          notes: matchedTier.prizeDetails || "",
          publishedToWall: false,
        };
        await attempt.save();
      }
    }

    req.params.attemptId = attempt._id;
    return exports.getAttemptDetails(req, res);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAttemptDetails = async (req, res) => {
  try {
    const attempt = await MockTestAttempt.findById(req.params.attemptId)
      .populate("student", "name rollNum profileImage")
      .populate("sClass", "grade section")
      .lean();
    if (!attempt) return res.status(404).json({ message: "Attempt not found." });

    const test = await MockTest.findById(attempt.mockTest).lean();
    if (!test) return res.status(404).json({ message: "Mock test not found." });

    const isStudent = req.user.role === "Student";
    if (isStudent) {
      const student = await Student.findOne({ user: req.user._id }).select("_id");
      if (!student || String(attempt.student?._id || attempt.student) !== String(student._id)) {
        return res.status(403).json({ message: "Unauthorized." });
      }
    }

    const solutionsUnlocked = !isStudent || canUnlockSolutions(test);

    const allSubmitted = await MockTestAttempt.find({
      mockTest: test._id,
      status: { $in: ["Submitted", "AutoSubmitted"] },
    })
      .populate("student", "name rollNum")
      .populate("sClass", "grade section")
      .sort({ score: -1, timeTakenSeconds: 1, submittedAt: 1 })
      .lean();

    const rankIdx = allSubmitted.findIndex((a) => String(a._id) === String(attempt._id));
    const rank = rankIdx >= 0 ? rankIdx + 1 : null;

    const answerMap = new Map((attempt.answers || []).map((a) => [String(a.questionId), a]));
    const qMap = new Map(test.questions.map((q) => [String(q._id), q]));
    const orderedQs =
      attempt.questionOrder?.length > 0
        ? attempt.questionOrder.map((id) => qMap.get(String(id))).filter(Boolean)
        : test.questions;

    const questionReview = solutionsUnlocked
      ? orderedQs.map((q, idx) => {
          const ans = answerMap.get(String(q._id)) || {
            selectedOptions: [],
            isCorrect: false,
            marksAwarded: 0,
          };
          return {
            index: idx + 1,
            _id: q._id,
            questionText: q.questionText,
            questionImage: q.questionImage,
            questionType: q.questionType,
            options: q.options,
            correctAnswers: q.correctAnswers,
            selectedOptions: ans.selectedOptions || [],
            isCorrect: ans.isCorrect,
            marks: q.marks,
            negativeMarks: q.negativeMarks,
            marksAwarded: ans.marksAwarded,
            topic: q.topic,
            difficulty: q.difficulty,
            solution: q.solution,
          };
        })
      : [];

    const leaderboard =
      !isStudent || test.showLeaderboardToStudents
        ? allSubmitted.slice(0, 10).map((a, idx) => ({
            rank: idx + 1,
            studentName: a.student?.name || "Student",
            rollNum: a.student?.rollNum || "",
            className: a.sClass ? `${a.sClass.grade}-${a.sClass.section}` : "",
            score: a.score,
            maxScore: a.maxScore,
            percentage: a.percentage,
            timeTakenSeconds: a.timeTakenSeconds,
          }))
        : [];

    res.status(200).json({
      attempt,
      rank,
      totalParticipants: allSubmitted.length,
      solutionsUnlocked,
      test: {
        _id: test._id,
        title: test.title,
        subject: test.subject,
        category: test.category,
        durationMinutes: test.durationMinutes,
        passingPercentage: test.passingPercentage,
        resultPolicy: test.resultPolicy,
        scheduledEnd: test.scheduledEnd,
        certificateConfig: test.certificateConfig,
      },
      questionReview,
      leaderboard,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.evaluateAttemptAnswers = evaluateAttemptAnswers;
