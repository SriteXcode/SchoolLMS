const Salary = require("../models/salarySchema");
const Teacher = require("../models/teacherSchema");

// Get all salaries (Admin)
exports.getAllSalaries = async (req, res) => {
  try {
    const salaries = await Salary.find().populate('staff').sort({ year: -1, month: -1 });
    res.status(200).json(salaries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get teacher salary history (Teacher / Admin)
exports.getTeacherSalaryHistory = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ user: req.user._id });
    const teacherId = teacher ? teacher._id : req.params.teacherId;

    const salaries = await Salary.find({ staff: teacherId }).sort({ year: -1, month: -1 });
    res.status(200).json(salaries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Add/Update salary record (Admin)
exports.addSalaryRecord = async (req, res) => {
  try {
    const { teacherId, staffId, staffModel = "Teacher", month, year, baseSalary, bonus, bonuses, deductions, paymentMethod, status } = req.body;
    const targetStaffId = staffId || teacherId;

    const bonusesTotal = bonus !== undefined
      ? Number(bonus || 0)
      : (bonuses || []).reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
    const deductionsTotal = (deductions || []).reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
    const totalAmount = Number(baseSalary) + bonusesTotal - deductionsTotal;

    const salary = await Salary.findOneAndUpdate(
        { staff: targetStaffId, staffModel, month, year },
        { 
            staff: targetStaffId,
            staffModel,
            baseSalary: Number(baseSalary), 
            bonus: bonusesTotal, 
            deductions, 
            totalAmount, 
            paymentMethod, 
            status,
            paymentDate: status === "Paid" ? new Date() : null
        },
        { upsert: true, new: true }
    );

    res.status(200).json({ message: "Salary record saved successfully", salary });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update status to Paid (Admin)
exports.markSalaryAsPaid = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod } = req.body;

    const salary = await Salary.findByIdAndUpdate(
      id,
      { 
        status: "Paid", 
        paymentDate: new Date(),
        paymentMethod 
      },
      { new: true }
    );

    res.status(200).json({ message: "Salary marked as paid", salary });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
