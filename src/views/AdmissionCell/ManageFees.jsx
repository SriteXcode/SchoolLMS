'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import api from '@/lib/axios';
import { toast } from 'react-hot-toast';
import {
  Search,
  CreditCard,
  PlusCircle,
  ChevronRight,
  ArrowLeft,
  Calendar,
  User,
  IndianRupee,
  X,
  Download,
  AlertTriangle,
  Filter,
  CheckSquare,
  Square,
  ShieldAlert,
  TrendingUp,
  QrCode,
  Send,
  RefreshCw,
  Copy,
  CheckCircle2,
  BarChart3,
  LineChart as LineChartIcon,
  PieChart as PieChartIcon,
  Activity,
  Percent,
  ChevronDown,
  ChevronUp,
  Layers,
  Edit3,
  Trash2,
  Plus,
  Save,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import Pagination, { paginateItems } from '@/components/Pagination';
import DocumentHeader from '@/components/DocumentHeader';
import { printDocumentElement } from '@/utils/documentPrint';
import { loadRazorpayScript } from '@/utils/razorpay';

const ACADEMIC_MONTHS = [
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
  'January',
  'February',
  'March',
];

const ManageFees = () => {
  const [fees, setFees] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Filtering state
  const [minDue, setMinDue] = useState('');
  const [pendingMonth, setPendingMonth] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [analyticsMonth, setAnalyticsMonth] = useState('All');
  const [feesPage, setFeesPage] = useState(1);
  const [feesPageSize, setFeesPageSize] = useState(15);

  useEffect(() => {
    setFeesPage(1);
  }, [searchTerm, classFilter, statusFilter, analyticsMonth, minDue, pendingMonth]);
  const [chartType, setChartType] = useState('bar'); // 'bar' | 'area' | 'line' | 'pie'
  const [chartScope, setChartScope] = useState('monthly'); // 'monthly' | 'class' | 'classPct'
  const [showAnalyticsPanel, setShowAnalyticsPanel] = useState(true);

  // View State
  const [selectedFee, setSelectedFee] = useState(null);
  const [view, setView] = useState('list'); // 'list' | 'detail'
  const [viewReceipt, setViewReceipt] = useState(null);
  const [schoolConfig, setSchoolConfig] = useState(null);

  // Modal State
  const [activeModal, setActiveModal] = useState(null); // 'payment' | 'charge' | 'bulk' | 'confirm-bulk'
  const [bulkAction, setBulkAction] = useState(null); // 'mark-defaulter' | 'mark-regular'
  const [targetMonth, setTargetMonth] = useState('');
  const [selectedCharges, setSelectedCharges] = useState([]);
  const [formData, setFormData] = useState({
    amount: '',
    paymentMethod: 'Cash',
    remarks: '',
    chargeName: '',
    chargeDescription: '',
  });

  const [bulkData, setBulkData] = useState({
    type: 'all',
    targetIds: [],
    month: 'April',
    name: '',
    amount: '',
    description: '',
  });

  // Admission UPI Request & QR State
  const [upiSubMode, setUpiSubMode] = useState('collect'); // 'collect' | 'qr'
  const [customerUpiId, setCustomerUpiId] = useState('');
  const [schoolUpiId, setSchoolUpiId] = useState('');
  const [upiActionLoading, setUpiActionLoading] = useState(false);
  const [upiGenerated, setUpiGenerated] = useState(null);

  // Class Fixed Fee Structure CRUD State (Admin CRUD in Admission Cell)
  const user = JSON.parse(safeStorage.getItem('user')) || {};
  const isAdmin = user.role === 'Admin';
  const [savingClassFee, setSavingClassFee] = useState(false);
  const [classFeeForm, setClassFeeForm] = useState({
    classId: '',
    baseMonthlyFee: 5000,
    admissionFee: 0,
    extraCharges: [],
    syncExistingStudents: true,
  });

  // Admin Late Fee Rule Configuration State
  const [savingLateFee, setSavingLateFee] = useState(false);
  const [lateFeeForm, setLateFeeForm] = useState({
    enabled: false,
    cutoffMode: 'specific_date',
    cutoffDate: new Date().toISOString().split('T')[0],
    dueDayOfMonth: 10,
    dailyAmount: 50,
    weeklyIncrement: { enabled: false, amount: 20, mode: 'per_day_step' },
    monthlyIncrement: { enabled: false, amount: 100, mode: 'per_day_step' },
    maxCapPerMonth: 0,
    applyToPastUnpaidMonths: false,
  });

  const months = ACADEMIC_MONTHS;

  const fetchFees = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (minDue) params.append('minDue', minDue);
      if (pendingMonth) params.append('pendingMonth', pendingMonth);

      const res = await api.get(`/fee/all?${params.toString()}`);
      setFees(res.data);
      setSelectedFee((prev) => {
        if (!prev) return null;
        return res.data.find((f) => f._id === prev._id) || prev;
      });
    } catch {
      toast.error('Failed to fetch fee records');
    } finally {
      setLoading(false);
    }
  }, [minDue, pendingMonth]);

  useEffect(() => {
    fetchFees();
  }, [fetchFees]);

  const fetchClassesAndConfig = useCallback(async () => {
    const [classRes, configRes] = await Promise.allSettled([
      api.get('/class/getall'),
      api.get('/management/school/config'),
    ]);
    if (classRes.status === 'fulfilled') setClasses(classRes.value.data || []);
    if (configRes.status === 'fulfilled') {
      setSchoolConfig(configRes.value.data || null);
      if (configRes.value.data?.upiId) {
        setSchoolUpiId(configRes.value.data.upiId);
      }
      const lf = configRes.value.data?.lateFeeConfig;
      if (lf) {
        setLateFeeForm({
          enabled: Boolean(lf.enabled),
          cutoffMode: lf.cutoffMode || 'specific_date',
          cutoffDate: lf.cutoffDate
            ? new Date(lf.cutoffDate).toISOString().split('T')[0]
            : new Date().toISOString().split('T')[0],
          dueDayOfMonth: lf.dueDayOfMonth || 10,
          dailyAmount: lf.dailyAmount ?? 50,
          weeklyIncrement: {
            enabled: Boolean(lf.weeklyIncrement?.enabled),
            amount: lf.weeklyIncrement?.amount ?? 20,
            mode: lf.weeklyIncrement?.mode || 'per_day_step',
          },
          monthlyIncrement: {
            enabled: Boolean(lf.monthlyIncrement?.enabled),
            amount: lf.monthlyIncrement?.amount ?? 100,
            mode: lf.monthlyIncrement?.mode || 'per_day_step',
          },
          maxCapPerMonth: lf.maxCapPerMonth ?? 0,
          applyToPastUnpaidMonths: Boolean(lf.applyToPastUnpaidMonths),
        });
      }
    }
  }, []);

  useEffect(() => {
    fetchClassesAndConfig();
  }, [fetchClassesAndConfig]);

  const loadClassIntoFeeForm = (cls) => {
    if (!cls) return;
    setClassFeeForm({
      classId: cls._id,
      baseMonthlyFee: cls.feeStructure?.baseMonthlyFee ?? 5000,
      admissionFee: cls.feeStructure?.admissionFee ?? 0,
      extraCharges: (cls.feeStructure?.extraCharges || []).map((c) => ({
        name: c.name || '',
        amount: c.amount ?? 0,
        frequency: c.frequency || 'annual',
        month: c.month || 'April',
        description: c.description || '',
      })),
      syncExistingStudents: true,
    });
  };

  const openClassFeeModal = (cls = null) => {
    if (cls) {
      loadClassIntoFeeForm(cls);
    } else if (classes.length > 0) {
      const unconfigured = classes.find((c) => !c.feeStructure?.isConfigured) || classes[0];
      loadClassIntoFeeForm(unconfigured);
    }
    setActiveModal('class-fee-crud');
  };

  const handleSaveClassFeeStructure = async (e) => {
    e.preventDefault();
    if (!classFeeForm.classId) return toast.error('Select a target class');
    setSavingClassFee(true);
    try {
      const res = await api.put(`/class/fee-structure/${classFeeForm.classId}`, {
        baseMonthlyFee: Number(classFeeForm.baseMonthlyFee || 0),
        admissionFee: Number(classFeeForm.admissionFee || 0),
        extraCharges: classFeeForm.extraCharges.filter((c) => String(c.name || '').trim()),
        syncExistingStudents: Boolean(classFeeForm.syncExistingStudents),
      });
      toast.success(res.data?.message || 'Class fixed fee structure saved!');
      await fetchClassesAndConfig();
      await fetchFees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save class fee structure');
    } finally {
      setSavingClassFee(false);
    }
  };

  const handleDeleteClassFeeStructure = async (cls) => {
    if (
      !window.confirm(
        `Delete fixed fee structure for Grade ${cls.grade}-${cls.section}? Existing student ledgers remain intact.`
      )
    ) {
      return;
    }
    setSavingClassFee(true);
    try {
      const res = await api.delete(`/class/fee-structure/${cls._id}`);
      toast.success(res.data?.message || 'Fixed fee structure deleted');
      await fetchClassesAndConfig();
      if (classFeeForm.classId === cls._id) {
        setClassFeeForm((prev) => ({
          ...prev,
          baseMonthlyFee: 5000,
          admissionFee: 0,
          extraCharges: [],
        }));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete class fee structure');
    } finally {
      setSavingClassFee(false);
    }
  };

  const handleSaveLateFeeConfig = async (e) => {
    e.preventDefault();
    setSavingLateFee(true);
    try {
      const res = await api.put('/fee/late-fee/config', lateFeeForm);
      toast.success(res.data?.message || 'Late fee rules saved & synced!');
      await fetchClassesAndConfig();
      await fetchFees();
      closeModal();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save late fee rules');
    } finally {
      setSavingLateFee(false);
    }
  };

  const handleRecalculateLateFees = async () => {
    setSavingLateFee(true);
    try {
      const res = await api.post('/fee/late-fee/apply');
      toast.success(res.data?.message || 'Late fees recalculated!');
      await fetchFees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Recalculation failed');
    } finally {
      setSavingLateFee(false);
    }
  };

  const previewLateFee = (daysLate) => {
    if (daysLate <= 0 || Number(lateFeeForm.dailyAmount || 0) <= 0) {
      return { total: 0, rawTotal: 0, baseTotal: 0, weeklyExtra: 0, monthlyExtra: 0, isCapped: false };
    }
    const baseTotal = daysLate * Number(lateFeeForm.dailyAmount || 0);
    let weeklyExtra = 0;
    if (lateFeeForm.weeklyIncrement?.enabled && Number(lateFeeForm.weeklyIncrement.amount || 0) > 0) {
      const wAmt = Number(lateFeeForm.weeklyIncrement.amount);
      if (lateFeeForm.weeklyIncrement.mode === 'flat_surcharge') {
        weeklyExtra = Math.floor(daysLate / 7) * wAmt;
      } else {
        for (let d = 1; d <= daysLate; d += 1) {
          weeklyExtra += Math.floor((d - 1) / 7) * wAmt;
        }
      }
    }
    let monthlyExtra = 0;
    if (lateFeeForm.monthlyIncrement?.enabled && Number(lateFeeForm.monthlyIncrement.amount || 0) > 0) {
      const mAmt = Number(lateFeeForm.monthlyIncrement.amount);
      if (lateFeeForm.monthlyIncrement.mode === 'flat_surcharge') {
        monthlyExtra = Math.floor(daysLate / 30) * mAmt;
      } else {
        for (let d = 1; d <= daysLate; d += 1) {
          monthlyExtra += Math.floor((d - 1) / 30) * mAmt;
        }
      }
    }
    const rawTotal = Math.round(baseTotal + weeklyExtra + monthlyExtra);
    const cap = Number(lateFeeForm.maxCapPerMonth || 0);
    const isCapped = cap > 0 && rawTotal > cap;
    const total = isCapped ? Math.round(cap) : rawTotal;
    return {
      total,
      rawTotal,
      baseTotal: Math.round(baseTotal),
      weeklyExtra: Math.round(weeklyExtra),
      monthlyExtra: Math.round(monthlyExtra),
      isCapped,
    };
  };

  const printReceipt = () => {
    printDocumentElement(
      'fee-receipt-content',
      `Fee-Receipt-${selectedFee?.student?.rollNum || viewReceipt?._id?.slice(-6) || 'REC'}`
    );
  };

  const closeModal = () => {
    setActiveModal(null);
    setSelectedCharges([]);
    setFormData({
      amount: '',
      paymentMethod: 'Cash',
      remarks: '',
      chargeName: '',
      chargeDescription: '',
    });
    setBulkData({
      type: 'all',
      targetIds: [],
      month: 'April',
      name: '',
      amount: '',
      description: '',
    });
    setCustomerUpiId('');
    setUpiGenerated(null);
    setUpiSubMode('collect');
  };

  const handleSendUpiRequest = async () => {
    const amountNum = Number(formData.amount);
    if (!amountNum || amountNum <= 0) {
      return toast.error('Enter a valid amount first.');
    }
    if (!customerUpiId.trim()) {
      return toast.error('Enter the payer UPI ID (e.g. name@okicici).');
    }

    setUpiActionLoading(true);
    try {
      const res = await api.post('/fee/upi/request', {
        studentId: selectedFee.student._id,
        month: targetMonth,
        amount: amountNum,
        upiId: customerUpiId.trim(),
        selectedCharges,
        remarks: formData.remarks,
      });
      setUpiGenerated(res.data);
      setFormData((prev) => ({
        ...prev,
        remarks: prev.remarks || `UPI Request ${res.data.request?.requestId} (${customerUpiId.trim()})`,
      }));
      if (res.data.collectDispatched) {
        toast.success(res.data.message || 'UPI collect request sent to payer app!');
      } else {
        toast(res.data.collectNote || 'Order created — complete via Razorpay UPI Checkout below.');
      }
      fetchFees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send UPI request');
    } finally {
      setUpiActionLoading(false);
    }
  };

  const handleGenerateUpiQr = async () => {
    const amountNum = Number(formData.amount);
    if (!amountNum || amountNum <= 0) {
      return toast.error('Enter a valid amount first.');
    }

    setUpiActionLoading(true);
    try {
      const res = await api.post('/fee/upi/qr', {
        studentId: selectedFee.student._id,
        month: targetMonth,
        amount: amountNum,
        schoolUpiId: schoolUpiId.trim(),
        selectedCharges,
      });
      setUpiGenerated(res.data);
      if (res.data.schoolUpiId) {
        setSchoolUpiId(res.data.schoolUpiId);
      }
      setFormData((prev) => ({
        ...prev,
        remarks: prev.remarks || `UPI QR ${res.data.request?.requestId}`,
      }));
      toast.success(res.data.message || 'UPI QR Code generated!');
      fetchFees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate UPI QR');
    } finally {
      setUpiActionLoading(false);
    }
  };

  const handleCheckUpiStatus = async (reqId) => {
    const requestId = reqId || upiGenerated?.request?.requestId;
    if (!requestId) return;
    setUpiActionLoading(true);
    try {
      const res = await api.post('/fee/upi/check-status', {
        studentId: selectedFee.student._id,
        requestId,
      });
      if (res.data.status === 'Paid') {
        toast.success(res.data.message || 'UPI payment verified!');
        closeModal();
        fetchFees();
      } else {
        toast(res.data.message || 'Payment still pending on Razorpay');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Status check failed');
    } finally {
      setUpiActionLoading(false);
    }
  };

  const handleDeskRazorpayUpiCheckout = async () => {
    const amountNum = Number(formData.amount);
    if (!amountNum || amountNum <= 0) {
      return toast.error('Enter a valid payment amount.');
    }

    setUpiActionLoading(true);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        toast.error('Failed to load Razorpay Checkout SDK.');
        setUpiActionLoading(false);
        return;
      }

      let orderData = upiGenerated?.request?.razorpayOrderId
        ? {
            orderId: upiGenerated.request.razorpayOrderId,
            amount: Math.round(amountNum * 100),
            currency: 'INR',
            keyId: upiGenerated.keyId,
            student: upiGenerated.student,
          }
        : null;

      if (!orderData?.orderId || !orderData?.keyId) {
        const orderRes = await api.post('/fee/razorpay/create-order', {
          studentId: selectedFee.student._id,
          month: targetMonth,
          amount: amountNum,
          selectedCharges,
          paymentScope: 'month',
        });
        orderData = orderRes.data;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: schoolConfig?.name || 'School Management System',
        description: `${selectedFee.student.name} — ${targetMonth} Fee`,
        order_id: orderData.orderId,
        prefill: {
          name: orderData.student?.name || selectedFee.student.name,
          email: orderData.student?.email || '',
          contact: orderData.student?.phone || '',
          ...(customerUpiId.trim() ? { vpa: customerUpiId.trim(), method: 'upi' } : { method: 'upi' }),
        },
        theme: { color: '#1A6EC4' },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/fee/razorpay/verify', {
              studentId: selectedFee.student._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              month: targetMonth,
              selectedCharges,
              paymentMethod: 'UPI',
              upiId: customerUpiId.trim(),
              requestId: upiGenerated?.request?.requestId || '',
            });
            toast.success(verifyRes.data?.message || 'UPI payment verified!');
            closeModal();
            fetchFees();
          } catch (err) {
            toast.error(err.response?.data?.message || 'Payment verification failed');
          } finally {
            setUpiActionLoading(false);
          }
        },
        modal: {
          ondismiss: () => setUpiActionLoading(false),
        },
      });
      rzp.on('payment.failed', (resp) => {
        toast.error(resp.error?.description || 'Razorpay UPI payment failed');
        setUpiActionLoading(false);
      });
      rzp.open();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not launch Razorpay UPI');
      setUpiActionLoading(false);
    }
  };

  const handleBulkDefaulter = async () => {
    if (selectedIds.length === 0) return;
    const isDefaulter = bulkAction === 'mark-defaulter';
    setLoading(true);
    try {
      await api.post('/fee/bulk-defaulter', {
        studentIds: selectedIds,
        isDefaulter,
        defaulterNote: isDefaulter ? 'Bulk marked by Admission Cell' : '',
      });
      toast.success(`Successfully updated ${selectedIds.length} students`);
      setSelectedIds([]);
      fetchFees();
      closeModal();
    } catch {
      toast.error('Bulk update failed');
    } finally {
      setLoading(false);
    }
  };

  const getFeeMonthMetrics = useCallback((fee, month) => {
    const monthly = fee?.monthlyFees || [];
    if (!month || month === 'All') {
      const expected = monthly.reduce(
        (sum, m) => sum + (m.charges || []).reduce((s, c) => s + Number(c.amount || 0), 0),
        0
      );
      const submitted = Number(fee?.totalPaid || 0);
      return {
        expected,
        submitted,
        remaining: Math.max(0, expected - submitted),
      };
    }
    const m = monthly.find((item) => item.month === month);
    const expected = (m?.charges || []).reduce((s, c) => s + Number(c.amount || 0), 0);
    const submitted = Number(m?.paidAmount || 0);
    return {
      expected,
      submitted,
      remaining: Math.max(0, expected - submitted),
    };
  }, []);

  const analytics = useMemo(() => {
    const matchesClass = (fee) => {
      if (classFilter === 'All') return true;
      if (classFilter === 'Unassigned') return !fee.student?.sClass;
      return fee.student?.sClass?._id === classFilter || fee.student?.sClass === classFilter;
    };

    const classScopedFees = fees.filter(matchesClass);

    const monthlyComparisonData = months.map((m) => {
      let expected = 0;
      let submitted = 0;
      classScopedFees.forEach((f) => {
        const metrics = getFeeMonthMetrics(f, m);
        expected += metrics.expected;
        submitted += metrics.submitted;
      });
      const remaining = Math.max(0, expected - submitted);
      const submissionPct = expected > 0 ? Math.round((submitted / expected) * 100) : 0;
      return {
        name: m.slice(0, 3),
        month: m,
        expected,
        submitted,
        remaining,
        submissionPct,
      };
    });

    const classMap = new Map();
    classes.forEach((cls) => {
      classMap.set(cls._id, {
        classId: cls._id,
        name: `${cls.grade}-${cls.section}`,
        grade: cls.grade,
        students: 0,
        expected: 0,
        submitted: 0,
        remaining: 0,
      });
    });

    fees.forEach((f) => {
      const cls = f.student?.sClass;
      const key = cls?._id || 'Unassigned';
      if (!classMap.has(key)) {
        classMap.set(key, {
          classId: key,
          name: cls ? `${cls.grade}-${cls.section}` : 'Unassigned',
          grade: cls?.grade || 'ZZZ',
          students: 0,
          expected: 0,
          submitted: 0,
          remaining: 0,
        });
      }
      const bucket = classMap.get(key);
      const metrics = getFeeMonthMetrics(f, analyticsMonth);
      bucket.students += 1;
      bucket.expected += metrics.expected;
      bucket.submitted += metrics.submitted;
    });

    const classSubmissionData = Array.from(classMap.values())
      .filter((c) => c.students > 0 || c.expected > 0)
      .map((c) => {
        const remaining = Math.max(0, c.expected - c.submitted);
        const submissionPct = c.expected > 0 ? Math.round((c.submitted / c.expected) * 100) : 0;
        return {
          ...c,
          remaining,
          submissionPct,
        };
      });

    let scopedExpected = 0;
    let scopedSubmitted = 0;
    classScopedFees.forEach((f) => {
      const metrics = getFeeMonthMetrics(f, analyticsMonth);
      scopedExpected += metrics.expected;
      scopedSubmitted += metrics.submitted;
    });
    const scopedRemaining = Math.max(0, scopedExpected - scopedSubmitted);
    const scopedPct = scopedExpected > 0 ? Math.round((scopedSubmitted / scopedExpected) * 100) : 0;

    return {
      monthlyComparisonData,
      classSubmissionData,
      summary: {
        expected: scopedExpected,
        submitted: scopedSubmitted,
        remaining: scopedRemaining,
        submissionPct: scopedPct,
        studentCount: classScopedFees.length,
      },
      pieSplitData: [
        { name: 'Submitted Fee', value: scopedSubmitted, color: '#26BFA3' },
        { name: 'Remaining Fee', value: scopedRemaining, color: '#FF6080' },
      ],
    };
  }, [fees, classes, classFilter, analyticsMonth, months, getFeeMonthMetrics]);

  const filteredFees = fees.filter((f) => {
    const matchesSearch =
      f.student?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.student?.rollNum?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesClass =
      classFilter === 'All' ||
      (classFilter === 'Unassigned'
        ? !f.student?.sClass
        : f.student?.sClass?._id === classFilter || f.student?.sClass === classFilter);

    const monthMetrics = getFeeMonthMetrics(f, analyticsMonth);
    const derivedStatus =
      analyticsMonth === 'All'
        ? f.totalDue <= 0
          ? 'Cleared'
          : f.totalPaid > 0
          ? 'Partial'
          : 'Pending'
        : monthMetrics.remaining <= 0
        ? 'Cleared'
        : monthMetrics.submitted > 0
        ? 'Partial'
        : 'Pending';

    const matchesStatus =
      statusFilter === 'All' ||
      (statusFilter === 'Defaulter' ? f.isDefaulter : derivedStatus === statusFilter);

    return matchesSearch && matchesClass && matchesStatus;
  });

  const paginatedFees = paginateItems(filteredFees, feesPage, feesPageSize);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredFees.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredFees.map((f) => f.student?._id).filter(Boolean));
    }
  };

  const toggleSelect = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((i) => i !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const toggleCharge = (charge) => {
    const isSelected = selectedCharges.includes(charge._id);
    if (isSelected) {
      setSelectedCharges(selectedCharges.filter((id) => id !== charge._id));
      setFormData((prev) => ({
        ...prev,
        amount: Math.max(0, (Number(prev.amount) || 0) - charge.amount),
      }));
    } else {
      setSelectedCharges([...selectedCharges, charge._id]);
      setFormData((prev) => ({
        ...prev,
        amount: (Number(prev.amount) || 0) + charge.amount,
      }));
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/fee/update/${selectedFee.student._id}`, {
        month: targetMonth,
        amount: formData.amount,
        paymentMethod: formData.paymentMethod,
        remarks: formData.remarks,
        selectedCharges,
      });
      toast.success(`Payment recorded for ${targetMonth}`);
      closeModal();
      fetchFees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Payment failed');
    }
  };

  const handleAddCharge = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/fee/apply-charges/${selectedFee.student._id}`, {
        month: targetMonth,
        name: formData.chargeName,
        amount: formData.amount,
        description: formData.chargeDescription,
      });
      toast.success(`Extra charge applied to ${targetMonth}`);
      closeModal();
      fetchFees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to apply charge');
    }
  };

  const handleBulkApply = async (e) => {
    e.preventDefault();
    try {
      await api.post('/fee/bulk-apply', bulkData);
      toast.success('Bulk charges applied successfully');
      closeModal();
      fetchFees();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Bulk apply failed');
    }
  };

  const handleToggleDefaulter = async (studentId, currentStatus) => {
    try {
      await api.patch(`/fee/defaulter/${studentId}`, {
        isDefaulter: !currentStatus,
        defaulterNote: !currentStatus ? 'Marked by Admission Cell' : '',
      });
      toast.success(
        `Student ${!currentStatus ? 'marked as Defaulter' : 'removed from Defaulters'}`
      );
      fetchFees();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const downloadCSV = () => {
    const headers = [
      'Student Name',
      'Roll Number',
      'Class',
      'Total Paid',
      'Total Due (Now)',
      'Yearly Remaining',
      'Status',
      'Is Defaulter',
    ];
    const rows = filteredFees.map((f) => [
      f.student?.name,
      f.student?.rollNum,
      `${f.student?.sClass?.grade}-${f.student?.sClass?.section}`,
      f.totalPaid,
      f.totalDue,
      f.totalYearlyDue,
      f.totalDue <= 0 ? 'Cleared' : 'Pending',
      f.isDefaulter ? 'YES' : 'NO',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      headers.join(',') +
      '\n' +
      rows.map((e) => e.join(',')).join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `student_fees_${new Date().toLocaleDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading && view === 'list' && !minDue && !pendingMonth && selectedIds.length === 0) {
    return <Loader text="Synchronizing Financial Ledgers..." />;
  }

  const defaulterCount = fees.filter((f) => f.isDefaulter).length;
  const activeScopeLabel =
    analyticsMonth === 'All' ? 'Full Session' : `${analyticsMonth} Month`;
  const activeClassLabel =
    classFilter === 'All'
      ? 'All Classes'
      : classFilter === 'Unassigned'
      ? 'Unassigned'
      : (() => {
          const c = classes.find((cls) => cls._id === classFilter);
          return c ? `Grade ${c.grade}-${c.section}` : 'Selected Class';
        })();

  return (
    <div className="space-y-5 pb-12">
      {/* Top 4-Card CampusGrid KPI Strip */}
      {view === 'list' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title={`Submitted (${activeScopeLabel})`}
            value={`₹${analytics.summary.submitted.toLocaleString()}`}
            subtitle={`${activeClassLabel} • ${analytics.summary.studentCount} Ledgers`}
            icon={CreditCard}
          />
          <KpiGradientCard
            variant="coral"
            title={`Remaining (${activeScopeLabel})`}
            value={`₹${analytics.summary.remaining.toLocaleString()}`}
            subtitle={`${defaulterCount} Defaulter(s) Flagged`}
            icon={AlertTriangle}
          />
          <KpiGradientCard
            variant="royal"
            title={`EXPECTED: ₹${analytics.summary.expected.toLocaleString()}`}
            description={`Filtered for ${activeScopeLabel} across ${activeClassLabel}. Compare monthly & class submission below.`}
            icon={TrendingUp}
          />
          <KpiGradientCard
            variant="amber"
            title={`Submission Rate : ${analytics.summary.submissionPct}%`}
            chartPoints={[
              Number((analytics.monthlyComparisonData[0]?.submissionPct || 0) / 10).toFixed(1),
              Number((analytics.monthlyComparisonData[3]?.submissionPct || 0) / 10).toFixed(1),
              Number((analytics.monthlyComparisonData[6]?.submissionPct || 0) / 10).toFixed(1),
              Number((analytics.summary.submissionPct || 0) / 10).toFixed(1),
            ]}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiGradientCard
            variant="teal"
            title="Total Paid"
            value={`₹${selectedFee?.totalPaid || 0}`}
            subtitle={`${(selectedFee?.transactions || []).length} Recorded Payment(s)`}
            icon={CreditCard}
          />
          <KpiGradientCard
            variant="coral"
            title="Current Due"
            value={`₹${selectedFee?.totalDue || 0}`}
            subtitle={`Yearly Balance: ₹${selectedFee?.totalYearlyDue || 0}`}
            icon={AlertTriangle}
          />
          <KpiGradientCard
            variant="royal"
            title={selectedFee?.student?.name || 'Student Ledger'}
            description={`Roll #${selectedFee?.student?.rollNum || ''} • Grade ${
              selectedFee?.student?.sClass?.grade || ''
            }-${selectedFee?.student?.sClass?.section || ''}`}
            subtitle={`Base Monthly: ₹${selectedFee?.baseMonthlyFee || 0}`}
            icon={User}
          />
          <KpiGradientCard
            variant="amber"
            title="Months Cleared"
            value={`${
              (selectedFee?.monthlyFees || []).filter((m) => m.status === 'Paid').length
            } / ${(selectedFee?.monthlyFees || []).length}`}
            subtitle={selectedFee?.isDefaulter ? 'Flagged as Defaulter' : 'Regular Standing'}
            icon={Calendar}
          />
        </div>
      )}

      {/* Bulk Action Sticky Bar */}
      {selectedIds.length > 0 && view === 'list' && (
        <div className="bg-[#0A4A8F] text-white px-5 py-3 rounded-md flex flex-col sm:flex-row justify-between items-center gap-3 shadow-md sticky top-16 z-30">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 bg-[#F2A900] text-white rounded text-[13px] font-bold">
              {selectedIds.length}
            </span>
            <span className="text-[13px] font-semibold">Students Selected</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setBulkAction('mark-defaulter');
                setActiveModal('confirm-bulk');
              }}
              className="px-3.5 py-1.5 bg-[#FF6080] hover:bg-[#F74E6F] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert size={13} /> Mark Defaulters
            </button>
            <button
              onClick={() => {
                setBulkAction('mark-regular');
                setActiveModal('confirm-bulk');
              }}
              className="px-3.5 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <User size={13} /> Mark Regular
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="px-3.5 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded text-[12px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main CampusGrid Body */}
      {view === 'list' ? (
        <div className="space-y-5">
          {/* Monthly Fee Analytics, Class % Breakdown & Multi-Graph Comparison */}
          <DashboardPanel
            title="Fee Submission Analytics & Visual Comparison"
            rightSlot={
              <button
                type="button"
                onClick={() => setShowAnalyticsPanel((prev) => !prev)}
                className="px-3 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-[#1A6EC4] rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {showAnalyticsPanel ? (
                  <>
                    Collapse Analytics <ChevronUp size={14} />
                  </>
                ) : (
                  <>
                    Show Analytics & Graphs <ChevronDown size={14} />
                  </>
                )}
              </button>
            }
          >
            {showAnalyticsPanel && (
              <div className="space-y-4 text-left">
                {/* Filter & Summary Toolbar */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center bg-[#F2F5F8] p-3 rounded border border-slate-200">
                  <div className="lg:col-span-3">
                    <label className="block text-[10.5px] font-semibold text-slate-500 uppercase mb-1">
                      Month Scope
                    </label>
                    <select
                      value={analyticsMonth}
                      onChange={(e) => setAnalyticsMonth(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] font-medium text-slate-700 outline-none cursor-pointer"
                    >
                      <option value="All">All Months (Full Session)</option>
                      {months.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-3">
                    <label className="block text-[10.5px] font-semibold text-slate-500 uppercase mb-1">
                      Class Scope
                    </label>
                    <select
                      value={classFilter}
                      onChange={(e) => setClassFilter(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] font-medium text-slate-700 outline-none cursor-pointer"
                    >
                      <option value="All">All Classes ({fees.length})</option>
                      {classes.map((c) => (
                        <option key={c._id} value={c._id}>
                          Grade {c.grade}-{c.section}
                        </option>
                      ))}
                      <option value="Unassigned">Unassigned</option>
                    </select>
                  </div>

                  <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="bg-white px-3 py-1.5 rounded border border-slate-200">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">
                        Expected
                      </div>
                      <div className="text-[14px] font-bold text-[#0A4A8F]">
                        ₹{analytics.summary.expected.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-white px-3 py-1.5 rounded border border-slate-200">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">
                        Submitted
                      </div>
                      <div className="text-[14px] font-bold text-emerald-600">
                        ₹{analytics.summary.submitted.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-white px-3 py-1.5 rounded border border-slate-200">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">
                        Remaining
                      </div>
                      <div className="text-[14px] font-bold text-rose-600">
                        ₹{analytics.summary.remaining.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-white px-3 py-1.5 rounded border border-slate-200">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">
                        Submitted %
                      </div>
                      <div className="text-[14px] font-bold text-[#F2A900]">
                        {analytics.summary.submissionPct}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Comparison Controls + Multi-Graph Area & Class % Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left: Interactive Multi-Graph Visualizer */}
                  <div className="lg:col-span-7 border border-slate-200 rounded p-4 bg-white space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      {/* Dataset Comparison Selector */}
                      <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setChartScope('monthly')}
                          className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer ${
                            chartScope === 'monthly'
                              ? 'bg-[#1A6EC4] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Monthly (Apr–Mar)
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartScope('class')}
                          className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer ${
                            chartScope === 'class'
                              ? 'bg-[#1A6EC4] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          By Class (₹)
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartScope('classPct')}
                          className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer ${
                            chartScope === 'classPct'
                              ? 'bg-[#1A6EC4] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Class % Rate
                        </button>
                      </div>

                      {/* Graph Type Switcher */}
                      <div className="inline-flex bg-slate-100 p-0.5 rounded border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setChartType('bar')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            chartType === 'bar'
                              ? 'bg-[#0A4A8F] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                          title="Bar Comparison Chart"
                        >
                          <BarChart3 size={12} /> Bar
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartType('area')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            chartType === 'area'
                              ? 'bg-[#0A4A8F] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                          title="Area Comparison Chart"
                        >
                          <Activity size={12} /> Area
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartType('line')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            chartType === 'line'
                              ? 'bg-[#0A4A8F] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                          title="Line Trend Chart"
                        >
                          <LineChartIcon size={12} /> Line
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartType('pie')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            chartType === 'pie'
                              ? 'bg-[#0A4A8F] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                          title="Pie / Donut Breakdown"
                        >
                          <PieChartIcon size={12} /> Pie
                        </button>
                      </div>
                    </div>

                    <div className="h-[290px] w-full">
                      {(() => {
                        const activeData =
                          chartScope === 'monthly'
                            ? analytics.monthlyComparisonData
                            : analytics.classSubmissionData;

                        if (chartType === 'pie') {
                          const pieDataset =
                            chartScope === 'monthly'
                              ? analytics.pieSplitData
                              : analytics.classSubmissionData.map((c, idx) => ({
                                  name: `Grade ${c.name} (${c.submissionPct}%)`,
                                  value: c.submitted > 0 ? c.submitted : c.expected,
                                  color: [
                                    '#26BFA3',
                                    '#1A6EC4',
                                    '#F2A900',
                                    '#FF6080',
                                    '#0A4A8F',
                                    '#8B5CF6',
                                    '#EC4899',
                                  ][idx % 7],
                                }));

                          return (
                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                              <PieChart>
                                <Pie
                                  data={pieDataset}
                                  dataKey="value"
                                  nameKey="name"
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={58}
                                  outerRadius={96}
                                  paddingAngle={3}
                                >
                                  {pieDataset.map((entry, idx) => (
                                    <Cell key={idx} fill={entry.color} />
                                  ))}
                                </Pie>
                                <Tooltip
                                  formatter={(val) => `₹${Number(val || 0).toLocaleString()}`}
                                />
                                <Legend wrapperStyle={{ fontSize: '12px' }} />
                              </PieChart>
                            </ResponsiveContainer>
                          );
                        }

                        if (chartType === 'area') {
                          return (
                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                              <AreaChart data={activeData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                <YAxis
                                  tick={{ fontSize: 11 }}
                                  domain={chartScope === 'classPct' ? [0, 100] : ['auto', 'auto']}
                                />
                                <Tooltip
                                  formatter={(val, name) =>
                                    chartScope === 'classPct'
                                      ? [`${val}%`, name]
                                      : [`₹${Number(val || 0).toLocaleString()}`, name]
                                  }
                                />
                                <Legend wrapperStyle={{ fontSize: '12px' }} />
                                {chartScope === 'classPct' ? (
                                  <Area
                                    type="monotone"
                                    dataKey="submissionPct"
                                    name="Submission %"
                                    stroke="#1A6EC4"
                                    fill="#1A6EC4"
                                    fillOpacity={0.2}
                                  />
                                ) : (
                                  <>
                                    <Area
                                      type="monotone"
                                      dataKey="expected"
                                      name="Expected Fee"
                                      stroke="#1A6EC4"
                                      fill="#1A6EC4"
                                      fillOpacity={0.14}
                                    />
                                    <Area
                                      type="monotone"
                                      dataKey="submitted"
                                      name="Submitted Fee"
                                      stroke="#26BFA3"
                                      fill="#26BFA3"
                                      fillOpacity={0.22}
                                    />
                                    <Area
                                      type="monotone"
                                      dataKey="remaining"
                                      name="Remaining Fee"
                                      stroke="#FF6080"
                                      fill="#FF6080"
                                      fillOpacity={0.18}
                                    />
                                  </>
                                )}
                              </AreaChart>
                            </ResponsiveContainer>
                          );
                        }

                        if (chartType === 'line') {
                          return (
                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                              <LineChart data={activeData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                <YAxis
                                  tick={{ fontSize: 11 }}
                                  domain={chartScope === 'classPct' ? [0, 100] : ['auto', 'auto']}
                                />
                                <Tooltip
                                  formatter={(val, name) =>
                                    chartScope === 'classPct'
                                      ? [`${val}%`, name]
                                      : [`₹${Number(val || 0).toLocaleString()}`, name]
                                  }
                                />
                                <Legend wrapperStyle={{ fontSize: '12px' }} />
                                {chartScope === 'classPct' ? (
                                  <Line
                                    type="monotone"
                                    dataKey="submissionPct"
                                    name="Submission %"
                                    stroke="#1A6EC4"
                                    strokeWidth={2.5}
                                    dot={{ r: 4 }}
                                  />
                                ) : (
                                  <>
                                    <Line
                                      type="monotone"
                                      dataKey="expected"
                                      name="Expected Fee"
                                      stroke="#1A6EC4"
                                      strokeWidth={2}
                                    />
                                    <Line
                                      type="monotone"
                                      dataKey="submitted"
                                      name="Submitted Fee"
                                      stroke="#26BFA3"
                                      strokeWidth={2.5}
                                    />
                                    <Line
                                      type="monotone"
                                      dataKey="remaining"
                                      name="Remaining Fee"
                                      stroke="#FF6080"
                                      strokeWidth={2}
                                    />
                                  </>
                                )}
                              </LineChart>
                            </ResponsiveContainer>
                          );
                        }

                        return (
                          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                            <BarChart data={activeData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                              <YAxis
                                tick={{ fontSize: 11 }}
                                domain={chartScope === 'classPct' ? [0, 100] : ['auto', 'auto']}
                              />
                              <Tooltip
                                formatter={(val, name) =>
                                  chartScope === 'classPct'
                                    ? [`${val}%`, name]
                                    : [`₹${Number(val || 0).toLocaleString()}`, name]
                                }
                              />
                              <Legend wrapperStyle={{ fontSize: '12px' }} />
                              {chartScope === 'classPct' ? (
                                <Bar
                                  dataKey="submissionPct"
                                  name="Submission %"
                                  fill="#1A6EC4"
                                  radius={[4, 4, 0, 0]}
                                />
                              ) : (
                                <>
                                  <Bar
                                    dataKey="expected"
                                    name="Expected Fee"
                                    fill="#1A6EC4"
                                    radius={[3, 3, 0, 0]}
                                  />
                                  <Bar
                                    dataKey="submitted"
                                    name="Submitted Fee"
                                    fill="#26BFA3"
                                    radius={[3, 3, 0, 0]}
                                  />
                                  <Bar
                                    dataKey="remaining"
                                    name="Remaining Fee"
                                    fill="#FF6080"
                                    radius={[3, 3, 0, 0]}
                                  />
                                </>
                              )}
                            </BarChart>
                          </ResponsiveContainer>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Right: Class-Wise Submission Percentage Table & Progress Bars */}
                  <div className="lg:col-span-5 border border-slate-200 rounded bg-white overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <h4 className="text-[12.5px] font-semibold text-slate-800 flex items-center gap-1.5">
                        <Percent size={14} className="text-[#1A6EC4]" />
                        Each Class Fee Submission ({activeScopeLabel})
                      </h4>
                      {classFilter !== 'All' && (
                        <button
                          type="button"
                          onClick={() => setClassFilter('All')}
                          className="text-[11px] font-semibold text-[#1A6EC4] hover:underline cursor-pointer"
                        >
                          Show All
                        </button>
                      )}
                    </div>
                    <div className="max-h-[305px] overflow-y-auto divide-y divide-slate-100">
                      {analytics.classSubmissionData.length > 0 ? (
                        analytics.classSubmissionData.map((cls) => {
                          const isActive = classFilter === cls.classId;
                          return (
                            <button
                              key={cls.classId}
                              type="button"
                              onClick={() =>
                                setClassFilter(isActive ? 'All' : cls.classId)
                              }
                              className={`w-full px-4 py-2.5 text-left transition cursor-pointer ${
                                isActive ? 'bg-[#F0F7FF]' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-[12.5px] font-semibold text-slate-800">
                                  Grade {cls.name}{' '}
                                  <span className="text-[11px] font-normal text-slate-400">
                                    ({cls.students} students)
                                  </span>
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                    cls.submissionPct >= 75
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : cls.submissionPct >= 40
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-rose-50 text-rose-600'
                                  }`}
                                >
                                  {cls.submissionPct}%
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1.5">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    cls.submissionPct >= 75
                                      ? 'bg-[#26BFA3]'
                                      : cls.submissionPct >= 40
                                      ? 'bg-[#F2A900]'
                                      : 'bg-[#FF6080]'
                                  }`}
                                  style={{ width: `${Math.min(100, cls.submissionPct)}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-slate-500">
                                <span>Exp: ₹{cls.expected.toLocaleString()}</span>
                                <span className="text-emerald-600 font-medium">
                                  Sub: ₹{cls.submitted.toLocaleString()}
                                </span>
                                <span className="text-rose-600 font-medium">
                                  Rem: ₹{cls.remaining.toLocaleString()}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      ) : (
                        <div className="py-10 text-center text-[12.5px] text-slate-400">
                          No class fee data available.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </DashboardPanel>

          <DashboardPanel
            title="Student Fee Ledgers"
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModal('late-fee-rules')}
                  className="px-3 py-1.5 bg-[#F2A900] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Clock size={13} /> Late Fee Rules{' '}
                  {lateFeeForm.enabled && (
                    <span className="px-1.5 py-0.5 bg-white/25 rounded text-[10px]">ON</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openClassFeeModal()}
                  className="px-3 py-1.5 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers size={13} /> Class Fee Structures
                </button>
                <button
                  onClick={downloadCSV}
                  className="px-3 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={13} /> Export CSV
                </button>
                <button
                  onClick={() => setActiveModal('bulk')}
                  className="px-3 py-1.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle size={13} /> Bulk Charge
                </button>
              </div>
            }
          >
            {/* Search & Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 mb-4">
              <div className="lg:col-span-3 relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={14}
                />
                <input
                  type="text"
                  placeholder="Search student or roll..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="lg:col-span-2">
                <select
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] text-slate-700 outline-none cursor-pointer"
                  value={analyticsMonth}
                  onChange={(e) => setAnalyticsMonth(e.target.value)}
                >
                  <option value="All">All Months</option>
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-2">
                <select
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] text-slate-700 outline-none cursor-pointer"
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                >
                  <option value="All">All Classes</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      Grade {c.grade}-{c.section}
                    </option>
                  ))}
                  <option value="Unassigned">Unassigned</option>
                </select>
              </div>
              <div className="lg:col-span-2">
                <select
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] text-slate-700 outline-none cursor-pointer"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="All">All Status</option>
                  <option value="Cleared">Submitted (Cleared)</option>
                  <option value="Partial">Partial</option>
                  <option value="Pending">Remaining (Pending)</option>
                  <option value="Defaulter">Defaulters Only</option>
                </select>
              </div>
              <div className="lg:col-span-2 relative">
                <Filter
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={13}
                />
                <input
                  type="number"
                  placeholder="Min due (₹)"
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  value={minDue}
                  onChange={(e) => setMinDue(e.target.value)}
                />
              </div>
              <div className="lg:col-span-1">
                <button
                  onClick={() => {
                    setMinDue('');
                    setPendingMonth('');
                    setSearchTerm('');
                    setClassFilter('All');
                    setStatusFilter('All');
                    setAnalyticsMonth('All');
                  }}
                  className="w-full py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

          <div className="overflow-x-auto custom-scrollbar border border-slate-200 rounded">
            <table className="w-full text-left border-collapse text-[13px] min-w-[780px]">
              <thead>
                <tr className="bg-[#0A4A8F] text-white text-[11.5px] font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-3.5 w-10">
                    <button
                      onClick={toggleSelectAll}
                      className="text-white flex items-center justify-center cursor-pointer"
                    >
                      {selectedIds.length === filteredFees.length &&
                      filteredFees.length > 0 ? (
                        <CheckSquare size={16} />
                      ) : (
                        <Square size={16} />
                      )}
                    </button>
                  </th>
                  <th className="py-2.5 px-3.5">Student Detail</th>
                  <th className="py-2.5 px-3.5 text-center">Class</th>
                  <th className="py-2.5 px-3.5 text-right">
                    {analyticsMonth === 'All' ? 'Expected (Year)' : `Expected (${analyticsMonth})`}
                  </th>
                  <th className="py-2.5 px-3.5 text-right">
                    {analyticsMonth === 'All' ? 'Submitted (Paid)' : `Submitted (${analyticsMonth})`}
                  </th>
                  <th className="py-2.5 px-3.5 text-right">
                    {analyticsMonth === 'All' ? 'Due Till Date' : `Remaining (${analyticsMonth})`}
                  </th>
                  <th className="py-2.5 px-3.5 text-center">Status</th>
                  <th className="py-2.5 px-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedFees.items.map((fee) => {
                  const rowMetrics = getFeeMonthMetrics(fee, analyticsMonth);
                  const rowRemaining =
                    analyticsMonth === 'All' ? fee.totalDue : rowMetrics.remaining;
                  const rowStatus =
                    rowRemaining <= 0
                      ? 'CLEARED'
                      : rowMetrics.submitted > 0
                      ? 'PARTIAL'
                      : 'PENDING';

                  return (
                    <tr
                      key={fee._id}
                      className={`hover:bg-[#F0F7FF]/60 transition ${
                        selectedIds.includes(fee.student?._id) ? 'bg-[#F0F7FF]' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3.5">
                        <button
                          onClick={() => toggleSelect(fee.student?._id)}
                          className="text-[#1A6EC4] flex items-center justify-center cursor-pointer"
                        >
                          {selectedIds.includes(fee.student?._id) ? (
                            <CheckSquare size={16} />
                          ) : (
                            <Square size={16} />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 bg-[#EBF4FF] text-[#1A6EC4] rounded flex items-center justify-center font-bold text-[12.5px] shrink-0">
                            {fee.student?.name?.charAt(0)}
                          </div>
                          <div>
                            <div
                              className={`font-semibold ${
                                fee.isDefaulter ? 'text-rose-600' : 'text-slate-800'
                              }`}
                            >
                              {fee.student?.name}{' '}
                              {fee.isDefaulter && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 ml-1">
                                  Defaulter
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              #{fee.student?.rollNum}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11.5px] font-semibold">
                          {fee.student?.sClass
                            ? `${fee.student.sClass.grade}-${fee.student.sClass.section}`
                            : 'Unassigned'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-slate-700">
                        ₹{rowMetrics.expected.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-emerald-600">
                        ₹{rowMetrics.submitted.toLocaleString()}
                      </td>
                      <td
                        className={`py-2.5 px-3.5 text-right font-semibold ${
                          rowRemaining <= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        ₹{Number(rowRemaining || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                            rowStatus === 'CLEARED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : rowStatus === 'PARTIAL'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {rowStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() =>
                              handleToggleDefaulter(fee.student?._id, fee.isDefaulter)
                            }
                            className={`p-1.5 rounded transition cursor-pointer ${
                              fee.isDefaulter
                                ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                                : 'bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600'
                            }`}
                            title={
                              fee.isDefaulter
                                ? 'Clear Defaulter Status'
                                : 'Mark as Defaulter'
                            }
                          >
                            <AlertTriangle size={14} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedFee(fee);
                              setView('detail');
                            }}
                            className="px-2.5 py-1.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Ledger</span>
                            <ChevronRight size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredFees.length === 0 && (
              <div className="p-10 text-center text-[13px] text-slate-400">
                No financial records matching your filters.
              </div>
            )}
            <Pagination
              totalItems={filteredFees.length}
              currentPage={paginatedFees.currentPage}
              pageSize={feesPageSize}
              onPageChange={setFeesPage}
              onPageSizeChange={setFeesPageSize}
              pageSizeOptions={[15, 30, 50, 100]}
              itemLabel="ledgers"
            />
          </div>
        </DashboardPanel>
        </div>
      ) : (
        /* Detail View: 2-Column CampusGrid Layout */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <DashboardPanel
              title={`Payment Schedule — ${selectedFee?.student?.name}`}
              rightSlot={
                <button
                  onClick={() => setView('list')}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-[#1A6EC4] rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft size={13} /> Back to Ledgers
                </button>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {selectedFee.monthlyFees.map((m, idx) => {
                  const monthTotal = m.charges.reduce((acc, c) => acc + c.amount, 0);
                  const isPaid = m.status === 'Paid';
                  const dueAmt = monthTotal - m.paidAmount;

                  return (
                    <div
                      key={idx}
                      className={`rounded border flex flex-col overflow-hidden ${
                        isPaid
                          ? 'border-emerald-200 bg-emerald-50/20'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                        <h3 className="text-[14px] font-semibold text-slate-800">
                          {m.month}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            m.status === 'Paid'
                              ? 'bg-emerald-100 text-emerald-700'
                              : m.status === 'Partial'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-rose-100 text-rose-600'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>

                      <div className="p-3.5 flex-1 space-y-2 text-left">
                        <div className="space-y-1">
                          {m.charges.map((c, ci) => (
                            <div
                              key={ci}
                              className="flex justify-between items-center text-[12px] text-slate-600"
                            >
                              <span className="flex items-center gap-1 truncate">
                                {c.status === 'Paid' && (
                                  <CheckSquare size={11} className="text-emerald-600 shrink-0" />
                                )}
                                <span className="truncate">{c.name}</span>
                              </span>
                              <span className="font-medium ml-2">₹{c.amount}</span>
                            </div>
                          ))}
                        </div>
                        <div className="pt-2 border-t border-dashed border-slate-200 flex justify-between text-[12.5px] font-semibold text-slate-800">
                          <span>Total</span>
                          <span>₹{monthTotal}</span>
                        </div>
                        <div className="flex justify-between text-[11.5px]">
                          <span className="text-[#1A6EC4] font-medium">
                            Paid: ₹{m.paidAmount}
                          </span>
                          <span
                            className={`font-semibold ${
                              dueAmt <= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {dueAmt < 0
                              ? `Credit: ₹${Math.abs(dueAmt)}`
                              : `Due: ₹${dueAmt}`}
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 bg-slate-50 border-t border-slate-200 grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            const unpaidChargeIds = (m.charges || [])
                              .filter((c) => c.status !== 'Paid')
                              .map((c) => c._id);
                            setTargetMonth(m.month);
                            setSelectedCharges(unpaidChargeIds);
                            setActiveModal('payment');
                            setFormData({ ...formData, amount: Math.max(0, dueAmt) });
                          }}
                          disabled={isPaid}
                          className={`py-1.5 rounded text-[11.5px] font-semibold flex items-center justify-center gap-1 transition ${
                            isPaid
                              ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                              : 'bg-[#26BFA3] text-white hover:opacity-90 cursor-pointer'
                          }`}
                        >
                          <CreditCard size={12} /> Pay
                        </button>
                        <button
                          onClick={() => {
                            setTargetMonth(m.month);
                            setActiveModal('charge');
                          }}
                          className="py-1.5 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[11.5px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <PlusCircle size={12} /> Charge
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </DashboardPanel>
          </div>

          <div className="lg:col-span-4 space-y-4">
            {(selectedFee.upiRequests || []).some((r) => r.status === 'Pending') && (
              <DashboardPanel title="Pending UPI / QR Requests">
                <div className="divide-y divide-slate-100 border border-slate-200 rounded text-left">
                  {selectedFee.upiRequests
                    .filter((r) => r.status === 'Pending')
                    .slice()
                    .reverse()
                    .map((reqItem) => (
                      <div
                        key={reqItem.requestId}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[#F0F7FF]/50"
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-[#0A4A8F] truncate">
                            ₹{reqItem.amount} — {reqItem.month}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {reqItem.mode === 'qr' ? 'QR Code' : 'UPI Request'}
                            {reqItem.upiId ? ` • ${reqItem.upiId}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={upiActionLoading}
                          onClick={() => handleCheckUpiStatus(reqItem.requestId)}
                          className="px-2.5 py-1 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <RefreshCw size={11} /> Verify
                        </button>
                      </div>
                    ))}
                </div>
              </DashboardPanel>
            )}
            <DashboardPanel title="Recent Payments & Receipts">
              {(selectedFee.transactions || []).length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                  {[...selectedFee.transactions].reverse().map((txn, tIdx) => (
                    <div
                      key={txn._id || tIdx}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <div>
                        <div className="text-[13px] font-semibold text-slate-800">
                          ₹{txn.amount} — {txn.month}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(txn.date).toLocaleDateString()} • {txn.paymentMethod}
                        </div>
                      </div>
                      <button
                        onClick={() => setViewReceipt(txn)}
                        className="p-1.5 bg-[#F0F7FF] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white rounded transition cursor-pointer"
                        title="View / Print Receipt"
                      >
                        <Download size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-slate-400 space-y-2">
                  <CreditCard className="mx-auto text-slate-300" size={28} />
                  <p className="text-[12.5px]">No transactions found</p>
                </div>
              )}
            </DashboardPanel>
          </div>
        </div>
      )}

      {/* Admin Late Fee Rules Modal */}
      {activeModal === 'late-fee-rules' && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[calc(100vh-6.5rem)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] px-5 py-3.5 text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-[15.5px] font-semibold flex items-center gap-2">
                  <Clock size={16} /> Late Fee Automation & Increment Rules
                </h3>
                <p className="text-[11px] text-white/80">
                  Pick a cutoff date and daily charge with optional weekly & monthly increments
                </p>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSaveLateFeeConfig}
              className="p-5 overflow-y-auto space-y-4 text-left"
            >
              {/* Enable Toggle */}
              <div className="p-3 bg-[#F2F5F8] border border-slate-200 rounded flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-bold text-slate-800">
                    Enable Automatic Daily Late Fee
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Adds a dynamic Late Fee charge to unpaid student ledgers after the selected cutoff date
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[12.5px]">
                  <input
                    type="checkbox"
                    disabled={!isAdmin}
                    checked={lateFeeForm.enabled}
                    onChange={(e) =>
                      setLateFeeForm({ ...lateFeeForm, enabled: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#1A6EC4]"
                  />
                  <span>{lateFeeForm.enabled ? 'Active' : 'Disabled'}</span>
                </label>
              </div>

              {/* Date Selection & Base Daily Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Select Grace / Cutoff Date *
                  </label>
                  <input
                    type="date"
                    disabled={!isAdmin}
                    value={lateFeeForm.cutoffDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      const dayNum = val ? new Date(val).getDate() : lateFeeForm.dueDayOfMonth;
                      setLateFeeForm({
                        ...lateFeeForm,
                        cutoffDate: val,
                        dueDayOfMonth: Math.min(28, Math.max(1, dayNum || 10)),
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Date Rule Mode
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={lateFeeForm.cutoffMode}
                    onChange={(e) =>
                      setLateFeeForm({ ...lateFeeForm, cutoffMode: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded outline-none cursor-pointer"
                  >
                    <option value="specific_date">After Selected Date (One-time Start Date)</option>
                    <option value="monthly_day">After Selected Day Every Month</option>
                  </select>
                </div>

                {lateFeeForm.cutoffMode === 'monthly_day' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Monthly Cutoff Day (1–28)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="28"
                      disabled={!isAdmin}
                      value={lateFeeForm.dueDayOfMonth}
                      onChange={(e) =>
                        setLateFeeForm({ ...lateFeeForm, dueDayOfMonth: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Base Late Fee Per Day (₹/day) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={!isAdmin}
                    value={lateFeeForm.dailyAmount}
                    onChange={(e) =>
                      setLateFeeForm({ ...lateFeeForm, dailyAmount: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Max Cap Per Month (₹, 0 = Unlimited)
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={!isAdmin}
                    value={lateFeeForm.maxCapPerMonth}
                    onChange={(e) =>
                      setLateFeeForm({ ...lateFeeForm, maxCapPerMonth: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-[12px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={lateFeeForm.applyToPastUnpaidMonths}
                  onChange={(e) =>
                    setLateFeeForm({
                      ...lateFeeForm,
                      applyToPastUnpaidMonths: e.target.checked,
                    })
                  }
                />
                Apply separately to each past unpaid month (if unchecked, applies once on earliest unpaid due)
              </label>

              {/* Weekly Increment Rule */}
              <div className="p-3.5 bg-[#F0F7FF] border border-[#CFE4FB] rounded space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-bold text-[#0A4A8F]">
                    Weekly Increment Rule (Every 7 Days)
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={lateFeeForm.weeklyIncrement.enabled}
                      onChange={(e) =>
                        setLateFeeForm({
                          ...lateFeeForm,
                          weeklyIncrement: {
                            ...lateFeeForm.weeklyIncrement,
                            enabled: e.target.checked,
                          },
                        })
                      }
                    />
                    Enable Weekly Increment
                  </label>
                </div>

                {lateFeeForm.weeklyIncrement.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Increment Behavior
                      </label>
                      <select
                        disabled={!isAdmin}
                        value={lateFeeForm.weeklyIncrement.mode}
                        onChange={(e) =>
                          setLateFeeForm({
                            ...lateFeeForm,
                            weeklyIncrement: {
                              ...lateFeeForm.weeklyIncrement,
                              mode: e.target.value,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                      >
                        <option value="per_day_step">
                          Increase daily charge each week (+₹X/day per week)
                        </option>
                        <option value="flat_surcharge">
                          Add flat weekly penalty (+₹X every 7 days)
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Weekly Increment Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        disabled={!isAdmin}
                        value={lateFeeForm.weeklyIncrement.amount}
                        onChange={(e) =>
                          setLateFeeForm({
                            ...lateFeeForm,
                            weeklyIncrement: {
                              ...lateFeeForm.weeklyIncrement,
                              amount: e.target.value,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Monthly Increment Rule */}
              <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-bold text-amber-900">
                    Monthly Increment Rule (Every 30 Days)
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={lateFeeForm.monthlyIncrement.enabled}
                      onChange={(e) =>
                        setLateFeeForm({
                          ...lateFeeForm,
                          monthlyIncrement: {
                            ...lateFeeForm.monthlyIncrement,
                            enabled: e.target.checked,
                          },
                        })
                      }
                    />
                    Enable Monthly Increment
                  </label>
                </div>

                {lateFeeForm.monthlyIncrement.enabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Increment Behavior
                      </label>
                      <select
                        disabled={!isAdmin}
                        value={lateFeeForm.monthlyIncrement.mode}
                        onChange={(e) =>
                          setLateFeeForm({
                            ...lateFeeForm,
                            monthlyIncrement: {
                              ...lateFeeForm.monthlyIncrement,
                              mode: e.target.value,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                      >
                        <option value="per_day_step">
                          Increase daily charge each month (+₹X/day per month)
                        </option>
                        <option value="flat_surcharge">
                          Add flat monthly penalty (+₹X every 30 days)
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Monthly Increment Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        disabled={!isAdmin}
                        value={lateFeeForm.monthlyIncrement.amount}
                        onChange={(e) =>
                          setLateFeeForm({
                            ...lateFeeForm,
                            monthlyIncrement: {
                              ...lateFeeForm.monthlyIncrement,
                              amount: e.target.value,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Live Late Fee Preview & Formula Explanation */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold text-slate-600 uppercase">
                    Live Formula Preview & How It Works
                  </div>
                  {!lateFeeForm.enabled && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10.5px] font-semibold">
                      Paused — Turn ON Enable checkbox above & Save to apply to students
                    </span>
                  )}
                </div>

                <div className="p-2.5 bg-white border border-slate-200 rounded text-[11.5px] text-slate-600 leading-relaxed space-y-1">
                  <div>
                    <strong>1. Trigger:</strong>{' '}
                    {lateFeeForm.cutoffMode === 'monthly_day'
                      ? `Counts late days after day ${lateFeeForm.dueDayOfMonth} of each unpaid due month${
                          lateFeeForm.cutoffDate ? ` (starting from ${lateFeeForm.cutoffDate})` : ''
                        }.`
                      : `Counts late days strictly after ${lateFeeForm.cutoffDate || 'the selected date'}.`}
                  </div>
                  <div>
                    <strong>2. Daily + Increments:</strong> Base{' '}
                    <strong>₹{Number(lateFeeForm.dailyAmount || 0)}/day</strong>
                    {lateFeeForm.weeklyIncrement?.enabled
                      ? ` + Weekly (${
                          lateFeeForm.weeklyIncrement.mode === 'flat_surcharge'
                            ? `+₹${lateFeeForm.weeklyIncrement.amount} flat every 7 days`
                            : `+₹${lateFeeForm.weeklyIncrement.amount}/day step-up after every 7 days`
                        })`
                      : ''}
                    {lateFeeForm.monthlyIncrement?.enabled
                      ? ` + Monthly (${
                          lateFeeForm.monthlyIncrement.mode === 'flat_surcharge'
                            ? `+₹${lateFeeForm.monthlyIncrement.amount} flat every 30 days`
                            : `+₹${lateFeeForm.monthlyIncrement.amount}/day step-up after every 30 days`
                        })`
                      : ''}
                    .
                    {Number(lateFeeForm.maxCapPerMonth || 0) > 0 && (
                      <span className="text-rose-600 font-semibold">
                        {' '}
                        Capped at max ₹{lateFeeForm.maxCapPerMonth}/month (set 0 for unlimited).
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  {[5, 10, 21, 35].map((days) => {
                    const sim = previewLateFee(days);
                    return (
                      <div key={days} className="bg-white p-2.5 rounded border border-slate-200">
                        <div className="text-[10.5px] text-slate-400">{days} Days Late</div>
                        <div className="text-[15px] font-bold text-[#0A4A8F]">
                          ₹{sim.total.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                          {sim.isCapped ? (
                            <span className="text-rose-600 font-medium">
                              Raw ₹{sim.rawTotal} → Cap ₹{lateFeeForm.maxCapPerMonth}
                            </span>
                          ) : (
                            <span>
                              Base ₹{sim.baseTotal}
                              {sim.weeklyExtra > 0 ? ` + ₹${sim.weeklyExtra} wk` : ''}
                              {sim.monthlyExtra > 0 ? ` + ₹${sim.monthlyExtra} mo` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {!isAdmin && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-[11.5px] text-amber-800">
                  Logged in as <strong>{user.role || 'Staff'}</strong>. Only an <strong>Admin</strong> can modify & save Late Fee Rules; you can view active rules or click Recalculate Now.
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingLateFee}
                  onClick={handleRecalculateLateFees}
                  className="px-4 py-2 bg-white border border-[#1A6EC4] text-[#1A6EC4] hover:bg-[#F0F7FF] rounded text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw size={13} /> Recalculate Now
                </button>
                {isAdmin && (
                  <button
                    type="submit"
                    disabled={savingLateFee}
                    className="flex-1 py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Save size={14} />
                    {savingLateFee ? 'Saving & Syncing...' : 'Save Rules & Sync All Ledgers'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Class Fixed Fee Structure CRUD Modal */}
      {activeModal === 'class-fee-crud' && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[calc(100vh-6.5rem)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] px-5 py-3.5 text-white flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-[15.5px] font-semibold flex items-center gap-2">
                  <Layers size={16} /> Class Fixed Fee Structures {isAdmin ? '(Admin CRUD)' : '(View)'}
                </h3>
                <p className="text-[11px] text-white/80">
                  Each class has a fixed tuition, admission, and extra fee template auto-applied on enrollment
                </p>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5 text-left">
              {/* Left: Class Fee Structures List */}
              <div className={`${isAdmin ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-2.5`}>
                <div className="flex items-center justify-between">
                  <h4 className="text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                    All Classes ({classes.length})
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    {classes.filter((c) => c.feeStructure?.isConfigured).length} Configured Fixed
                  </span>
                </div>

                <div className="overflow-x-auto custom-scrollbar border border-slate-200 rounded">
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 text-[11px] uppercase">
                        <th className="py-2 px-3">Class</th>
                        <th className="py-2 px-3 text-right">Monthly (₹)</th>
                        <th className="py-2 px-3 text-right">Admission (₹)</th>
                        <th className="py-2 px-3 text-right">Fixed Charges</th>
                        <th className="py-2 px-3 text-center">Status</th>
                        {isAdmin && <th className="py-2 px-3 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {classes.map((cls) => {
                        const fs = cls.feeStructure || {};
                        const isSelected = classFeeForm.classId === cls._id;
                        const extraAnnualSum = (fs.extraCharges || []).reduce(
                          (acc, c) =>
                            acc + (c.frequency === 'monthly' ? Number(c.amount || 0) * 12 : Number(c.amount || 0)),
                          0
                        );
                        return (
                          <tr
                            key={cls._id}
                            className={`transition ${
                              isSelected ? 'bg-[#F0F7FF]' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-3 font-semibold text-slate-800">
                              Grade {cls.grade}-{cls.section}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-[#0A4A8F]">
                              ₹{Number(fs.baseMonthlyFee ?? 5000).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right font-medium text-slate-700">
                              ₹{Number(fs.admissionFee ?? 0).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-600">
                              {(fs.extraCharges || []).length > 0 ? (
                                <span title={(fs.extraCharges || []).map((c) => `${c.name}: ₹${c.amount}`).join(', ')}>
                                  {(fs.extraCharges || []).length} (₹{extraAnnualSum.toLocaleString()}/yr)
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  fs.isConfigured
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {fs.isConfigured ? 'Fixed' : 'Default'}
                              </span>
                            </td>
                            {isAdmin && (
                              <td className="py-2.5 px-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => loadClassIntoFeeForm(cls)}
                                    className="p-1.5 bg-white border border-slate-200 hover:border-[#1A6EC4] text-[#1A6EC4] rounded cursor-pointer"
                                    title="Edit Fixed Fee Structure"
                                  >
                                    <Edit3 size={12} />
                                  </button>
                                  {fs.isConfigured && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteClassFeeStructure(cls)}
                                      className="p-1.5 bg-white border border-slate-200 hover:border-rose-500 text-rose-600 rounded cursor-pointer"
                                      title="Delete Fixed Fee Structure"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right: Admin Create / Update Fixed Fee Structure Form */}
              {isAdmin && (
                <form
                  onSubmit={handleSaveClassFeeStructure}
                  className="lg:col-span-5 p-4 bg-[#F2F5F8] border border-slate-200 rounded space-y-3 h-fit"
                >
                  <h4 className="text-[13px] font-bold text-[#0A4A8F] border-b border-slate-200 pb-2">
                    {classes.find((c) => c._id === classFeeForm.classId)?.feeStructure?.isConfigured
                      ? 'Update Class Fixed Fee Structure'
                      : 'Create Class Fixed Fee Structure'}
                  </h4>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Target Class *
                    </label>
                    <select
                      required
                      value={classFeeForm.classId}
                      onChange={(e) => {
                        const picked = classes.find((c) => c._id === e.target.value);
                        if (picked) loadClassIntoFeeForm(picked);
                      }}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none cursor-pointer"
                    >
                      <option value="">-- Select Class --</option>
                      {classes.map((c) => (
                        <option key={c._id} value={c._id}>
                          Grade {c.grade}-{c.section}{' '}
                          {c.feeStructure?.isConfigured ? '(Configured)' : '(Default)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Base Monthly Fee (₹) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={classFeeForm.baseMonthlyFee}
                        onChange={(e) =>
                          setClassFeeForm({ ...classFeeForm, baseMonthlyFee: e.target.value })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Admission Fee (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={classFeeForm.admissionFee}
                        onChange={(e) =>
                          setClassFeeForm({ ...classFeeForm, admissionFee: e.target.value })
                        }
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                  </div>

                  {/* Fixed Extra Class Charges */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-600 uppercase">
                        Fixed Extra Charges (Exam / Lab / Etc.)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setClassFeeForm((prev) => ({
                            ...prev,
                            extraCharges: [
                              ...prev.extraCharges,
                              {
                                name: '',
                                amount: '',
                                frequency: 'annual',
                                month: 'April',
                                description: '',
                              },
                            ],
                          }))
                        }
                        className="text-[11px] font-semibold text-[#1A6EC4] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={11} /> Add Charge
                      </button>
                    </div>

                    {classFeeForm.extraCharges.length > 0 ? (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {classFeeForm.extraCharges.map((ec, idx) => (
                          <div
                            key={idx}
                            className="p-2 bg-white border border-slate-200 rounded space-y-1.5"
                          >
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                placeholder="Charge name (e.g. Exam Fee)"
                                value={ec.name}
                                onChange={(e) => {
                                  const next = [...classFeeForm.extraCharges];
                                  next[idx] = { ...next[idx], name: e.target.value };
                                  setClassFeeForm({ ...classFeeForm, extraCharges: next });
                                }}
                                className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[12px] outline-none"
                              />
                              <input
                                type="number"
                                min="0"
                                placeholder="₹"
                                value={ec.amount}
                                onChange={(e) => {
                                  const next = [...classFeeForm.extraCharges];
                                  next[idx] = { ...next[idx], amount: e.target.value };
                                  setClassFeeForm({ ...classFeeForm, extraCharges: next });
                                }}
                                className="w-20 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[12px] outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setClassFeeForm((prev) => ({
                                    ...prev,
                                    extraCharges: prev.extraCharges.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                            <div className="flex gap-1.5">
                              <select
                                value={ec.frequency}
                                onChange={(e) => {
                                  const next = [...classFeeForm.extraCharges];
                                  next[idx] = { ...next[idx], frequency: e.target.value };
                                  setClassFeeForm({ ...classFeeForm, extraCharges: next });
                                }}
                                className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] outline-none"
                              >
                                <option value="annual">Annual (One Month)</option>
                                <option value="monthly">Every Month</option>
                              </select>
                              {ec.frequency === 'annual' && (
                                <select
                                  value={ec.month || 'April'}
                                  onChange={(e) => {
                                    const next = [...classFeeForm.extraCharges];
                                    next[idx] = { ...next[idx], month: e.target.value };
                                    setClassFeeForm({ ...classFeeForm, extraCharges: next });
                                  }}
                                  className="flex-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] outline-none"
                                >
                                  {months.map((m) => (
                                    <option key={m} value={m}>
                                      {m}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">
                        No extra fixed charges added for this class.
                      </p>
                    )}
                  </div>

                  <label className="inline-flex items-center gap-2 text-[11.5px] font-medium text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={classFeeForm.syncExistingStudents}
                      onChange={(e) =>
                        setClassFeeForm({
                          ...classFeeForm,
                          syncExistingStudents: e.target.checked,
                        })
                      }
                    />
                    Sync unpaid fee ledgers of existing students in this class
                  </label>

                  <button
                    type="submit"
                    disabled={savingClassFee || !classFeeForm.classId}
                    className="w-full py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Save size={14} />
                    {savingClassFee ? 'Saving...' : 'Save Fixed Fee Structure'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Confirmation Modal */}
      {activeModal === 'confirm-bulk' && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`px-5 py-4 text-white flex items-center justify-between ${
                bulkAction === 'mark-defaulter' ? 'bg-rose-600' : 'bg-[#26BFA3]'
              }`}
            >
              <div>
                <h3 className="text-[16px] font-semibold">Confirm Bulk Action</h3>
                <p className="text-[11.5px] text-white/85">
                  Updating {selectedIds.length} student records
                </p>
              </div>
              <AlertTriangle size={20} />
            </div>
            <div className="p-5 space-y-4 text-left">
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Are you sure you want to mark these {selectedIds.length} students as{' '}
                <strong>
                  {bulkAction === 'mark-defaulter' ? 'DEFAULTERS' : 'REGULAR'}
                </strong>
                ? This will notify the students and update their fee status.
              </p>
              <div className="flex gap-2.5">
                <button
                  onClick={closeModal}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkDefaulter}
                  className={`flex-[2] py-2 text-white rounded text-[12.5px] font-semibold cursor-pointer ${
                    bulkAction === 'mark-defaulter'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-[#26BFA3] hover:opacity-90'
                  }`}
                >
                  Confirm & Notify
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {activeModal === 'payment' && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden flex flex-col max-h-[calc(100vh-6.5rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] px-5 py-3.5 text-white flex justify-between items-center">
              <div>
                <h3 className="text-[15.5px] font-semibold">Record Payment</h3>
                <p className="text-[11px] text-white/80">Collecting for {targetMonth}</p>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handlePayment}
              className="p-5 space-y-4 overflow-y-auto text-left"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[11.5px] font-semibold text-slate-600">
                    Clear Specific Charges
                  </label>
                  {(() => {
                    const monthObj = selectedFee.monthlyFees.find((mf) => mf.month === targetMonth);
                    const unpaid = (monthObj?.charges || []).filter((c) => c.status !== 'Paid');
                    if (unpaid.length === 0) return null;
                    const allSelected = unpaid.every((c) => selectedCharges.includes(c._id));
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (allSelected) {
                            setSelectedCharges([]);
                            setFormData((prev) => ({ ...prev, amount: 0 }));
                          } else {
                            const ids = unpaid.map((c) => c._id);
                            const sum = Math.max(
                              0,
                              (monthObj?.charges || []).reduce((acc, c) => acc + c.amount, 0) -
                                (monthObj?.paidAmount || 0)
                            );
                            setSelectedCharges(ids);
                            setFormData((prev) => ({ ...prev, amount: sum }));
                          }
                        }}
                        className="text-[11px] font-semibold text-[#1A6EC4] hover:underline cursor-pointer"
                      >
                        {allSelected ? 'Unselect All' : 'Select All'}
                      </button>
                    );
                  })()}
                </div>
                <div className="space-y-1.5">
                  {selectedFee.monthlyFees
                    .find((mf) => mf.month === targetMonth)
                    ?.charges.map((charge) => {
                      const isTicked =
                        charge.status === 'Paid' || selectedCharges.includes(charge._id);
                      return (
                        <button
                          key={charge._id}
                          type="button"
                          onClick={() => toggleCharge(charge)}
                          disabled={charge.status === 'Paid'}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded border text-[12.5px] transition ${
                            charge.status === 'Paid'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-not-allowed'
                              : selectedCharges.includes(charge._id)
                              ? 'bg-[#F0F7FF] border-[#1A6EC4] text-[#0A4A8F] cursor-pointer'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white cursor-pointer'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium">
                            {isTicked ? (
                              <CheckSquare size={14} className="text-[#1A6EC4] shrink-0" />
                            ) : (
                              <Square size={14} className="text-slate-400 shrink-0" />
                            )}
                            {charge.name}
                          </span>
                          <span className="font-semibold">₹{charge.amount}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[11.5px] font-semibold text-slate-600">
                    Total Payment Amount (₹)
                  </label>
                  {(() => {
                    const m = selectedFee.monthlyFees.find((mf) => mf.month === targetMonth);
                    const currentDue =
                      m.charges.reduce((acc, c) => acc + c.amount, 0) - m.paidAmount;
                    const remaining = currentDue - (Number(formData.amount) || 0);
                    return (
                      <span
                        className={`text-[11px] font-semibold ${
                          remaining <= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        Remaining: ₹{remaining.toFixed(2)}
                      </span>
                    );
                  })()}
                </div>
                <input
                  type="number"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                  Payment Mode
                </label>
                <select
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] outline-none cursor-pointer"
                  value={formData.paymentMethod}
                  onChange={(e) => {
                    setFormData({ ...formData, paymentMethod: e.target.value });
                    setUpiGenerated(null);
                  }}
                >
                  <option>Cash</option>
                  <option>UPI</option>
                  <option>Card</option>
                  <option>Online</option>
                </select>
              </div>

              {formData.paymentMethod === 'UPI' && (
                <div className="p-3.5 bg-[#F0F7FF] border border-[#CFE4FB] rounded space-y-3">
                  <div className="flex bg-white p-1 rounded border border-[#CFE4FB] gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUpiSubMode('collect');
                        setUpiGenerated(null);
                      }}
                      className={`flex-1 py-1.5 rounded text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        upiSubMode === 'collect'
                          ? 'bg-[#1A6EC4] text-white'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Send size={12} /> Request to UPI ID
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUpiSubMode('qr');
                        setUpiGenerated(null);
                      }}
                      className={`flex-1 py-1.5 rounded text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        upiSubMode === 'qr'
                          ? 'bg-[#1A6EC4] text-white'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <QrCode size={12} /> Pay via QR
                    </button>
                  </div>

                  {upiSubMode === 'collect' ? (
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Payer UPI ID *
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={customerUpiId}
                            onChange={(e) => setCustomerUpiId(e.target.value)}
                            placeholder="e.g. parent@okicici or 9876543210@ybl"
                            className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                          />
                          <button
                            type="button"
                            disabled={upiActionLoading}
                            onClick={handleSendUpiRequest}
                            className="px-3 py-1.5 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[11.5px] font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer shrink-0"
                          >
                            <Send size={12} />
                            {upiActionLoading ? 'Sending...' : 'Send Request'}
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={upiActionLoading}
                        onClick={handleDeskRazorpayUpiCheckout}
                        className="w-full py-1.5 bg-white border border-[#1A6EC4] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white rounded text-[11.5px] font-semibold transition cursor-pointer"
                      >
                        Collect Now via Razorpay UPI Checkout
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          School Receiving UPI ID (for BHIM/GPay/PhonePe QR)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={schoolUpiId}
                            onChange={(e) => setSchoolUpiId(e.target.value)}
                            placeholder="e.g. schoolfees@okaxis"
                            className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                          />
                          <button
                            type="button"
                            disabled={upiActionLoading}
                            onClick={handleGenerateUpiQr}
                            className="px-3 py-1.5 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[11.5px] font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer shrink-0"
                          >
                            <QrCode size={12} />
                            {upiActionLoading ? 'Generating...' : 'Generate QR'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {upiGenerated && (
                    <div className="p-3 bg-white border border-slate-200 rounded space-y-2.5 text-center">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#0A4A8F]">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 size={13} className="text-[#26BFA3]" />
                          {upiGenerated.request?.mode === 'qr'
                            ? `Scan & Pay ₹${upiGenerated.request?.amount}`
                            : `Request Sent (#${upiGenerated.request?.requestId})`}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px]">
                          {upiGenerated.request?.status || 'Pending'}
                        </span>
                      </div>

                      {upiGenerated.collectNote && !upiGenerated.collectDispatched && upiGenerated.request?.mode === 'collect' && (
                        <div className="p-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-800 text-left">
                          <strong>Note ({upiGenerated.keyMode === 'test' ? 'Razorpay Test Mode' : 'Checkout Mode'}):</strong>{' '}
                          {upiGenerated.collectNote}
                        </div>
                      )}

                      {upiGenerated.qrCodeDataUrl && (
                        <div className="flex flex-col items-center gap-1.5">
                          <img
                            src={upiGenerated.qrCodeDataUrl}
                            alt="UPI Payment QR Code"
                            className="w-44 h-44 object-contain border border-slate-200 rounded p-1.5 bg-white"
                          />
                          <span className="text-[11px] text-slate-600">
                            Scan with GPay / PhonePe / Paytm • <strong>₹{upiGenerated.request?.amount}</strong>
                            {upiGenerated.schoolUpiId ? ` • To: ${upiGenerated.schoolUpiId}` : ''}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {upiGenerated.upiUri && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(upiGenerated.upiUri);
                              toast.success('UPI payment link copied');
                            }}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Copy size={11} /> Copy UPI Link
                          </button>
                        )}
                        {upiGenerated.request?.mode === 'collect' && (
                          <button
                            type="button"
                            disabled={upiActionLoading}
                            onClick={handleDeskRazorpayUpiCheckout}
                            className="px-2.5 py-1 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                          >
                            <CreditCard size={11} /> Trigger UPI Checkout
                          </button>
                        )}
                        {(upiGenerated.request?.razorpayOrderId ||
                          upiGenerated.request?.razorpayPaymentLinkId ||
                          upiGenerated.request?.razorpayQrId) && (
                          <button
                            type="button"
                            disabled={upiActionLoading}
                            onClick={() => handleCheckUpiStatus(upiGenerated.request?.requestId)}
                            className="px-2.5 py-1 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                          >
                            <RefreshCw size={11} /> Verify Payment Status
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                  Internal Remarks
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  placeholder="Txn ID or Receipt No..."
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-[2] py-2 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Complete Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Extra Charge Modal */}
      {activeModal === 'charge' && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] px-5 py-3.5 text-white flex justify-between items-center">
              <div>
                <h3 className="text-[15.5px] font-semibold">Apply New Charge</h3>
                <p className="text-[11px] text-white/80">
                  Adding to {targetMonth} invoice
                </p>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddCharge} className="p-5 space-y-4 text-left">
              <div>
                <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                  Charge Type / Name
                </label>
                <input
                  type="text"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  placeholder="e.g. Exam Fee, Library Fine"
                  value={formData.chargeName}
                  onChange={(e) =>
                    setFormData({ ...formData, chargeName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  placeholder="Brief details..."
                  value={formData.chargeDescription}
                  onChange={(e) =>
                    setFormData({ ...formData, chargeDescription: e.target.value })
                  }
                />
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-[2] py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Apply Charge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Apply Modal */}
      {activeModal === 'bulk' && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[calc(100vh-6.5rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] px-5 py-3.5 text-white flex justify-between items-center">
              <div>
                <h3 className="text-[15.5px] font-semibold">Bulk Charge Operation</h3>
                <p className="text-[11px] text-white/80">Apply to multiple students</p>
              </div>
              <button
                onClick={closeModal}
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={handleBulkApply}
              className="p-5 space-y-4 overflow-y-auto text-left"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Target Group
                    </label>
                    <select
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] outline-none cursor-pointer"
                      value={bulkData.type}
                      onChange={(e) =>
                        setBulkData({ ...bulkData, type: e.target.value, targetIds: [] })
                      }
                    >
                      <option value="all">Everyone</option>
                      <option value="class">Specific Grade</option>
                      <option value="section">Specific Section</option>
                      <option value="students">Specific Students</option>
                    </select>
                  </div>

                  {bulkData.type !== 'all' && (
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Select{' '}
                        {bulkData.type === 'class'
                          ? 'Grades'
                          : bulkData.type === 'section'
                          ? 'Sections'
                          : 'Students'}
                      </label>
                      <select
                        multiple
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded text-[12.5px] min-h-[110px]"
                        value={bulkData.targetIds}
                        onChange={(e) =>
                          setBulkData({
                            ...bulkData,
                            targetIds: Array.from(
                              e.target.selectedOptions,
                              (option) => option.value
                            ),
                          })
                        }
                      >
                        {bulkData.type === 'class' &&
                          Array.from(new Set(classes.map((c) => c.grade))).map((grade) => (
                            <option key={grade} value={grade}>
                              Grade {grade}
                            </option>
                          ))}
                        {bulkData.type === 'section' &&
                          classes.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.grade}-{c.section}
                            </option>
                          ))}
                        {bulkData.type === 'students' &&
                          fees.map((f) => (
                            <option key={f.student?._id} value={f.student?._id}>
                              {f.student?.name} ({f.student?.rollNum})
                            </option>
                          ))}
                      </select>
                      <p className="text-[10.5px] text-slate-400 mt-1">
                        Hold Ctrl/Cmd to multi-select
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Target Month
                    </label>
                    <select
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] outline-none cursor-pointer"
                      value={bulkData.month}
                      onChange={(e) => setBulkData({ ...bulkData, month: e.target.value })}
                    >
                      {months.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Charge Name
                    </label>
                    <input
                      type="text"
                      required
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                      placeholder="e.g. Annual Sports Fee"
                      value={bulkData.name}
                      onChange={(e) => setBulkData({ ...bulkData, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      required
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                      placeholder="0.00"
                      value={bulkData.amount}
                      onChange={(e) => setBulkData({ ...bulkData, amount: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Description
                    </label>
                    <textarea
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                      rows={3}
                      placeholder="Optional details..."
                      value={bulkData.description}
                      onChange={(e) =>
                        setBulkData({ ...bulkData, description: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-[2] py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold cursor-pointer"
                >
                  Execute Bulk Charge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {viewReceipt && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-[120] flex justify-center modal-overlay-safe"
          onClick={() => setViewReceipt(null)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div id="fee-receipt-content" className="p-6 space-y-5 text-left">
              <DocumentHeader
                schoolConfig={schoolConfig}
                docType="OFFICIAL FEE RECEIPT"
                docNumber={`RCP-${viewReceipt._id?.slice(-8).toUpperCase() || 'TXN'}`}
                docDate={new Date(viewReceipt.date).toLocaleDateString()}
                statusLabel="PAID"
                statusTone="teal"
                sessionLabel={selectedFee?.academicYear}
                compact
              />

              <div className="grid grid-cols-2 gap-4 bg-[#F2F5F8] border border-slate-200 rounded p-3 text-[12px]">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Student</div>
                  <div className="font-bold text-slate-900">
                    {selectedFee?.student?.name}
                  </div>
                  <div className="text-slate-600">
                    Roll #{selectedFee?.student?.rollNum} •{' '}
                    {selectedFee?.student?.sClass?.grade}-
                    {selectedFee?.student?.sClass?.section}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Payment Mode</div>
                  <div className="font-bold text-slate-800">{viewReceipt.paymentMethod}</div>
                  <div className="text-slate-500 text-[11px]">
                    Billing Month: {viewReceipt.month}
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded overflow-hidden text-[12.5px]">
                <div className="bg-[#0A4A8F] text-white px-3.5 py-2 flex justify-between text-[10.5px] font-bold uppercase tracking-wider">
                  <span>Particulars</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="p-3.5 space-y-2 bg-white">
                  <div className="flex justify-between">
                    <span className="text-slate-700 font-medium">
                      Fee Payment ({viewReceipt.month})
                    </span>
                    <span className="font-semibold text-slate-900">
                      ₹{Number(viewReceipt.amount || 0).toLocaleString()}
                    </span>
                  </div>
                  {viewReceipt.remarks && (
                    <div className="text-[11px] text-slate-500 italic">
                      Remarks: {viewReceipt.remarks}
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0A4A8F] text-[14px]">
                    <span>Total Paid</span>
                    <span>₹{Number(viewReceipt.amount || 0).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-200 flex justify-between items-end text-[10px] text-slate-500">
                <span>Generated via CampusGrid ERP</span>
                <div className="text-right">
                  <div className="w-36 border-b border-slate-400 mb-1 ml-auto" />
                  <span className="font-semibold uppercase tracking-wider">
                    Cashier / Authorized Signatory
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex gap-2.5">
              <button
                onClick={printReceipt}
                className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <IndianRupee size={14} /> Print / Save PDF
              </button>
              <button
                onClick={() => setViewReceipt(null)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageFees;
