const ACADEMIC_MONTHS = [
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
  "January",
  "February",
  "March",
];

const startOfDay = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/**
 * Compute late fee amount given late days and rule configuration.
 */
const calculateLateFeeAmount = (daysLate, config) => {
  if (!config?.enabled || daysLate <= 0 || Number(config.dailyAmount || 0) <= 0) {
    return { total: 0, baseTotal: 0, weeklyExtra: 0, monthlyExtra: 0 };
  }

  const baseDaily = Number(config.dailyAmount || 0);
  const baseTotal = daysLate * baseDaily;

  let weeklyExtra = 0;
  if (config.weeklyIncrement?.enabled && Number(config.weeklyIncrement.amount || 0) > 0) {
    const wAmt = Number(config.weeklyIncrement.amount);
    if (config.weeklyIncrement.mode === "flat_surcharge") {
      weeklyExtra = Math.floor(daysLate / 7) * wAmt;
    } else {
      for (let d = 1; d <= daysLate; d++) {
        weeklyExtra += Math.floor((d - 1) / 7) * wAmt;
      }
    }
  }

  let monthlyExtra = 0;
  if (config.monthlyIncrement?.enabled && Number(config.monthlyIncrement.amount || 0) > 0) {
    const mAmt = Number(config.monthlyIncrement.amount);
    if (config.monthlyIncrement.mode === "flat_surcharge") {
      monthlyExtra = Math.floor(daysLate / 30) * mAmt;
    } else {
      for (let d = 1; d <= daysLate; d++) {
        monthlyExtra += Math.floor((d - 1) / 30) * mAmt;
      }
    }
  }

  let total = baseTotal + weeklyExtra + monthlyExtra;
  const cap = Number(config.maxCapPerMonth || 0);
  if (cap > 0) {
    total = Math.min(total, cap);
  }

  return {
    total: Math.round(total),
    baseTotal: Math.round(baseTotal),
    weeklyExtra: Math.round(weeklyExtra),
    monthlyExtra: Math.round(monthlyExtra),
  };
};

/**
 * Apply or clear dynamic Late Fee charges on a Fee document according to School lateFeeConfig.
 * Returns true if the Fee document was modified and needs saving.
 */
const syncLateFeeOnRecord = (feeDoc, config, now = new Date()) => {
  if (!feeDoc || !Array.isArray(feeDoc.monthlyFees)) return false;

  const todayStart = startOfDay(now);
  const currentMonthIdx = (todayStart.getMonth() - 3 + 12) % 12;
  const sessionStartYear =
    todayStart.getMonth() >= 3 ? todayStart.getFullYear() : todayStart.getFullYear() - 1;

  const isEnabled = Boolean(config?.enabled) && Number(config?.dailyAmount || 0) > 0;
  const selectedCutoff = config?.cutoffDate ? startOfDay(config.cutoffDate) : null;
  const firstUnpaidIdx = feeDoc.monthlyFees.findIndex(
    (mf) => mf.status !== "Paid" && (mf.charges || []).some((c) => !c.isLateFee && c.status !== "Paid")
  );

  let changed = false;

  feeDoc.monthlyFees.forEach((m) => {
    const academicIdx = ACADEMIC_MONTHS.indexOf(m.month);
    const unpaidLateIdx = (m.charges || []).findIndex(
      (c) => c.isLateFee && c.status !== "Paid" && !c.isManuallyPaid
    );
    const hasLockedLateFee = (m.charges || []).some(
      (c) => c.isLateFee && (c.status === "Paid" || c.isManuallyPaid)
    );

    if (hasLockedLateFee || m.status === "Paid") {
      return;
    }

    let expectedAmount = 0;
    let description = "";

    const monthArrIndex = feeDoc.monthlyFees.indexOf(m);
    const hasCoreUnpaid = (m.charges || []).some((c) => !c.isLateFee && c.status !== "Paid");

    if (isEnabled && hasCoreUnpaid && academicIdx !== -1 && academicIdx <= currentMonthIdx) {
      let effectiveCutoff = null;

      if (config.cutoffMode === "monthly_day") {
        const calYear = academicIdx < 9 ? sessionStartYear : sessionStartYear + 1;
        const calMonth = (academicIdx + 3) % 12;
        const maxDayInMonth = new Date(calYear, calMonth + 1, 0).getDate();
        const dueDay = Math.min(Math.max(1, Number(config.dueDayOfMonth || 10)), maxDayInMonth);
        const monthCutoff = new Date(calYear, calMonth, dueDay);

        if (!config.applyToPastUnpaidMonths && selectedCutoff) {
          effectiveCutoff =
            monthCutoff.getTime() > selectedCutoff.getTime() ? monthCutoff : selectedCutoff;
        } else {
          effectiveCutoff = monthCutoff;
        }
      } else if (selectedCutoff) {
        const appliesToThisMonth =
          config.applyToPastUnpaidMonths || monthArrIndex === firstUnpaidIdx;
        if (appliesToThisMonth) {
          effectiveCutoff = selectedCutoff;
        }
      }

      if (effectiveCutoff && todayStart.getTime() > effectiveCutoff.getTime()) {
        const daysLate = Math.floor(
          (todayStart.getTime() - effectiveCutoff.getTime()) / 86400000
        );
        const { total, weeklyExtra, monthlyExtra } = calculateLateFeeAmount(daysLate, config);
        if (total > 0) {
          expectedAmount = total;
          const parts = [`${daysLate}d late @ ₹${config.dailyAmount}/day`];
          if (weeklyExtra > 0) parts.push(`+₹${weeklyExtra} weekly`);
          if (monthlyExtra > 0) parts.push(`+₹${monthlyExtra} monthly`);
          description = parts.join(" ");
        }
      }
    }

    if (expectedAmount > 0) {
      if (unpaidLateIdx !== -1) {
        const existing = m.charges[unpaidLateIdx];
        if (
          Number(existing.amount) !== expectedAmount ||
          existing.description !== description
        ) {
          existing.amount = expectedAmount;
          existing.description = description;
          changed = true;
        }
      } else {
        m.charges.push({
          name: "Late Fee",
          amount: expectedAmount,
          isLateFee: true,
          description,
        });
        changed = true;
      }
    } else if (unpaidLateIdx !== -1) {
      m.charges.splice(unpaidLateIdx, 1);
      changed = true;
    }
  });

  return changed;
};

module.exports = {
  calculateLateFeeAmount,
  syncLateFeeOnRecord,
};
