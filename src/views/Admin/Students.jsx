'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, safeStorage } from '@/lib/routerCompat';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  FaUserPlus,
  FaCopy,
  FaTimes,
  FaInfoCircle,
  FaExchangeAlt,
  FaUserSlash,
  FaSearch,
  FaTrash,
  FaUserGraduate,
} from 'react-icons/fa';
import {
  Users,
  GraduationCap,
  UserPlus,
  School,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  SlidersHorizontal,
  RotateCcw,
  Bus,
  Edit3,
  Save,
  CreditCard,
  CheckSquare,
  Square,
  MapPin,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { AdmissionReceiptModal } from '@/components/DocumentHeader';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import Pagination, { paginateItems } from '@/components/Pagination';

const StudentDetailsModal = dynamic(() => import('@/components/StudentDetailsModal'), {
  loading: () => <Loader fullScreen text="Loading Student Profile..." />,
});
const MapPickerModal = dynamic(() => import('@/components/MapPickerModal'), {
  loading: () => <Loader fullScreen text="Loading Map..." />,
});

const initialAdmissionForm = {
  name: '',
  classId: '',
  gender: 'Male',
  guardianName: '',
  phone: '',
  transportMode: 'By Foot',
  bus: '',
  busStop: '',
  isNewStopRequest: false,
  bikeNumber: '',
  drivingLicense: '',
  hostelName: '',
  roomNumber: '',
  baseMonthlyFee: 5000,
  admissionFee: 0,
};

const OPTIONAL_BUILT_IN_LABELS = {
  gender: 'Gender',
  guardianName: 'Guardian Name',
  transportMode: 'Transport Mode',
  baseMonthlyFee: 'Base Monthly Fee (₹)',
  admissionFee: 'Admission Fee (₹)',
};

const initialNewFieldDraft = {
  label: '',
  type: 'text',
  placeholder: '',
  optionsText: '',
  required: false,
};

const Students = () => {
  const location = useLocation();
  const isAdmissionRoute = location.pathname.includes('/admission/register');

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Modal & View State (Collapsed by default, opens when toggled)
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [modalInitialEdit, setModalInitialEdit] = useState(false);
  const [showAdmissionForm, setShowAdmissionForm] = useState(false);

  // Bus Route Manager Modal State (Accessible to Admin & AdmissionCell)
  const [showBusManagerModal, setShowBusManagerModal] = useState(false);
  const [staffList, setStaffList] = useState([]);
  const [editingBusId, setEditingBusId] = useState(null);
  const [savingBus, setSavingBus] = useState(false);
  const [pinningStopIndex, setPinningStopIndex] = useState(null);
  const [busForm, setBusForm] = useState({
    busNumber: '',
    route: '',
    capacity: 40,
    driver: '',
    status: 'Active',
    stops: [{ stopName: '', fee: 0, lat: '', lng: '', pickupTime: '', dropTime: '' }],
  });

  // Customizable Admission Form Fields State (persisted in DB & localStorage until removed)
  const [customFields, setCustomFields] = useState(() => {
    try {
      const cached = safeStorage.getItem('campusGrid_studentCustomFields');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [hiddenFields, setHiddenFields] = useState(() => {
    try {
      const cached = safeStorage.getItem('campusGrid_studentHiddenFields');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [customValues, setCustomValues] = useState({});
  const [showFieldManager, setShowFieldManager] = useState(false);
  const [newFieldDraft, setNewFieldDraft] = useState(initialNewFieldDraft);
  const [savingFields, setSavingFields] = useState(false);

  // New Admission Form State
  const [admissionForm, setAdmissionForm] = useState(initialAdmissionForm);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [initialFeePrompt, setInitialFeePrompt] = useState(null);
  const [collectingInitialFee, setCollectingInitialFee] = useState(false);
  const [admissionReceiptPayload, setAdmissionReceiptPayload] = useState(null);

  // Enrollment & Cleanup Modal State
  const [showEnrollmentModal, setShowEnrollmentModal] = useState(false);
  const [enrollmentMode, setEnrollmentMode] = useState('transfer');
  const [sourceClass, setSourceClass] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [enrollmentSearchTerm, setEnrollmentSearchTerm] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [studentsPage, setStudentsPage] = useState(1);
  const [studentsPageSize, setStudentsPageSize] = useState(10);

  useEffect(() => {
    setStudentsPage(1);
  }, [searchTerm, classFilter]);

  const user = JSON.parse(safeStorage.getItem('user')) || {};
  const isAdmin = user.role === 'Admin';
  const canEditStudent = ['Admin', 'AdmissionCell'].includes(user.role);

  const fetchData = useCallback(async () => {
    try {
      const [studentsRes, classesRes, busesRes, fieldsRes, staffRes] =
        await Promise.allSettled([
          api.get('/student/getall'),
          api.get('/class/getall'),
          api.get('/management/bus/all'),
          api.get('/student/form-fields'),
          api.get('/management/staff/all'),
        ]);
      if (studentsRes.status === 'fulfilled') setStudents(studentsRes.value.data || []);
      if (classesRes.status === 'fulfilled') setClasses(classesRes.value.data || []);
      if (busesRes.status === 'fulfilled') setBuses(busesRes.value.data || []);
      if (fieldsRes.status === 'fulfilled') {
        const serverCustom = fieldsRes.value.data?.customFields || [];
        const serverHidden = fieldsRes.value.data?.hiddenFields || [];
        let cachedCustom = [];
        let cachedHidden = [];
        try {
          cachedCustom = JSON.parse(
            safeStorage.getItem('campusGrid_studentCustomFields') || '[]'
          );
          cachedHidden = JSON.parse(
            safeStorage.getItem('campusGrid_studentHiddenFields') || '[]'
          );
        } catch {
          cachedCustom = [];
          cachedHidden = [];
        }

        if (serverCustom.length === 0 && cachedCustom.length > 0) {
          setCustomFields(cachedCustom);
          setHiddenFields(cachedHidden);
          if (canEditStudent) {
            api
              .put('/student/form-fields', {
                customFields: cachedCustom,
                hiddenFields: cachedHidden,
              })
              .catch(() => {});
          }
        } else {
          setCustomFields(serverCustom);
          setHiddenFields(serverHidden);
          safeStorage.setItem(
            'campusGrid_studentCustomFields',
            JSON.stringify(serverCustom)
          );
          safeStorage.setItem(
            'campusGrid_studentHiddenFields',
            JSON.stringify(serverHidden)
          );
        }
      }
      if (staffRes.status === 'fulfilled') {
        const staffPayload = staffRes.value.data;
        const normalizedStaff = Array.isArray(staffPayload)
          ? staffPayload
          : Array.isArray(staffPayload?.otherStaff)
          ? staffPayload.otherStaff
          : [];
        setStaffList(normalizedStaff);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [canEditStudent]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const persistFormFields = async (nextCustomFields, nextHiddenFields, successMsg) => {
    setCustomFields(nextCustomFields);
    setHiddenFields(nextHiddenFields);
    safeStorage.setItem(
      'campusGrid_studentCustomFields',
      JSON.stringify(nextCustomFields)
    );
    safeStorage.setItem(
      'campusGrid_studentHiddenFields',
      JSON.stringify(nextHiddenFields)
    );

    setSavingFields(true);
    try {
      const res = await api.put('/student/form-fields', {
        customFields: nextCustomFields,
        hiddenFields: nextHiddenFields,
      });
      const savedCustom = res.data?.customFields || nextCustomFields;
      const savedHidden = res.data?.hiddenFields || nextHiddenFields;
      setCustomFields(savedCustom);
      setHiddenFields(savedHidden);
      safeStorage.setItem('campusGrid_studentCustomFields', JSON.stringify(savedCustom));
      safeStorage.setItem('campusGrid_studentHiddenFields', JSON.stringify(savedHidden));
      if (successMsg) toast.success(successMsg);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to sync fields to server; kept locally.');
    } finally {
      setSavingFields(false);
    }
  };

  const handleAddCustomField = async () => {
    const label = newFieldDraft.label.trim();
    if (!label) return toast.error('Enter a label for the new student input field.');

    const baseKey =
      label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'field';
    const existingKeys = new Set(customFields.map((f) => f.key));
    let key = baseKey;
    let suffix = 2;
    while (existingKeys.has(key)) {
      key = `${baseKey}_${suffix++}`;
    }

    const options =
      newFieldDraft.type === 'select'
        ? newFieldDraft.optionsText
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : [];

    if (newFieldDraft.type === 'select' && options.length === 0) {
      return toast.error('Provide comma-separated dropdown options (e.g. A+, B+, O+).');
    }

    const fieldObj = {
      key,
      label,
      type: newFieldDraft.type,
      placeholder: newFieldDraft.placeholder.trim(),
      options,
      required: newFieldDraft.required,
    };

    await persistFormFields([...customFields, fieldObj], hiddenFields, `Added "${label}" field`);
    setNewFieldDraft(initialNewFieldDraft);
  };

  const handleDeleteCustomField = async (key, label) => {
    const nextCustom = customFields.filter((f) => f.key !== key);
    setCustomValues((prev) => {
      const updated = { ...prev };
      delete updated[key];
      return updated;
    });
    await persistFormFields(nextCustom, hiddenFields, `Removed "${label}" field`);
  };

  const handleHideBuiltInField = async (fieldKey) => {
    if (hiddenFields.includes(fieldKey)) return;
    const nextHidden = [...hiddenFields, fieldKey];
    await persistFormFields(
      customFields,
      nextHidden,
      `Removed "${OPTIONAL_BUILT_IN_LABELS[fieldKey]}" from form`
    );
  };

  const handleRestoreBuiltInField = async (fieldKey) => {
    const nextHidden = hiddenFields.filter((k) => k !== fieldKey);
    await persistFormFields(
      customFields,
      nextHidden,
      `Restored "${OPTIONAL_BUILT_IN_LABELS[fieldKey]}" field`
    );
  };

  const handleRegisterStudent = async (e) => {
    e.preventDefault();
    if (!admissionForm.name || !admissionForm.classId || !admissionForm.phone) {
      return toast.error('Name, Class, and Phone are required.');
    }

    const missingCustom = customFields.find(
      (f) => f.required && !String(customValues[f.key] ?? '').trim()
    );
    if (missingCustom) {
      return toast.error(`${missingCustom.label} is required.`);
    }

    const customData = customFields.map((f) => ({
      key: f.key,
      label: f.label,
      value: customValues[f.key] ?? '',
    }));

    setSubmitting(true);
    try {
      const res = await api.post('/student/register', { ...admissionForm, customData });
      toast.success(res.data.message || 'Student registered successfully!');
      const creds = {
        name: res.data.student?.name || admissionForm.name,
        rollNum: res.data.student?.rollNum,
        student: res.data.student,
        feeData: res.data.fee,
        ...(res.data.credentials || {}),
      };
      setCreatedCredentials(creds);

      const aprilMonth = (res.data.fee?.monthlyFees || []).find(
        (m) => m.month === 'April'
      );
      const initialCharges = aprilMonth?.charges || [];
      const initialTotal = initialCharges.reduce(
        (sum, c) => sum + Number(c.amount || 0),
        0
      );
      setInitialFeePrompt({
        student: res.data.student,
        feeData: res.data.fee,
        credentials: creds,
        month: aprilMonth?.month || 'April',
        charges: initialCharges,
        selectedChargeIds: initialCharges.map((c) => c._id),
        amount: initialTotal,
        paymentMethod: 'Cash',
        remarks: 'Admission & initial fee collection',
      });

      setAdmissionForm(initialAdmissionForm);
      setCustomValues({});
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCollectInitialFee = async (e) => {
    e.preventDefault();
    if (!initialFeePrompt?.student?._id) return;
    const payAmount = Number(initialFeePrompt.amount || 0);
    if (!payAmount || payAmount <= 0) {
      return toast.error('Enter a valid amount or click Skip for Now.');
    }

    setCollectingInitialFee(true);
    try {
      await api.post(`/fee/update/${initialFeePrompt.student._id}`, {
        month: initialFeePrompt.month || 'April',
        amount: payAmount,
        paymentMethod: initialFeePrompt.paymentMethod,
        remarks: initialFeePrompt.remarks,
        selectedCharges: initialFeePrompt.selectedChargeIds,
      });
      toast.success(
        `Initial fee of ₹${payAmount.toLocaleString()} collected for ${initialFeePrompt.student.name}!`
      );
      setAdmissionReceiptPayload({
        student: initialFeePrompt.student,
        feeData: initialFeePrompt.feeData,
        credentials: initialFeePrompt.credentials,
        initialPayment: {
          amount: payAmount,
          paymentMethod: initialFeePrompt.paymentMethod,
          date: new Date().toISOString(),
        },
      });
      setInitialFeePrompt(null);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Initial fee collection failed');
    } finally {
      setCollectingInitialFee(false);
    }
  };

  const copyCredentials = () => {
    if (!createdCredentials) return;
    const text = `Student: ${createdCredentials.name}\nRoll No: ${createdCredentials.rollNum}\nEmail: ${createdCredentials.username}\nPassword: ${createdCredentials.password}`;
    navigator.clipboard.writeText(text);
    toast.success('Credentials copied to clipboard');
  };

  const handleTransfer = async () => {
    if (!sourceClass || !targetClass)
      return toast.error('Please select both source and target classes');
    if (sourceClass === targetClass)
      return toast.error('Source and target classes must be different');

    setSubmitting(true);
    try {
      const res = await api.post('/student/transfer-class', {
        sourceClassId: sourceClass,
        targetClassId: targetClass,
      });
      toast.success(res.data.message);
      setShowEnrollmentModal(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnassignAll = async () => {
    if (!sourceClass) return toast.error('Please select a class to unassign students from');
    if (!window.confirm('Are you sure you want to unassign ALL students from this class?'))
      return;

    setSubmitting(true);
    try {
      const res = await api.post('/student/unassign-class', { classId: sourceClass });
      toast.success(res.data.message);
      setShowEnrollmentModal(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unassignment failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStudent = async (id) => {
    if (
      !window.confirm(
        'CRITICAL: Deleting a student will PERMANENTLY remove their profile, access, fee records, attendance, and marks. This cannot be undone. Proceed?'
      )
    )
      return;

    setSubmitting(true);
    try {
      await api.delete(`/student/${id}`);
      toast.success('Student and all academic records removed.');
      fetchData();
    } catch {
      toast.error('Cleanup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewAdded = (updatedStudent) => {
    setStudents((prev) =>
      prev.map((s) => (s._id === updatedStudent._id ? updatedStudent : s))
    );
    setSelectedStudent(updatedStudent);
  };

  const handleStudentUpdated = (updatedStudent) => {
    setStudents((prev) =>
      prev.map((s) => (s._id === updatedStudent._id ? updatedStudent : s))
    );
    setSelectedStudent(updatedStudent);
  };

  const resetBusForm = () => {
    setEditingBusId(null);
    setPinningStopIndex(null);
    setBusForm({
      busNumber: '',
      route: '',
      capacity: 40,
      driver: '',
      status: 'Active',
      stops: [{ stopName: '', fee: 0, lat: '', lng: '', pickupTime: '', dropTime: '' }],
    });
  };

  const handleEditBusRoute = (bus) => {
    setEditingBusId(bus._id);
    setBusForm({
      busNumber: bus.busNumber || '',
      route: bus.route || '',
      capacity: bus.capacity || 40,
      driver: bus.driver?._id || bus.driver || '',
      status: bus.status || 'Active',
      stops:
        bus.stops && bus.stops.length > 0
          ? bus.stops.map((st) => ({
              stopName: st.stopName || '',
              fee: st.fee ?? 0,
              lat: st.lat ?? '',
              lng: st.lng ?? '',
              pickupTime: st.pickupTime || '',
              dropTime: st.dropTime || '',
            }))
          : [{ stopName: '', fee: 0, lat: '', lng: '', pickupTime: '', dropTime: '' }],
    });
  };

  const handleSaveBusRoute = async (e) => {
    e.preventDefault();
    if (!busForm.busNumber.trim() || !busForm.route.trim()) {
      return toast.error('Bus number and route name are required.');
    }

    const toCoord = (val, min, max) => {
      if (val === '' || val === null || val === undefined) return null;
      const n = Number(val);
      if (!Number.isFinite(n) || n < min || n > max) return null;
      return Number(n.toFixed(6));
    };

    const sanitizedStops = (busForm.stops || [])
      .filter((s) => String(s.stopName || '').trim())
      .map((s) => ({
        stopName: String(s.stopName).trim(),
        fee: Number(s.fee || 0),
        lat: toCoord(s.lat, -90, 90),
        lng: toCoord(s.lng, -180, 180),
        pickupTime: String(s.pickupTime || '').trim(),
        dropTime: String(s.dropTime || '').trim(),
      }));

    setSavingBus(true);
    try {
      const payload = {
        ...busForm,
        busNumber: busForm.busNumber.trim(),
        route: busForm.route.trim(),
        capacity: Number(busForm.capacity || 40),
        driver: busForm.driver || null,
        stops: sanitizedStops,
      };
      if (editingBusId) {
        const res = await api.put(`/management/bus/${editingBusId}`, payload);
        toast.success(res.data?.message || 'Bus route updated and synced!');
      } else {
        await api.post('/management/bus/add', payload);
        toast.success('Bus route added to fleet!');
      }
      resetBusForm();
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save bus route');
    } finally {
      setSavingBus(false);
    }
  };

  const handleDeleteBusRoute = async (busId) => {
    if (
      !window.confirm(
        'Delete this bus route? Assigned students will switch to By Foot and pending transport fees will be cleared.'
      )
    ) {
      return;
    }
    setSavingBus(true);
    try {
      const res = await api.delete(`/management/bus/${busId}`);
      toast.success(res.data?.message || 'Bus route deleted & synced');
      if (editingBusId === busId) resetBusForm();
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete bus route');
    } finally {
      setSavingBus(false);
    }
  };

  if (loading) return <Loader fullScreen text="Accessing Student Directory..." />;

  const maleCount = students.filter((s) => s.gender === 'Male').length;
  const femaleCount = students.filter((s) => s.gender === 'Female').length;
  const unassignedCount = students.filter((s) => !s.sClass).length;
  const selectedBusObj = buses.find((b) => b._id === admissionForm.bus);

  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.rollNum?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.user?.phone?.includes(searchTerm);
    const matchesClass =
      classFilter === 'All' ||
      (classFilter === 'Unassigned'
        ? !s.sClass
        : s.sClass?._id === classFilter || s.sClass === classFilter);
    return matchesSearch && matchesClass;
  });

  const paginatedStudents = paginateItems(filteredStudents, studentsPage, studentsPageSize);

  return (
    <div className="space-y-5 relative pb-10">
      {submitting && <Loader fullScreen text="Synchronizing Academic Registry..." />}

      {/* CampusGrid Top 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Students"
          value={students.length}
          subtitle={`Male: ${maleCount} • Female: ${femaleCount}`}
          icon={GraduationCap}
        />
        <KpiGradientCard
          variant="coral"
          title="Unassigned"
          value={unassignedCount}
          subtitle="Pending Class Assignment"
          icon={Users}
        />
        <KpiGradientCard
          variant="royal"
          title={isAdmissionRoute ? 'NEW ADMISSION' : 'STUDENT REGISTRY'}
          description="Register new scholars, initialize monthly fee ledgers, and manage class transfers."
          icon={UserPlus}
          onClick={() => setShowAdmissionForm((prev) => !prev)}
        />
        <KpiGradientCard
          variant="amber"
          title={`Active Classes : ${classes.length}`}
          icon={School}
          value={`${classes.length} Units`}
          subtitle="Click to open Enrollment & Cleanup"
          onClick={() => setShowEnrollmentModal(true)}
        />
      </div>

      {/* Collapsible New Student Admission Section (Collapsed by default, opens when toggled) */}
      <DashboardPanel
        title="New Student Admission"
        rightSlot={
          <div className="flex items-center gap-2">
            {showAdmissionForm && canEditStudent && (
              <button
                type="button"
                onClick={() => setShowFieldManager((prev) => !prev)}
                className={`px-2.5 py-1 rounded text-[11.5px] font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
                  showFieldManager
                    ? 'bg-[#0A4A8F] text-white border-[#0A4A8F]'
                    : 'bg-white text-[#1A6EC4] border-[#CFE4FB] hover:bg-[#F0F7FF]'
                }`}
              >
                <SlidersHorizontal size={12} />
                {showFieldManager ? 'Done Editing Fields' : 'Add / Delete Fields'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAdmissionForm((prev) => !prev)}
              className="px-3 py-1 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              {showAdmissionForm ? (
                <>
                  Collapse <ChevronUp size={14} />
                </>
              ) : (
                <>
                  <FaUserPlus size={11} /> Open Form <ChevronDown size={14} />
                </>
              )}
            </button>
          </div>
        }
      >
        {showAdmissionForm && (
          <div className="space-y-4">
            {/* Admin / Admission Cell Custom Field Builder */}
            {canEditStudent && showFieldManager && (
              <div className="p-3.5 bg-[#F0F7FF] border border-[#CFE4FB] rounded-md space-y-3 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-[12.5px] font-bold text-[#0A4A8F]">
                      Customize Student Admission Input Fields
                    </h4>
                    <p className="text-[11px] text-slate-600">
                      Add new fields for student data or click the trash icon on any optional/custom field below to delete it.
                    </p>
                  </div>
                  {savingFields && (
                    <span className="text-[11px] font-semibold text-[#1A6EC4]">
                      Saving schema...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Field Label *
                    </label>
                    <input
                      type="text"
                      value={newFieldDraft.label}
                      onChange={(e) =>
                        setNewFieldDraft({ ...newFieldDraft, label: e.target.value })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomField();
                        }
                      }}
                      placeholder="e.g. Aadhaar Number"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Input Type
                    </label>
                    <select
                      value={newFieldDraft.type}
                      onChange={(e) =>
                        setNewFieldDraft({ ...newFieldDraft, type: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none cursor-pointer"
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="date">Date</option>
                      <option value="select">Dropdown Select</option>
                      <option value="textarea">Long Text</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {newFieldDraft.type === 'select'
                        ? 'Options (comma-separated) *'
                        : 'Placeholder'}
                    </label>
                    {newFieldDraft.type === 'select' ? (
                      <input
                        type="text"
                        value={newFieldDraft.optionsText}
                        onChange={(e) =>
                          setNewFieldDraft({
                            ...newFieldDraft,
                            optionsText: e.target.value,
                          })
                        }
                        placeholder="e.g. A+, B+, O+"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                      />
                    ) : (
                      <input
                        type="text"
                        value={newFieldDraft.placeholder}
                        onChange={(e) =>
                          setNewFieldDraft({
                            ...newFieldDraft,
                            placeholder: e.target.value,
                          })
                        }
                        placeholder="Hint text..."
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none focus:border-[#1A6EC4]"
                      />
                    )}
                  </div>
                  <label className="inline-flex items-center gap-2 py-2 text-[12px] font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newFieldDraft.required}
                      onChange={(e) =>
                        setNewFieldDraft({
                          ...newFieldDraft,
                          required: e.target.checked,
                        })
                      }
                    />
                    Required field
                  </label>
                  <button
                    type="button"
                    disabled={savingFields}
                    onClick={handleAddCustomField}
                    className="px-3 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus size={14} /> Add Input Field
                  </button>
                </div>

                {hiddenFields.length > 0 && (
                  <div className="pt-2 border-t border-[#CFE4FB] flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Hidden Standard Fields:
                    </span>
                    {hiddenFields.map((fieldKey) => (
                      <button
                        key={fieldKey}
                        type="button"
                        disabled={savingFields}
                        onClick={() => handleRestoreBuiltInField(fieldKey)}
                        className="px-2 py-0.5 bg-white border border-[#CFE4FB] hover:border-[#1A6EC4] text-[#0A4A8F] rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={10} /> Restore {OPTIONAL_BUILT_IN_LABELS[fieldKey]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleRegisterStudent} className="space-y-4 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {/* Core Mandatory Fields */}
                <div>
                  <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                    Student Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={admissionForm.name}
                    onChange={(e) =>
                      setAdmissionForm({ ...admissionForm, name: e.target.value })
                    }
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                    Phone (Login Password) *
                  </label>
                  <input
                    type="text"
                    required
                    value={admissionForm.phone}
                    onChange={(e) =>
                      setAdmissionForm({ ...admissionForm, phone: e.target.value })
                    }
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                    Assign Class *
                  </label>
                  <select
                    required
                    value={admissionForm.classId}
                    onChange={(e) => {
                      const nextClassId = e.target.value;
                      const pickedClass = classes.find((c) => c._id === nextClassId);
                      setAdmissionForm((prev) => ({
                        ...prev,
                        classId: nextClassId,
                        ...(pickedClass?.feeStructure?.isConfigured
                          ? {
                              baseMonthlyFee: pickedClass.feeStructure.baseMonthlyFee ?? 5000,
                              admissionFee: pickedClass.feeStructure.admissionFee ?? 0,
                            }
                          : {}),
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none cursor-pointer"
                  >
                    <option value="">-- Select Class --</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>
                        Grade {c.grade} - {c.section}
                        {c.feeStructure?.isConfigured
                          ? ` (₹${c.feeStructure.baseMonthlyFee}/mo)`
                          : ''}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const picked = classes.find((c) => c._id === admissionForm.classId);
                    if (!picked?.feeStructure?.isConfigured) return null;
                    const paginatedStudents = paginateItems(filteredStudents, studentsPage, studentsPageSize);

  return (
                      <p className="text-[10.5px] font-medium text-[#1A6EC4] mt-1">
                        Fixed Class Structure: ₹{picked.feeStructure.baseMonthlyFee}/mo • Admission ₹
                        {picked.feeStructure.admissionFee || 0}
                        {(picked.feeStructure.extraCharges || []).length > 0
                          ? ` • +${picked.feeStructure.extraCharges.length} fixed charge(s)`
                          : ''}
                      </p>
                    );
                  })()}
                </div>

                {/* Optional Built-in Fields (Deletable/Restorable by Admin) */}
                {!hiddenFields.includes('gender') && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11.5px] font-semibold text-slate-600">
                        Gender
                      </label>
                      {canEditStudent && showFieldManager && (
                        <button
                          type="button"
                          onClick={() => handleHideBuiltInField('gender')}
                          className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                          title="Delete Gender field"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <select
                      value={admissionForm.gender}
                      onChange={(e) =>
                        setAdmissionForm({ ...admissionForm, gender: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none cursor-pointer"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                )}

                {!hiddenFields.includes('guardianName') && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11.5px] font-semibold text-slate-600">
                        Guardian Name
                      </label>
                      {canEditStudent && showFieldManager && (
                        <button
                          type="button"
                          onClick={() => handleHideBuiltInField('guardianName')}
                          className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                          title="Delete Guardian Name field"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={admissionForm.guardianName}
                      onChange={(e) =>
                        setAdmissionForm({
                          ...admissionForm,
                          guardianName: e.target.value,
                        })
                      }
                      placeholder="Parent / Guardian"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                    />
                  </div>
                )}

                {!hiddenFields.includes('transportMode') && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11.5px] font-semibold text-slate-600">
                        Transport Mode
                      </label>
                      {canEditStudent && showFieldManager && (
                        <button
                          type="button"
                          onClick={() => handleHideBuiltInField('transportMode')}
                          className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                          title="Delete Transport Mode field"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <select
                      value={admissionForm.transportMode}
                      onChange={(e) =>
                        setAdmissionForm({
                          ...admissionForm,
                          transportMode: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none cursor-pointer"
                    >
                      <option value="By Foot">By Foot</option>
                      <option value="Bus">School Bus</option>
                      <option value="Bicycle">Bicycle</option>
                      <option value="Bike">Bike</option>
                      <option value="Hostel">Hostel</option>
                    </select>
                  </div>
                )}

                {!hiddenFields.includes('baseMonthlyFee') && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11.5px] font-semibold text-slate-600">
                        Base Monthly Fee (₹)
                      </label>
                      {canEditStudent && showFieldManager && (
                        <button
                          type="button"
                          onClick={() => handleHideBuiltInField('baseMonthlyFee')}
                          className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                          title="Delete Base Monthly Fee field"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={admissionForm.baseMonthlyFee}
                      onChange={(e) =>
                        setAdmissionForm({
                          ...admissionForm,
                          baseMonthlyFee: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                    />
                  </div>
                )}

                {!hiddenFields.includes('admissionFee') && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11.5px] font-semibold text-slate-600">
                        Admission Fee (₹)
                      </label>
                      {canEditStudent && showFieldManager && (
                        <button
                          type="button"
                          onClick={() => handleHideBuiltInField('admissionFee')}
                          className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                          title="Delete Admission Fee field"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={admissionForm.admissionFee}
                      onChange={(e) =>
                        setAdmissionForm({
                          ...admissionForm,
                          admissionFee: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                    />
                  </div>
                )}

                {/* Dynamic Admin Custom Student Input Fields */}
                {customFields.map((field) => (
                  <div
                    key={field.key}
                    className={
                      field.type === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : ''
                    }
                  >
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11.5px] font-semibold text-slate-600">
                        {field.label} {field.required ? '*' : ''}
                      </label>
                      {canEditStudent && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomField(field.key, field.label)}
                          className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                          title={`Delete ${field.label}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                    {field.type === 'select' ? (
                      <select
                        required={field.required}
                        value={customValues[field.key] ?? ''}
                        onChange={(e) =>
                          setCustomValues({
                            ...customValues,
                            [field.key]: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none cursor-pointer"
                      >
                        <option value="">-- Select {field.label} --</option>
                        {(field.options || []).map((opt, idx) => (
                          <option key={idx} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        rows={2}
                        required={field.required}
                        value={customValues[field.key] ?? ''}
                        onChange={(e) =>
                          setCustomValues({
                            ...customValues,
                            [field.key]: e.target.value,
                          })
                        }
                        placeholder={field.placeholder || `Enter ${field.label}`}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                      />
                    ) : (
                      <input
                        type={field.type || 'text'}
                        required={field.required}
                        value={customValues[field.key] ?? ''}
                        onChange={(e) =>
                          setCustomValues({
                            ...customValues,
                            [field.key]: e.target.value,
                          })
                        }
                        placeholder={field.placeholder || `Enter ${field.label}`}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Conditional Transport Subfields */}
              {!hiddenFields.includes('transportMode') &&
                admissionForm.transportMode === 'Bus' && (
                  <div className="p-3 bg-[#F0F7FF] rounded border border-[#CFE4FB] space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Bus Route
                        </label>
                        <select
                          value={admissionForm.bus}
                          onChange={(e) =>
                            setAdmissionForm({
                              ...admissionForm,
                              bus: e.target.value,
                              busStop: '',
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                        >
                          <option value="">Select Bus</option>
                          {buses.map((b) => (
                            <option key={b._id} value={b._id}>
                              #{b.busNumber} ({b.route})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Bus Stop
                        </label>
                        {selectedBusObj?.stops?.length > 0 &&
                        !admissionForm.isNewStopRequest ? (
                          <select
                            value={admissionForm.busStop}
                            onChange={(e) =>
                              setAdmissionForm({
                                ...admissionForm,
                                busStop: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                          >
                            <option value="">Select Stop</option>
                            {selectedBusObj.stops.map((st, idx) => (
                              <option key={idx} value={st.stopName}>
                                {st.stopName} (₹{st.fee}/mo)
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={admissionForm.busStop}
                            onChange={(e) =>
                              setAdmissionForm({
                                ...admissionForm,
                                busStop: e.target.value,
                              })
                            }
                            placeholder="Stop name..."
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                          />
                        )}
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 text-[11.5px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={admissionForm.isNewStopRequest}
                        onChange={(e) =>
                          setAdmissionForm({
                            ...admissionForm,
                            isNewStopRequest: e.target.checked,
                          })
                        }
                      />
                      Request new bus stop (notifies Management Cell)
                    </label>
                  </div>
                )}

              {!hiddenFields.includes('transportMode') &&
                admissionForm.transportMode === 'Bike' && (
                  <div className="grid grid-cols-2 gap-2.5 p-3 bg-slate-50 rounded border border-slate-200">
                    <input
                      type="text"
                      placeholder="Bike Number"
                      value={admissionForm.bikeNumber}
                      onChange={(e) =>
                        setAdmissionForm({ ...admissionForm, bikeNumber: e.target.value })
                      }
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Driving License No."
                      value={admissionForm.drivingLicense}
                      onChange={(e) =>
                        setAdmissionForm({
                          ...admissionForm,
                          drivingLicense: e.target.value,
                        })
                      }
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                    />
                  </div>
                )}

              {!hiddenFields.includes('transportMode') &&
                admissionForm.transportMode === 'Hostel' && (
                  <div className="grid grid-cols-2 gap-2.5 p-3 bg-slate-50 rounded border border-slate-200">
                    <input
                      type="text"
                      placeholder="Hostel Name"
                      value={admissionForm.hostelName}
                      onChange={(e) =>
                        setAdmissionForm({ ...admissionForm, hostelName: e.target.value })
                      }
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Room Number"
                      value={admissionForm.roomNumber}
                      onChange={(e) =>
                        setAdmissionForm({ ...admissionForm, roomNumber: e.target.value })
                      }
                      className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-[12.5px] outline-none"
                    />
                  </div>
                )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <p className="text-[11px] text-slate-400">
                  Core fields (*) are required for student login & class enrollment.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[13px] font-semibold transition inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FaUserPlus size={14} /> Enroll Student & Initialize Fees
                </button>
              </div>
            </form>

            {createdCredentials && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded text-left space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-emerald-800">
                    Login Credentials Generated
                  </span>
                  <div className="flex items-center gap-3">
                    {createdCredentials.student && (
                      <button
                        type="button"
                        onClick={() =>
                          setAdmissionReceiptPayload({
                            student: createdCredentials.student,
                            feeData: createdCredentials.feeData,
                            credentials: createdCredentials,
                          })
                        }
                        className="text-[11.5px] font-semibold text-white bg-[#0A4A8F] hover:bg-[#083B73] px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CreditCard size={11} /> Official Admission Receipt
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={copyCredentials}
                      className="text-[11.5px] font-semibold text-[#1A6EC4] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FaCopy size={11} /> Copy
                    </button>
                  </div>
                </div>
                <div className="text-[12px] text-emerald-900 flex flex-wrap gap-x-6 gap-y-1">
                  <div>
                    <strong>Roll No:</strong> #{createdCredentials.rollNum}
                  </div>
                  <div>
                    <strong>Email:</strong> {createdCredentials.username}
                  </div>
                  <div>
                    <strong>Password:</strong> {createdCredentials.password}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </DashboardPanel>

      {/* Main CampusGrid Body: Verified Student Registry */}
      <div>
        <DashboardPanel
          title="Verified Student Registry"
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              {canEditStudent && (
                <button
                  type="button"
                  onClick={() => setShowBusManagerModal(true)}
                  className="px-3 py-1.5 bg-[#F2A900] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bus size={13} /> Bus Routes ({buses.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAdmissionForm((prev) => !prev)}
                className="px-3 py-1.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FaUserPlus size={12} /> {showAdmissionForm ? 'Hide Admission' : 'New Admission'}
              </button>
              <button
                type="button"
                onClick={() => setShowEnrollmentModal(true)}
                className="px-3 py-1.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FaExchangeAlt size={11} /> Transfer / Cleanup
              </button>
            </div>
          }
        >
            {/* Search & Class Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
              <div className="relative flex-1">
                <FaSearch
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={13}
                />
                <input
                  type="text"
                  placeholder="Search by name, roll number, or phone..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[12.5px] font-medium text-slate-700 outline-none cursor-pointer"
              >
                <option value="All">All Classes ({students.length})</option>
                <option value="Unassigned">Unassigned ({unassignedCount})</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    Grade {c.grade}-{c.section}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto custom-scrollbar border border-slate-200 rounded">
              <table className="min-w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11.5px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4 text-center">Class</th>
                    <th className="py-2.5 px-4">Gender</th>
                    <th className="py-2.5 px-4">Credentials & Contact</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedStudents.items.map((student) => (
                    <tr
                      key={student._id}
                      onClick={() => {
                        setSelectedStudent(student);
                        setModalInitialEdit(false);
                        setShowDetailsModal(true);
                      }}
                      className="hover:bg-[#F0F7FF]/60 transition cursor-pointer"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded bg-[#EBF4FF] text-[#1A6EC4] flex items-center justify-center font-bold text-[12.5px] shrink-0">
                            {student.name?.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 truncate">
                              {student.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              #{student.rollNum}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            student.sClass
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {student.sClass
                            ? `${student.sClass.grade}-${student.sClass.section}`
                            : 'Unassigned'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 text-[12.5px]">
                        {student.gender || '—'}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="text-[12px] text-slate-700">
                          {student.user?.email}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Ph: {student.user?.phone || 'N/A'}
                          {student.transportMode === 'Bus' && student.bus?.busNumber
                            ? ` • Bus #${student.bus.busNumber}${
                                student.busStop ? ` (${student.busStop})` : ''
                              }`
                            : student.transportMode
                            ? ` • ${student.transportMode}`
                            : ''}
                        </div>
                      </td>
                      <td
                        className="py-2.5 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedStudent(student);
                              setModalInitialEdit(false);
                              setShowDetailsModal(true);
                            }}
                            className="p-1.5 rounded bg-[#F0F7FF] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white transition cursor-pointer"
                            title="View Profile & Fee Ledger"
                          >
                            <FaInfoCircle size={14} />
                          </button>
                          {canEditStudent && (
                            <button
                              onClick={() => {
                                setSelectedStudent(student);
                                setModalInitialEdit(true);
                                setShowDetailsModal(true);
                              }}
                              className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-[#26BFA3] hover:text-white transition cursor-pointer"
                              title="Edit Student Details & Bus Route"
                            >
                              <Edit3 size={13} />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              onClick={() => handleDeleteStudent(student._id)}
                              className="p-1.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                              title="Delete Student"
                            >
                              <FaTrash size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredStudents.length === 0 && (
                <div className="py-12 text-center space-y-2 text-slate-400">
                  <FaUserGraduate size={28} className="mx-auto text-slate-300" />
                  <p className="text-[13px]">No students match your filter.</p>
                </div>
              )}
              <Pagination
                totalItems={filteredStudents.length}
                currentPage={paginatedStudents.currentPage}
                pageSize={studentsPageSize}
                onPageChange={setStudentsPage}
                onPageSizeChange={setStudentsPageSize}
                itemLabel="students"
              />
            </div>
          </DashboardPanel>
        </div>

      {/* Enrollment Management Modal */}
      {showEnrollmentModal && (
        <div
          className="fixed inset-0 z-[120] flex justify-center bg-slate-900/55 backdrop-blur-xs modal-overlay-safe"
          onClick={() => setShowEnrollmentModal(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center">
              <div>
                <h2 className="text-[15.5px] font-semibold">
                  Class Transfers & Registry Cleanup
                </h2>
                <p className="text-[11px] text-white/75">
                  Bulk transfer students between classes or unassign a class
                </p>
              </div>
              <button
                onClick={() => setShowEnrollmentModal(false)}
                className="p-1.5 hover:bg-white/15 rounded cursor-pointer"
              >
                <FaTimes size={15} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex bg-slate-100 p-1 rounded border border-slate-200">
                <button
                  onClick={() => setEnrollmentMode('transfer')}
                  className={`flex-1 py-2 rounded text-[12px] font-semibold transition flex items-center justify-center gap-2 cursor-pointer ${
                    enrollmentMode === 'transfer'
                      ? 'bg-[#1A6EC4] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FaExchangeAlt size={12} /> Transfer Class
                </button>
                <button
                  onClick={() => setEnrollmentMode('unassign')}
                  className={`flex-1 py-2 rounded text-[12px] font-semibold transition flex items-center justify-center gap-2 cursor-pointer ${
                    enrollmentMode === 'unassign'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FaUserSlash size={12} /> Mass Unassign
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-left">
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Source Class
                    </label>
                    <select
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] outline-none"
                      value={sourceClass}
                      onChange={(e) => setSourceClass(e.target.value)}
                    >
                      <option value="">Select Origin Class</option>
                      {classes.map((cls) => (
                        <option key={cls._id} value={cls._id}>
                          Grade {cls.grade}-{cls.section}
                        </option>
                      ))}
                    </select>
                  </div>

                  {sourceClass && (
                    <div className="space-y-2">
                      <div className="relative">
                        <FaSearch
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          size={12}
                        />
                        <input
                          type="text"
                          placeholder="Filter students in origin..."
                          className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-[12px] outline-none"
                          value={enrollmentSearchTerm}
                          onChange={(e) => setEnrollmentSearchTerm(e.target.value)}
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto border border-slate-200 rounded divide-y divide-slate-100">
                        {students
                          .filter(
                            (s) =>
                              (s.sClass?._id === sourceClass || s.sClass === sourceClass) &&
                              (s.name
                                .toLowerCase()
                                .includes(enrollmentSearchTerm.toLowerCase()) ||
                                s.rollNum
                                  .toLowerCase()
                                  .includes(enrollmentSearchTerm.toLowerCase()))
                          )
                          .map((student) => (
                            <div
                              key={student._id}
                              className="px-3 py-2 flex justify-between items-center text-[12.5px]"
                            >
                              <span className="font-medium text-slate-800">
                                {student.name}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono">
                                #{student.rollNum}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between space-y-4">
                  {enrollmentMode === 'transfer' ? (
                    <>
                      <div>
                        <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                          Destination Class
                        </label>
                        <select
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] outline-none"
                          value={targetClass}
                          onChange={(e) => setTargetClass(e.target.value)}
                        >
                          <option value="">Select Target Class</option>
                          {classes.map((cls) => (
                            <option key={cls._id} value={cls._id}>
                              Grade {cls.grade}-{cls.section}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        onClick={handleTransfer}
                        disabled={submitting || !sourceClass || !targetClass}
                        className="w-full py-2.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        <FaExchangeAlt size={12} /> Execute Transfer
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="p-3.5 bg-rose-50 rounded border border-rose-200 text-[12px] text-rose-700 leading-relaxed">
                        <strong className="block mb-1">Institutional Policy</strong>
                        Clears student class links for the selected origin class. Academic
                        history is retained and students appear as "Unassigned".
                      </div>
                      <button
                        onClick={handleUnassignAll}
                        disabled={submitting || !sourceClass}
                        className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[12.5px] font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        <FaUserSlash size={12} /> Execute Unassign
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bus Routes & Stops Manager Modal (Admin & Admission Cell) */}
      {showBusManagerModal && (
        <div
          className="fixed inset-0 z-[120] flex justify-center bg-slate-900/55 backdrop-blur-xs modal-overlay-safe"
          onClick={() => setShowBusManagerModal(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[calc(100vh-6.5rem)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[15.5px] font-semibold flex items-center gap-2">
                  <Bus size={17} /> Admission Cell — Bus Routes & Stops Manager
                </h2>
                <p className="text-[11px] text-white/75">
                  Editing a route or stop fee automatically syncs across assigned students and fee ledgers
                </p>
              </div>
              <button
                onClick={() => setShowBusManagerModal(false)}
                className="p-1.5 hover:bg-white/15 rounded cursor-pointer"
              >
                <FaTimes size={15} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5 text-left">
              {/* Left: Existing Bus Routes List */}
              <div className="lg:col-span-6 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12.5px] font-bold text-slate-700 uppercase tracking-wider">
                    Active Fleet & Routes ({buses.length})
                  </h3>
                  {editingBusId && (
                    <button
                      type="button"
                      onClick={resetBusForm}
                      className="text-[11.5px] font-semibold text-[#1A6EC4] hover:underline cursor-pointer"
                    >
                      + New Bus Route
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {buses.length > 0 ? (
                    buses.map((b) => {
                      const assignedCount = students.filter(
                        (st) => st.bus?._id === b._id || st.bus === b._id
                      ).length;
                      const paginatedStudents = paginateItems(filteredStudents, studentsPage, studentsPageSize);

  return (
                        <div
                          key={b._id}
                          className={`p-3 rounded border transition ${
                            editingBusId === b._id
                              ? 'border-[#1A6EC4] bg-[#F0F7FF]'
                              : 'border-slate-200 bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[13.5px] font-bold text-slate-800">
                                Bus #{b.busNumber} — {b.route}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {assignedCount}/{b.capacity || 40} students • {b.status || 'Active'}
                                {b.driver?.name ? ` • Driver: ${b.driver.name}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleEditBusRoute(b)}
                                className="p-1.5 bg-white border border-slate-200 hover:border-[#1A6EC4] text-[#1A6EC4] rounded cursor-pointer"
                                title="Edit Bus Route & Stops"
                              >
                                <Edit3 size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBusRoute(b._id)}
                                className="p-1.5 bg-white border border-slate-200 hover:border-rose-500 text-rose-600 rounded cursor-pointer"
                                title="Delete Bus Route"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {(b.stops || []).length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {b.stops.map((st, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[10.5px] text-slate-700 inline-flex items-center gap-1"
                                  title={
                                    st.lat != null && st.lng != null
                                      ? `GPS: ${st.lat}, ${st.lng}`
                                      : 'No GPS coordinates'
                                  }
                                >
                                  {st.stopName} (₹{st.fee}/mo)
                                  {st.lat != null && st.lng != null && (
                                    <MapPin size={10} className="text-[#26BFA3]" />
                                  )}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-10 text-center text-[12.5px] text-slate-400 border border-dashed border-slate-200 rounded">
                      No bus routes added yet. Create one using the form.
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Add / Edit Bus Route Form */}
              <form
                onSubmit={handleSaveBusRoute}
                className="lg:col-span-6 p-4 bg-[#F2F5F8] border border-slate-200 rounded space-y-3 h-fit"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="text-[13.5px] font-bold text-[#0A4A8F]">
                    {editingBusId ? 'Edit Bus Route' : 'Add New Bus Route'}
                  </h3>
                  {editingBusId && (
                    <button
                      type="button"
                      onClick={resetBusForm}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Bus Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={busForm.busNumber}
                      onChange={(e) =>
                        setBusForm({ ...busForm, busNumber: e.target.value })
                      }
                      placeholder="e.g. BUS-01"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Capacity
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={busForm.capacity}
                      onChange={(e) =>
                        setBusForm({ ...busForm, capacity: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                    />
                  </div>
                </div>

                <div className="text-[12.5px]">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Route Name / Description *
                  </label>
                  <input
                    type="text"
                    required
                    value={busForm.route}
                    onChange={(e) => setBusForm({ ...busForm, route: e.target.value })}
                    placeholder="e.g. City Center - North Campus"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Driver (Optional)
                    </label>
                    <select
                      value={busForm.driver}
                      onChange={(e) => setBusForm({ ...busForm, driver: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none cursor-pointer"
                    >
                      <option value="">-- Unassigned --</option>
                      {(Array.isArray(staffList) ? staffList : []).map((st) => (
                        <option key={st._id} value={st._id}>
                          {st.name} ({st.role || st.designation || 'Staff'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Status
                    </label>
                    <select
                      value={busForm.status}
                      onChange={(e) => setBusForm({ ...busForm, status: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none cursor-pointer"
                    >
                      <option value="Active">Active</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                {/* Bus Stops Editor */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-600 uppercase">
                      Route Stops, Fee (₹) &amp; Coordinates
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setBusForm((prev) => ({
                          ...prev,
                          stops: [
                            ...prev.stops,
                            { stopName: '', fee: 0, lat: '', lng: '', pickupTime: '', dropTime: '' },
                          ],
                        }))
                      }
                      className="text-[11px] font-semibold text-[#1A6EC4] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={11} /> Add Stop
                    </button>
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                    {busForm.stops.map((st, idx) => {
                      const hasCoords =
                        String(st.lat ?? '').trim() !== '' && String(st.lng ?? '').trim() !== '';
                      return (
                        <div
                          key={idx}
                          className="p-2 bg-white border border-slate-200 rounded space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              placeholder="Stop name"
                              value={st.stopName}
                              onChange={(e) => {
                                const updated = [...busForm.stops];
                                updated[idx] = { ...updated[idx], stopName: e.target.value };
                                setBusForm({ ...busForm, stops: updated });
                              }}
                              className="flex-1 min-w-0 px-2.5 py-1 bg-white border border-slate-200 rounded text-[12px] outline-none focus:border-[#1A6EC4]"
                            />
                            <input
                              type="number"
                              min="0"
                              placeholder="Fee ₹"
                              value={st.fee}
                              onChange={(e) => {
                                const updated = [...busForm.stops];
                                updated[idx] = { ...updated[idx], fee: e.target.value };
                                setBusForm({ ...busForm, stops: updated });
                              }}
                              className="w-20 px-2 py-1 bg-white border border-slate-200 rounded text-[12px] outline-none focus:border-[#1A6EC4]"
                            />
                            <button
                              type="button"
                              onClick={() => setPinningStopIndex(idx)}
                              title="Pick stop location on Street/Satellite map"
                              className={`px-2 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                                hasCoords
                                  ? 'bg-[#26BFA3]/15 border-[#26BFA3] text-[#147a67]'
                                  : 'bg-[#EBF3FC] border-[#C7DDF7] text-[#0A4A8F] hover:bg-[#0A4A8F] hover:text-white'
                              }`}
                            >
                              <MapPin size={11} /> {hasCoords ? 'Pinned' : 'Map'}
                            </button>
                            {busForm.stops.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setBusForm((prev) => ({
                                    ...prev,
                                    stops: prev.stops.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="Latitude (or paste Lat, Lng)"
                              value={st.lat ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const pair = raw
                                  .trim()
                                  .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
                                const updated = [...busForm.stops];
                                updated[idx] = pair
                                  ? { ...updated[idx], lat: pair[1], lng: pair[2] }
                                  : { ...updated[idx], lat: raw };
                                setBusForm({ ...busForm, stops: updated });
                              }}
                              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono outline-none focus:border-[#1A6EC4]"
                            />
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="Longitude (e.g. 77.2090)"
                              value={st.lng ?? ''}
                              onChange={(e) => {
                                const updated = [...busForm.stops];
                                updated[idx] = { ...updated[idx], lng: e.target.value };
                                setBusForm({ ...busForm, stops: updated });
                              }}
                              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono outline-none focus:border-[#1A6EC4]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingBus}
                  className="w-full py-2 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Save size={14} />
                  {savingBus
                    ? 'Saving & Syncing...'
                    : editingBusId
                    ? 'Update Bus Route & Sync'
                    : 'Add Bus Route'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Optional Skipable Admission & Initial Fee Modal */}
      {initialFeePrompt && (
        <div
          className="fixed inset-0 z-[130] flex justify-center bg-slate-900/55 backdrop-blur-xs modal-overlay-safe"
          onClick={() => setInitialFeePrompt(null)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[calc(100vh-6.5rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A4A8F] text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-[15.5px] font-semibold flex items-center gap-2">
                  <CreditCard size={16} /> Collect Admission & Initial Fee (Optional)
                </h2>
                <p className="text-[11px] text-white/80">
                  {initialFeePrompt.student?.name} (#{initialFeePrompt.student?.rollNum}) enrolled — collect now or skip for later
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInitialFeePrompt(null)}
                className="p-1.5 hover:bg-white/15 rounded cursor-pointer"
                title="Skip & Close"
              >
                <FaTimes size={15} />
              </button>
            </div>

            <form
              onSubmit={handleCollectInitialFee}
              className="p-5 overflow-y-auto space-y-4 text-left"
            >
              {/* Student Credentials Quick Box */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded flex items-center justify-between gap-2 text-[12px] text-emerald-900">
                <div>
                  <div className="font-bold text-emerald-800">
                    Student Enrolled • Roll #{initialFeePrompt.credentials?.rollNum}
                  </div>
                  <div>
                    Login: {initialFeePrompt.credentials?.username} • Pass:{' '}
                    {initialFeePrompt.credentials?.password}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyCredentials}
                  className="px-2.5 py-1 bg-white border border-emerald-200 text-[#1A6EC4] rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <FaCopy size={11} /> Copy
                </button>
              </div>

              {/* Initial Charges Tick List */}
              {initialFeePrompt.charges?.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-[11.5px] font-semibold text-slate-600">
                    Admission & Initial Charges ({initialFeePrompt.month})
                  </label>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {initialFeePrompt.charges.map((ch) => {
                      const isChecked = initialFeePrompt.selectedChargeIds.includes(ch._id);
                      const paginatedStudents = paginateItems(filteredStudents, studentsPage, studentsPageSize);

  return (
                        <button
                          key={ch._id}
                          type="button"
                          onClick={() => {
                            setInitialFeePrompt((prev) => {
                              const already = prev.selectedChargeIds.includes(ch._id);
                              const nextIds = already
                                ? prev.selectedChargeIds.filter((id) => id !== ch._id)
                                : [...prev.selectedChargeIds, ch._id];
                              const nextAmt = already
                                ? Math.max(0, Number(prev.amount || 0) - Number(ch.amount || 0))
                                : Number(prev.amount || 0) + Number(ch.amount || 0);
                              return {
                                ...prev,
                                selectedChargeIds: nextIds,
                                amount: nextAmt,
                              };
                            });
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded border text-[12.5px] transition cursor-pointer ${
                            isChecked
                              ? 'bg-[#F0F7FF] border-[#1A6EC4] text-[#0A4A8F]'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium">
                            {isChecked ? (
                              <CheckSquare size={14} className="text-[#1A6EC4] shrink-0" />
                            ) : (
                              <Square size={14} className="text-slate-400 shrink-0" />
                            )}
                            {ch.name}
                          </span>
                          <span className="font-semibold">₹{ch.amount}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                    Amount Paying Now (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={initialFeePrompt.amount}
                    onChange={(e) =>
                      setInitialFeePrompt({ ...initialFeePrompt, amount: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={initialFeePrompt.paymentMethod}
                    onChange={(e) =>
                      setInitialFeePrompt({
                        ...initialFeePrompt,
                        paymentMethod: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] outline-none cursor-pointer"
                  >
                    <option>Cash</option>
                    <option>UPI</option>
                    <option>Card</option>
                    <option>Online</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                  Remarks / Reference No.
                </label>
                <input
                  type="text"
                  value={initialFeePrompt.remarks}
                  onChange={(e) =>
                    setInitialFeePrompt({ ...initialFeePrompt, remarks: e.target.value })
                  }
                  placeholder="Receipt / UTR / Cash desk note..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                />
              </div>

              <div className="flex gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const skipped = initialFeePrompt;
                    setInitialFeePrompt(null);
                    if (skipped?.student) {
                      setAdmissionReceiptPayload({
                        student: skipped.student,
                        feeData: skipped.feeData,
                        credentials: skipped.credentials,
                        initialPayment: { amount: 0, date: new Date().toISOString() },
                      });
                    }
                  }}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[12px] font-semibold cursor-pointer"
                >
                  Skip & Print Receipt
                </button>
                <button
                  type="submit"
                  disabled={collectingInitialFee || Number(initialFeePrompt.amount || 0) <= 0}
                  className="flex-[2] py-2.5 bg-[#26BFA3] hover:opacity-90 text-white rounded text-[12.5px] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {collectingInitialFee
                    ? 'Recording Fee...'
                    : `Collect ₹${Number(initialFeePrompt.amount || 0).toLocaleString()} & Complete`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Admission Receipt Modal */}
      {admissionReceiptPayload?.student && (
        <AdmissionReceiptModal
          student={admissionReceiptPayload.student}
          feeData={admissionReceiptPayload.feeData}
          initialPayment={admissionReceiptPayload.initialPayment}
          credentials={admissionReceiptPayload.credentials}
          onClose={() => setAdmissionReceiptPayload(null)}
        />
      )}

      {/* Student Details Modal */}
      {showDetailsModal && selectedStudent && (
        <StudentDetailsModal
          student={selectedStudent}
          initialEditMode={modalInitialEdit}
          onClose={() => {
            setShowDetailsModal(false);
            setModalInitialEdit(false);
          }}
          onReviewAdded={handleReviewAdded}
          onStudentUpdated={handleStudentUpdated}
        />
      )}

      {/* Map Picker Modal for Bus Stops */}
      {pinningStopIndex !== null && (
        <MapPickerModal
          initialCoords={
            String(busForm.stops[pinningStopIndex]?.lat ?? '').trim() !== '' &&
            String(busForm.stops[pinningStopIndex]?.lng ?? '').trim() !== ''
              ? {
                  lat: Number(busForm.stops[pinningStopIndex].lat),
                  lng: Number(busForm.stops[pinningStopIndex].lng),
                }
              : null
          }
          stopLabel={busForm.stops[pinningStopIndex]?.stopName || `Stop #${pinningStopIndex + 1}`}
          onSelect={({ coords }) => {
            setBusForm((prev) => ({
              ...prev,
              stops: prev.stops.map((s, idx) =>
                idx === pinningStopIndex ? { ...s, lat: coords.lat, lng: coords.lng } : s
              ),
            }));
            setPinningStopIndex(null);
            toast.success('Stop coordinates pinned from map!');
          }}
          onClose={() => setPinningStopIndex(null)}
        />
      )}
    </div>
  );
};

export default Students;
