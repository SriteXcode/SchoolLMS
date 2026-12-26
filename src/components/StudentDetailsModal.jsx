'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect } from 'react';
import {
  FaStar,
  FaRegStar,
  FaTimes,
  FaQuoteLeft,
  FaPlus,
  FaAward,
  FaExchangeAlt,
  FaCreditCard,
  FaFileInvoiceDollar,
  FaPrint,
  FaReceipt,
} from 'react-icons/fa';
import { AlertCircle, CheckCircle2, Edit3, Save, Bus as BusIcon, Camera } from 'lucide-react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import Loader from './Loader';
import DocumentHeader, {
  AdmissionReceiptModal,
} from './DocumentHeader';
import { printDocumentElement } from '@/utils/documentPrint';

const StudentDetailsModal = ({
  student,
  onClose,
  onReviewAdded,
  onStudentUpdated,
  initialEditMode = false,
}) => {
  const [studentStats, setStudentStats] = useState({ percentage: 0, present: 0, total: 0 });
  const [studentMarks, setStudentMarks] = useState([]);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [loading, setLoading] = useState(true);

  // Admin / Admission Migration & Edit State
  const [allClasses, setAllClasses] = useState([]);
  const [allBuses, setAllBuses] = useState([]);
  const [schoolCustomFields, setSchoolCustomFields] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(initialEditMode);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editCustomValues, setEditCustomValues] = useState({});

  // Fee, Dues, Other Charges, Receipt & Invoice State
  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'fees'
  const [feeData, setFeeData] = useState(null);
  const [schoolConfig, setSchoolConfig] = useState(null);
  const [feeError, setFeeError] = useState('');
  const [feeFilter, setFeeFilter] = useState('all'); // 'all' | 'dues' | 'other'
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showAdmissionReceipt, setShowAdmissionReceipt] = useState(false);

  const user = JSON.parse(safeStorage.getItem('user')) || {};
  const canEditStudent = ['Admin', 'AdmissionCell'].includes(user.role);
  const canViewFees = ['Admin', 'AdmissionCell', 'ManagementCell'].includes(user.role);

  useEffect(() => {
    setIsEditingProfile(Boolean(initialEditMode));
  }, [initialEditMode, student?._id]);

  useEffect(() => {
    if (!student) return;
    setEditForm({
      name: student.name || '',
      rollNum: student.rollNum || '',
      classId: student.sClass?._id || student.sClass || '',
      gender: student.gender || 'Male',
      dob: student.dob ? new Date(student.dob).toISOString().split('T')[0] : '',
      guardianName: student.guardianName || '',
      guardianPhone: student.guardianPhone || '',
      phone: student.user?.phone || '',
      email: student.user?.email || '',
      bloodGroup: student.bloodGroup || 'Unknown',
      category: student.category || 'Regular',
      address: student.address || '',
      remark: student.remark || '',
      transportMode: student.transportMode || 'By Foot',
      bus: student.bus?._id || student.bus || '',
      busStop: student.busStop || '',
      bikeNumber: student.bikeNumber || '',
      drivingLicense: student.drivingLicense || '',
      hostelName: student.hostelName || '',
      roomNumber: student.roomNumber || '',
    });
    const customMap = {};
    (student.customData || []).forEach((item) => {
      if (item?.key) customMap[item.key] = item.value ?? '';
    });
    setEditCustomValues(customMap);
  }, [student]);

  useEffect(() => {
    const fetchDetails = async () => {
      if (!student) return;
      setLoading(true);
      setFeeError('');
      try {
        const requests = [
          api.get(`/attendance/student/${student._id}`),
          api.get(`/marks/student/${student._id}`),
        ];
        if (canEditStudent) {
          requests.push(api.get('/class/getall'));
          requests.push(api.get('/management/bus/all'));
          requests.push(api.get('/student/form-fields'));
        }
        if (canViewFees) requests.push(api.get(`/fee/student/${student._id}`));

        const results = await Promise.allSettled(requests);
        const attRes = results[0];
        const marksRes = results[1];

        if (attRes.status === 'fulfilled' && Array.isArray(attRes.value.data)) {
          const total = attRes.value.data.length;
          const present = attRes.value.data.filter((a) => a.status === 'Present').length;
          const percentage = total > 0 ? ((present / total) * 100).toFixed(1) : 0;
          setStudentStats({ percentage, present, total });
        }

        if (marksRes.status === 'fulfilled') {
          setStudentMarks(marksRes.value.data || []);
        }

        let idx = 2;
        if (canEditStudent) {
          const classesRes = results[idx++];
          const busesRes = results[idx++];
          const fieldsRes = results[idx++];
          if (classesRes?.status === 'fulfilled') setAllClasses(classesRes.value.data || []);
          if (busesRes?.status === 'fulfilled') setAllBuses(busesRes.value.data || []);
          if (fieldsRes?.status === 'fulfilled') {
            setSchoolCustomFields(fieldsRes.value.data?.customFields || []);
          }
        }

        if (canViewFees) {
          const feeRes = results[idx];
          if (feeRes?.status === 'fulfilled') {
            setFeeData(feeRes.value.data?.fee || null);
            setSchoolConfig(feeRes.value.data?.schoolConfig || null);
          } else {
            setFeeData(null);
            setFeeError(
              feeRes?.reason?.response?.data?.message ||
                'Monthly fee records not initialized for this student.'
            );
          }
        }
      } catch (error) {
        console.error('Failed to fetch student details', error);
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [student, canEditStudent, canViewFees]);

  const handleSaveStudentEdit = async (e) => {
    e.preventDefault();
    if (!editForm.name?.trim()) return toast.error('Student name is required.');
    setSavingProfile(true);
    try {
      const mergedFieldsMap = new Map();
      (student.customData || []).forEach((item) => {
        if (item?.key) {
          mergedFieldsMap.set(item.key, {
            key: item.key,
            label: item.label,
            value: editCustomValues[item.key] ?? item.value ?? '',
          });
        }
      });
      schoolCustomFields.forEach((f) => {
        mergedFieldsMap.set(f.key, {
          key: f.key,
          label: f.label,
          value: editCustomValues[f.key] ?? '',
        });
      });

      const res = await api.put(`/student/update/${student._id}`, {
        ...editForm,
        customData: Array.from(mergedFieldsMap.values()),
      });

      toast.success(res.data?.message || 'Student details updated & synced everywhere!');
      setIsEditingProfile(false);

      if (canViewFees) {
        try {
          const refreshedFee = await api.get(`/fee/student/${student._id}`);
          setFeeData(refreshedFee.data?.fee || null);
        } catch {
          // ignore fee refresh error if uninitialized
        }
      }

      if (onStudentUpdated && res.data?.student) {
        onStudentUpdated(res.data.student);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update student details');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMoveClass = async () => {
    if (!selectedClass) return toast.error('Please select a target class');
    setTransferring(true);
    try {
      await api.post('/class/reassign', {
        studentId: student._id,
        classId: selectedClass,
      });
      toast.success('Student moved successfully!');
      onClose();
      window.location.reload();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Transfer failed');
    } finally {
      setTransferring(false);
    }
  };

  const handleAddReview = async (e) => {
    e.preventDefault();
    if (!reviewForm.comment) return toast.error('Please write a comment');

    setSubmittingReview(true);
    try {
      const res = await api.post(`/student/review/${student._id}`, reviewForm);
      toast.success('Review added!');
      setReviewForm({ rating: 5, comment: '' });
      if (onReviewAdded) onReviewAdded(res.data.student);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const printElementHtml = (elementId, title) => {
    printDocumentElement(elementId, title);
  };

  const renderStars = (rating) => (
    <div className="flex text-amber-400 text-sm">
      {[...Array(5)].map((_, i) => (
        <span key={i}>
          {i < Math.round(rating) ? <FaStar /> : <FaRegStar className="text-slate-300" />}
        </span>
      ))}
    </div>
  );

  if (!student) return null;

  // Derived fee analytics
  const monthlyFees = feeData?.monthlyFees || [];
  const otherChargesList = monthlyFees.flatMap((m) =>
    (m.charges || [])
      .filter((c) => c.name !== 'Monthly Tuition Fee')
      .map((c) => ({ ...c, month: m.month, dueDate: m.dueDate }))
  );
  const otherChargesTotal = otherChargesList.reduce((acc, c) => acc + Number(c.amount || 0), 0);
  const otherChargesPending = otherChargesList
    .filter((c) => c.status !== 'Paid')
    .reduce((acc, c) => acc + Number(c.amount || 0), 0);

  const filteredMonths = monthlyFees.filter((m) => {
    if (feeFilter === 'dues') return m.status !== 'Paid';
    if (feeFilter === 'other') {
      return (m.charges || []).some((c) => c.name !== 'Monthly Tuition Fee');
    }
    return true;
  });

  const transactions = [...(feeData?.transactions || [])].reverse();
  const totalBilled = Number(
    feeData?.totalAmount ||
      monthlyFees.reduce(
        (sum, m) => sum + (m.charges || []).reduce((s, c) => s + Number(c.amount || 0), 0),
        0
      )
  );

  return (
    <div
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-3xl w-full flex flex-col max-h-[calc(100vh-6.5rem)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header (Compact CampusGrid Navy Bar) */}
        <div className="px-5 py-3 bg-[#0A4A8F] text-white flex justify-between items-center gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <label
              className="relative w-11 h-11 rounded-md bg-white/15 border border-white/25 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer group"
              title="Click to update student photo"
            >
              {student.profileImage ? (
                <img
                  src={student.profileImage}
                  alt={student.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[16px] font-bold text-white">
                  {student.name?.charAt(0) || 'S'}
                </span>
              )}
              <span className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                <Camera size={14} className="text-white" />
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const uploadData = new FormData();
                    uploadData.append('image', file);
                    const uploadRes = await api.post('/auth/upload', uploadData, {
                      headers: { 'Content-Type': 'multipart/form-data' },
                    });
                    const res = await api.put(`/student/update/${student._id}`, {
                      profileImage: uploadRes.data.url,
                    });
                    toast.success('Profile photo updated!');
                    if (onStudentUpdated && res.data?.student) {
                      onStudentUpdated(res.data.student);
                    }
                  } catch {
                    toast.error('Failed to update profile photo');
                  } finally {
                    e.target.value = '';
                  }
                }}
              />
            </label>
            <div className="min-w-0 text-left">
              <h3 className="text-[16px] font-bold truncate leading-tight">{student.name}</h3>
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-white/80 mt-0.5">
                <span>Roll #{student.rollNum}</span>
                {student.sClass && (
                  <span>
                    • Grade {student.sClass.grade}-{student.sClass.section}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  • {student.averageRating || 0} {renderStars(student.averageRating || 0)}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-white/15 text-white/90 transition cursor-pointer shrink-0"
          >
            <FaTimes size={17} />
          </button>
        </div>

        {/* Modal Tab Switcher (Shown when Admin/Cell can inspect fees) */}
        {canViewFees && (
          <div className="px-5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`px-3.5 py-1.5 rounded text-[12.5px] font-semibold transition cursor-pointer ${
                  activeTab === 'profile'
                    ? 'bg-[#1A6EC4] text-white'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                Profile & Academics
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('fees')}
                className={`px-3.5 py-1.5 rounded text-[12.5px] font-semibold transition flex items-center gap-2 cursor-pointer ${
                  activeTab === 'fees'
                    ? 'bg-[#1A6EC4] text-white'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <FaCreditCard size={13} />
                <span>Fee, Dues & Invoices</span>
                {feeData && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      feeData.totalDue > 0 || feeData.isDefaulter
                        ? 'bg-[#FF6080] text-white'
                        : 'bg-[#26BFA3] text-white'
                    }`}
                  >
                    {feeData.totalDue > 0 ? `Due ₹${feeData.totalDue}` : 'Cleared'}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'profile' && canEditStudent && (
              <button
                type="button"
                onClick={() => setIsEditingProfile((prev) => !prev)}
                className={`px-3 py-1.5 rounded text-[12px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  isEditingProfile
                    ? 'bg-slate-200 text-slate-700'
                    : 'bg-[#26BFA3] hover:opacity-90 text-white'
                }`}
              >
                <Edit3 size={13} /> {isEditingProfile ? 'Cancel Edit' : 'Edit Student & Bus'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAdmissionReceipt(true)}
              className="px-3 py-1.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <FaReceipt size={12} /> Admission Receipt
            </button>
            {activeTab === 'fees' && feeData && (
              <button
                type="button"
                onClick={() => setShowInvoiceModal(true)}
                className="px-3 py-1.5 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <FaFileInvoiceDollar size={13} /> Full Invoice
              </button>
            )}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 custom-scrollbar flex-1 text-left bg-[#F2F5F8]/50">
          {loading ? (
            <div className="py-12 text-center text-[13px] text-slate-400">
              Loading student records...
            </div>
          ) : activeTab === 'profile' ? (
            <>
              {/* Editable Student Profile & Bus Assignment Form */}
              {canEditStudent && isEditingProfile && (
                <form
                  onSubmit={handleSaveStudentEdit}
                  className="bg-white p-4 rounded-md border-2 border-[#1A6EC4]/40 space-y-4 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-[12px] font-bold text-[#0A4A8F] uppercase tracking-wider flex items-center gap-1.5">
                      <Edit3 size={13} /> Edit Student Details & Transport Sync
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      Syncs User, Student, Bus & Transport Fees
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name || ''}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Roll Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.rollNum || ''}
                        onChange={(e) => setEditForm({ ...editForm, rollNum: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Assigned Class
                      </label>
                      <select
                        value={editForm.classId || ''}
                        onChange={(e) => setEditForm({ ...editForm, classId: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none cursor-pointer"
                      >
                        <option value="">-- Unassigned --</option>
                        {allClasses.map((cls) => (
                          <option key={cls._id} value={cls._id}>
                            Grade {cls.grade}-{cls.section}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={editForm.phone || ''}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Login Email
                      </label>
                      <input
                        type="email"
                        value={editForm.email || ''}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Gender
                      </label>
                      <select
                        value={editForm.gender || 'Male'}
                        onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none cursor-pointer"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Guardian Name
                      </label>
                      <input
                        type="text"
                        value={editForm.guardianName || ''}
                        onChange={(e) =>
                          setEditForm({ ...editForm, guardianName: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Guardian Phone
                      </label>
                      <input
                        type="text"
                        value={editForm.guardianPhone || ''}
                        onChange={(e) =>
                          setEditForm({ ...editForm, guardianPhone: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Blood Group
                      </label>
                      <select
                        value={editForm.bloodGroup || 'Unknown'}
                        onChange={(e) => setEditForm({ ...editForm, bloodGroup: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none cursor-pointer"
                      >
                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'].map(
                          (bg) => (
                            <option key={bg} value={bg}>
                              {bg}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        value={editForm.dob || ''}
                        onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Category
                      </label>
                      <select
                        value={editForm.category || 'Regular'}
                        onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none cursor-pointer"
                      >
                        <option value="Regular">Regular</option>
                        <option value="Defaulter">Defaulter</option>
                        <option value="Disciplined">Disciplined</option>
                        <option value="Best">Best</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Address
                      </label>
                      <input
                        type="text"
                        value={editForm.address || ''}
                        onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none focus:border-[#1A6EC4]"
                      />
                    </div>
                  </div>

                  {/* Transport & Bus Route Section */}
                  <div className="p-3 bg-[#F0F7FF] border border-[#CFE4FB] rounded space-y-2.5 text-[12.5px]">
                    <div className="text-[11px] font-bold text-[#0A4A8F] uppercase tracking-wider flex items-center gap-1.5">
                      <BusIcon size={13} /> Transport & Bus Route Assignment
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Transport Mode
                        </label>
                        <select
                          value={editForm.transportMode || 'By Foot'}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              transportMode: e.target.value,
                              ...(e.target.value !== 'Bus' ? { bus: '', busStop: '' } : {}),
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none cursor-pointer"
                        >
                          <option value="By Foot">By Foot</option>
                          <option value="Bus">School Bus</option>
                          <option value="Bicycle">Bicycle</option>
                          <option value="Bike">Bike</option>
                          <option value="Hostel">Hostel</option>
                        </select>
                      </div>

                      {editForm.transportMode === 'Bus' && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Bus Route
                            </label>
                            <select
                              value={editForm.bus || ''}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  bus: e.target.value,
                                  busStop: '',
                                })
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none cursor-pointer"
                            >
                              <option value="">-- Select Bus --</option>
                              {allBuses.map((b) => (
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
                            {(() => {
                              const pickedBus = allBuses.find((b) => b._id === editForm.bus);
                              if (pickedBus?.stops?.length > 0) {
                                return (
                                  <select
                                    value={editForm.busStop || ''}
                                    onChange={(e) =>
                                      setEditForm({ ...editForm, busStop: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none cursor-pointer"
                                  >
                                    <option value="">-- Select Stop --</option>
                                    {pickedBus.stops.map((st, idx) => (
                                      <option key={idx} value={st.stopName}>
                                        {st.stopName} (₹{st.fee}/mo)
                                      </option>
                                    ))}
                                  </select>
                                );
                              }
                              return (
                                <input
                                  type="text"
                                  placeholder="Stop name..."
                                  value={editForm.busStop || ''}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, busStop: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                                />
                              );
                            })()}
                          </div>
                        </>
                      )}

                      {editForm.transportMode === 'Bike' && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Bike Number
                            </label>
                            <input
                              type="text"
                              value={editForm.bikeNumber || ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, bikeNumber: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Driving License
                            </label>
                            <input
                              type="text"
                              value={editForm.drivingLicense || ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, drivingLicense: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                            />
                          </div>
                        </>
                      )}

                      {editForm.transportMode === 'Hostel' && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Hostel Name
                            </label>
                            <input
                              type="text"
                              value={editForm.hostelName || ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, hostelName: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Room Number
                            </label>
                            <input
                              type="text"
                              value={editForm.roomNumber || ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, roomNumber: e.target.value })
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded outline-none"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Custom Student Fields */}
                  {schoolCustomFields.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
                      {schoolCustomFields.map((field) => (
                        <div key={field.key}>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {field.label}
                          </label>
                          {field.type === 'select' ? (
                            <select
                              value={editCustomValues[field.key] ?? ''}
                              onChange={(e) =>
                                setEditCustomValues({
                                  ...editCustomValues,
                                  [field.key]: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none"
                            >
                              <option value="">-- Select --</option>
                              {(field.options || []).map((opt, oi) => (
                                <option key={oi} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type={field.type === 'textarea' ? 'text' : field.type || 'text'}
                              value={editCustomValues[field.key] ?? ''}
                              onChange={(e) =>
                                setEditCustomValues({
                                  ...editCustomValues,
                                  [field.key]: e.target.value,
                                })
                              }
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded outline-none"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="px-4 py-1.5 bg-slate-100 text-slate-600 rounded text-[12px] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-4 py-1.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white rounded text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Save size={13} />
                      {savingProfile ? 'Saving & Syncing...' : 'Save & Sync Everywhere'}
                    </button>
                  </div>
                </form>
              )}

              {/* Basic Info & Address */}
              <div className="bg-white p-4 rounded-md border border-slate-200">
                <h4 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Basic Information
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-[13px]">
                  <div>
                    <p className="text-[11px] text-slate-400">Gender</p>
                    <p className="font-semibold text-slate-800">{student.gender || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Guardian</p>
                    <p className="font-semibold text-slate-800">
                      {student.guardianName || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Contact No</p>
                    <p className="font-semibold text-slate-800">
                      {student.user?.phone || 'N/A'}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[11px] text-slate-400">Email Address</p>
                    <p className="font-semibold text-slate-800 truncate">
                      {student.user?.email || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Blood Group</p>
                    <p className="font-semibold text-slate-800">
                      {student.bloodGroup || 'Unknown'}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <p className="text-[11px] text-slate-400">Address</p>
                    <p className="font-medium text-slate-700">
                      {student.address || 'Not Provided'}
                    </p>
                  </div>
                  {Array.isArray(student.customData) &&
                    student.customData.length > 0 &&
                    student.customData.map((field, idx) => (
                      <div key={field.key || idx}>
                        <p className="text-[11px] text-slate-400">{field.label}</p>
                        <p className="font-semibold text-slate-800 break-words">
                          {field.value !== undefined && field.value !== null && String(field.value).trim() !== ''
                            ? String(field.value)
                            : '—'}
                        </p>
                      </div>
                    ))}
                </div>
              </div>

              {/* Logistics & Transport */}
              <div className="bg-white p-4 rounded-md border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-[11px] font-semibold text-[#1A6EC4] uppercase tracking-wider">
                    Logistics & Transport
                  </h4>
                  {canEditStudent && !isEditingProfile && (
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(true)}
                      className="text-[11px] font-semibold text-[#1A6EC4] hover:underline cursor-pointer"
                    >
                      Change Bus / Mode
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-[13px]">
                  <div>
                    <p className="text-[11px] text-slate-400">Mode of Transport</p>
                    <p className="font-semibold text-slate-800">
                      {student.transportMode || 'By Foot'}
                    </p>
                  </div>
                  {student.transportMode === 'Bus' && (
                    <>
                      <div>
                        <p className="text-[11px] text-slate-400">Assigned Bus & Route</p>
                        <p className="font-semibold text-slate-800">
                          {student.bus?.busNumber
                            ? `#${student.bus.busNumber} (${student.bus.route || 'Route'})`
                            : 'Not Assigned'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Bus Stop</p>
                        <p className="font-semibold text-slate-800">
                          {student.busStop || 'Not Assigned'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Admin / Admission Class Migration Section */}
              {canEditStudent && (
                <div className="bg-[#F0F7FF] p-4 rounded-md border border-[#CFE4FB]">
                  <h4 className="text-[11.5px] font-semibold text-[#0A4A8F] uppercase tracking-wider mb-2.5 flex items-center gap-2">
                    <FaExchangeAlt /> Class Migration Hub
                  </h4>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded text-[12.5px] font-medium outline-none focus:border-[#1A6EC4]"
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                    >
                      <option value="">Select Target Class</option>
                      {allClasses.map((cls) => (
                        <option key={cls._id} value={cls._id}>
                          Class {cls.grade}-{cls.section}{' '}
                          {cls._id === student.sClass?._id ? '(Current)' : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleMoveClass}
                      disabled={
                        transferring || !selectedClass || selectedClass === student.sClass?._id
                      }
                      className="px-4 py-2 bg-[#1A6EC4] text-white rounded text-[12px] font-semibold hover:bg-[#0A4A8F] disabled:opacity-50 transition whitespace-nowrap cursor-pointer"
                    >
                      {transferring ? 'Moving...' : 'Transfer Student'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Auto-updates Roll Number and School Email ID upon transfer.
                  </p>
                </div>
              )}

              {/* Attendance Stats */}
              <div
                className={`p-4 rounded-md text-white flex justify-between items-center ${
                  studentStats.percentage >= 75
                    ? 'bg-gradient-to-r from-[#2CE2B7] to-[#26BFA3]'
                    : 'bg-gradient-to-r from-[#FF6080] to-[#F74E6F]'
                }`}
              >
                <div>
                  <p className="text-[11.5px] font-medium opacity-90 uppercase">
                    Attendance Rate
                  </p>
                  <p className="text-[24px] font-bold leading-tight">
                    {studentStats.percentage}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-semibold">
                    {studentStats.present} / {studentStats.total} Days Present
                  </p>
                  <p className="text-[11.5px] opacity-90">
                    {studentStats.percentage >= 75 ? 'On Track' : 'Short Attendance'}
                  </p>
                </div>
              </div>

              {/* Achievements & Results Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                  <h4 className="px-4 py-2.5 bg-slate-50 text-slate-800 font-semibold text-[13px] border-b border-slate-200 flex items-center gap-2">
                    <FaStar className="text-[#F2A900]" /> Achievements
                  </h4>
                  <div className="p-3.5 space-y-2 max-h-48 overflow-y-auto">
                    {student.achievements && student.achievements.length > 0 ? (
                      student.achievements.map((ach, i) => (
                        <div key={i} className="text-[12.5px] border-b border-slate-100 pb-2 last:border-0">
                          <p className="font-semibold text-slate-800">{ach.title}</p>
                          <p className="text-[11.5px] text-slate-500">{ach.description}</p>
                          <p className="text-[10.5px] text-[#1A6EC4] mt-0.5">
                            {new Date(ach.date).toLocaleDateString()}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-[12px] text-slate-400 text-center py-3">
                        No achievements recorded yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                  <h4 className="px-4 py-2.5 bg-slate-50 text-slate-800 font-semibold text-[13px] border-b border-slate-200 flex items-center gap-2">
                    <FaAward className="text-[#1A6EC4]" /> Academic Results
                  </h4>
                  <div className="overflow-x-auto max-h-48 overflow-y-auto">
                    <table className="w-full text-[12.5px] text-left">
                      <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase">
                        <tr>
                          <th className="py-2 px-3">Exam</th>
                          <th className="py-2 px-3">Subject</th>
                          <th className="py-2 px-3 text-center">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentMarks.length > 0 ? (
                          studentMarks.map((m, i) => (
                            <tr key={i}>
                              <td className="py-2 px-3 font-medium">{m.exam?.name}</td>
                              <td className="py-2 px-3">{m.subject}</td>
                              <td className="py-2 px-3 text-center font-semibold text-[#1A6EC4]">
                                {m.score}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="3" className="p-4 text-center text-slate-400">
                              No marks available.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Add Review Form */}
              <form
                onSubmit={handleAddReview}
                className="bg-white p-4 rounded-md border border-slate-200 space-y-3"
              >
                <h4 className="font-semibold text-slate-800 text-[13.5px] flex items-center gap-2">
                  <FaPlus className="text-[#1A6EC4]" size={12} /> Add Faculty Review
                </h4>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-semibold text-slate-600">Rating:</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                        className={`text-lg transition cursor-pointer ${
                          star <= reviewForm.rating
                            ? 'text-[#F2A900]'
                            : 'text-slate-300 hover:text-amber-300'
                        }`}
                      >
                        <FaStar />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded text-[13px] focus:bg-white focus:border-[#1A6EC4] outline-none"
                  rows="2"
                  placeholder="Write your review here..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                  required
                ></textarea>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-4 py-1.5 bg-[#1A6EC4] text-white font-semibold rounded hover:bg-[#0A4A8F] disabled:opacity-50 transition text-[12.5px] cursor-pointer"
                  >
                    {submittingReview ? 'Posting...' : 'Post Review'}
                  </button>
                </div>
              </form>

              {/* Reviews History */}
              <div className="space-y-2.5">
                <h4 className="font-semibold text-slate-700 text-[13.5px] flex items-center gap-2">
                  <FaStar className="text-[#F2A900]" /> Reviews History
                </h4>
                {student.reviews && student.reviews.length > 0 ? (
                  [...student.reviews].reverse().map((review, idx) => (
                    <div
                      key={idx}
                      className="bg-white p-3.5 rounded-md border border-slate-200 relative"
                    >
                      <FaQuoteLeft className="absolute top-3 right-3 text-slate-100 text-lg" />
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="text-[12.5px] font-semibold text-slate-800">
                          {review.reviewer?.name || 'Faculty'}
                          <span className="text-[11px] text-slate-400 font-normal ml-1.5">
                            ({review.reviewer?.role || 'Staff'})
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(review.date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="mb-1.5">{renderStars(review.rating)}</div>
                      <p className="text-slate-600 text-[12.5px]">{review.comment}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-center text-slate-400 text-[12.5px] py-3">
                    No reviews available for this student.
                  </p>
                )}
              </div>
            </>
          ) : (
            /* FEE DETAILS, DUES, OTHER CHARGES, RECEIPTS & INVOICE TAB */
            <div className="space-y-4">
              {!feeData ? (
                <div className="bg-white p-8 rounded-md border border-slate-200 text-center space-y-2">
                  <AlertCircle className="mx-auto text-slate-300" size={32} />
                  <h4 className="text-[14.5px] font-semibold text-slate-700">
                    No Fee Structure Found
                  </h4>
                  <p className="text-[12.5px] text-slate-500">
                    {feeError || 'Monthly fee records have not been initialized yet.'}
                  </p>
                </div>
              ) : (
                <>
                  {feeData.isDefaulter && (
                    <div className="bg-rose-50 border border-rose-200 px-4 py-2.5 rounded-md flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-[12.5px] text-rose-800">
                        <AlertCircle size={16} className="text-rose-600 shrink-0" />
                        <span>
                          <strong>Flagged as Defaulter:</strong>{' '}
                          {feeData.defaulterNote || 'Pending dues require attention.'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Summary Metric Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white p-3.5 rounded-md border border-slate-200">
                      <div className="text-[10.5px] text-slate-400 uppercase font-semibold">
                        Base Monthly
                      </div>
                      <div className="text-[18px] font-bold text-slate-800 mt-0.5">
                        ₹{feeData.baseMonthlyFee}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Session {feeData.academicYear}
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-md border border-slate-200">
                      <div className="text-[10.5px] text-slate-400 uppercase font-semibold">
                        Total Paid
                      </div>
                      <div className="text-[18px] font-bold text-emerald-600 mt-0.5">
                        ₹{feeData.totalPaid}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {transactions.length} Payment(s)
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-md border border-slate-200">
                      <div className="text-[10.5px] text-slate-400 uppercase font-semibold">
                        Total Due
                      </div>
                      <div
                        className={`text-[18px] font-bold mt-0.5 ${
                          feeData.totalDue > 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        ₹{feeData.totalDue}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Yearly Bal: ₹{feeData.totalYearlyDue}
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-md border border-slate-200">
                      <div className="text-[10.5px] text-slate-400 uppercase font-semibold">
                        Other Charges
                      </div>
                      <div className="text-[18px] font-bold text-[#1A6EC4] mt-0.5">
                        ₹{otherChargesTotal}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Pending: ₹{otherChargesPending}
                      </div>
                    </div>
                  </div>

                  {/* Other / Applied Charges Summary */}
                  <div className="bg-white rounded-md border border-slate-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <h4 className="text-[13px] font-semibold text-slate-800">
                        Other & Applied Charges ({otherChargesList.length})
                      </h4>
                      <span className="text-[11.5px] text-slate-500">
                        Admission, Transport, Late, Exam & Custom Charges
                      </span>
                    </div>
                    {otherChargesList.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12.5px]">
                          <thead className="bg-slate-50/70 text-[11px] text-slate-500 uppercase border-b border-slate-200">
                            <tr>
                              <th className="py-2 px-3.5">Month</th>
                              <th className="py-2 px-3.5">Charge</th>
                              <th className="py-2 px-3.5">Description</th>
                              <th className="py-2 px-3.5 text-right">Amount</th>
                              <th className="py-2 px-3.5 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {otherChargesList.map((c, idx) => (
                              <tr key={idx}>
                                <td className="py-2 px-3.5 font-medium text-slate-700">
                                  {c.month}
                                </td>
                                <td className="py-2 px-3.5 font-semibold text-slate-800">
                                  {c.name}
                                </td>
                                <td className="py-2 px-3.5 text-slate-500">
                                  {c.description || (c.isAdmissionFee ? 'Admission' : '—')}
                                </td>
                                <td className="py-2 px-3.5 text-right font-semibold text-slate-800">
                                  ₹{c.amount}
                                </td>
                                <td className="py-2 px-3.5 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                                      c.status === 'Paid'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-rose-50 text-rose-600'
                                    }`}
                                  >
                                    {c.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="p-4 text-center text-[12.5px] text-slate-400">
                        No extra or other charges applied.
                      </p>
                    )}
                  </div>

                  {/* Monthly Fee Schedule & Dues */}
                  <div className="bg-white rounded-md border border-slate-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-[13px] font-semibold text-slate-800">
                        Monthly Fee Ledger & Dues
                      </h4>
                      <div className="flex bg-white border border-slate-200 rounded p-0.5">
                        {[
                          { id: 'all', label: 'All Months' },
                          { id: 'dues', label: 'Dues Only' },
                          { id: 'other', label: 'With Other Charges' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFeeFilter(f.id)}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              feeFilter === f.id
                                ? 'bg-[#1A6EC4] text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto">
                      {filteredMonths.length > 0 ? (
                        filteredMonths.map((m, idx) => {
                          const monthTotal = (m.charges || []).reduce(
                            (acc, c) => acc + Number(c.amount || 0),
                            0
                          );
                          const monthDue = Math.max(0, monthTotal - Number(m.paidAmount || 0));
                          return (
                            <div key={idx} className="p-3.5 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <span className="font-semibold text-[13.5px] text-slate-800">
                                    {m.month}
                                  </span>
                                  <span className="text-[11px] text-slate-400 ml-2">
                                    Due: {new Date(m.dueDate).toLocaleDateString()}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <span className="text-[12px] text-slate-600">
                                    Paid <strong>₹{m.paidAmount}</strong> / ₹{monthTotal}
                                    {monthDue > 0 && (
                                      <span className="text-rose-600 font-semibold ml-1.5">
                                        (Due ₹{monthDue})
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                                      m.status === 'Paid'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : m.status === 'Partial'
                                        ? 'bg-amber-50 text-amber-700'
                                        : 'bg-rose-50 text-rose-600'
                                    }`}
                                  >
                                    {m.status}
                                  </span>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {(m.charges || []).map((c, ci) => (
                                  <span
                                    key={ci}
                                    className={`text-[11px] px-2 py-0.5 rounded border ${
                                      c.status === 'Paid'
                                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {c.name}: ₹{c.amount} ({c.status})
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="p-4 text-center text-[12.5px] text-slate-400">
                          No months match this filter.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Transaction Receipts */}
                  <div className="bg-white rounded-md border border-slate-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <h4 className="text-[13px] font-semibold text-slate-800 flex items-center gap-1.5">
                        <FaReceipt className="text-[#26BFA3]" /> Payment Receipts (
                        {transactions.length})
                      </h4>
                    </div>
                    {transactions.length > 0 ? (
                      <div className="divide-y divide-slate-100">
                        {transactions.map((txn, tIdx) => (
                          <div
                            key={tIdx}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <CheckCircle2
                                size={16}
                                className="text-emerald-600 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-slate-800">
                                  ₹{txn.amount} — {txn.month} Payment
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {new Date(txn.date).toLocaleDateString()} •{' '}
                                  {txn.paymentMethod || 'Cash'}
                                  {txn.remarks ? ` • ${txn.remarks}` : ''}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedReceipt(txn)}
                              className="px-3 py-1 bg-[#F0F7FF] hover:bg-[#1A6EC4] text-[#1A6EC4] hover:text-white rounded text-[11.5px] font-semibold transition shrink-0 cursor-pointer"
                            >
                              View Receipt
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="p-4 text-center text-[12.5px] text-slate-400">
                        No payment receipts recorded yet.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Individual Transaction Receipt Modal */}
      {selectedReceipt && feeData && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[130] flex justify-center modal-overlay-safe"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="bg-white rounded-md shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div id="admin-fee-receipt-content" className="p-6 space-y-5 text-left">
              <DocumentHeader
                schoolConfig={schoolConfig}
                docType="OFFICIAL FEE RECEIPT"
                docNumber={`RCP-${selectedReceipt._id?.slice(-8).toUpperCase() || 'TXN'}`}
                docDate={new Date(selectedReceipt.date).toLocaleDateString()}
                statusLabel="PAID"
                statusTone="teal"
                sessionLabel={feeData.academicYear}
                compact
              />

              <div className="grid grid-cols-2 gap-4 bg-[#F2F5F8] border border-slate-200 rounded p-3 text-[12px]">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Student</div>
                  <div className="font-bold text-slate-900">{student.name}</div>
                  <div className="text-slate-600">
                    Roll #{student.rollNum} •{' '}
                    {student.sClass
                      ? `Class ${student.sClass.grade}-${student.sClass.section}`
                      : ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Payment Mode</div>
                  <div className="font-bold text-slate-800">
                    {selectedReceipt.paymentMethod || 'Cash'}
                  </div>
                  <div className="text-slate-500 text-[11px]">
                    Billing Month: {selectedReceipt.month}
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
                      Fee Payment ({selectedReceipt.month})
                    </span>
                    <span className="font-semibold text-slate-900">
                      ₹{Number(selectedReceipt.amount || 0).toLocaleString()}
                    </span>
                  </div>
                  {selectedReceipt.remarks && (
                    <div className="text-[11px] text-slate-500 italic">
                      Remarks: {selectedReceipt.remarks}
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0A4A8F] text-[14px]">
                    <span>Total Paid</span>
                    <span>₹{Number(selectedReceipt.amount || 0).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 flex justify-between items-end text-[10px] text-slate-500">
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
                type="button"
                onClick={() =>
                  printElementHtml('admin-fee-receipt-content', `Receipt-${student.rollNum}`)
                }
                className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FaPrint size={13} /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Statement / Invoice Modal */}
      {showInvoiceModal && feeData && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[130] flex justify-center modal-overlay-safe"
          onClick={() => setShowInvoiceModal(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden max-h-[calc(100vh-6.5rem)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              id="admin-fee-invoice-content"
              className="p-6 space-y-5 text-left overflow-y-auto flex-1"
            >
              <DocumentHeader
                schoolConfig={schoolConfig}
                docType="FEE STATEMENT & INVOICE"
                docNumber={`INV-${student.rollNum || student._id.slice(-6).toUpperCase()}`}
                docDate={new Date().toLocaleDateString()}
                statusLabel={Number(feeData.totalDue || 0) > 0 ? 'BALANCE DUE' : 'SETTLED'}
                statusTone={Number(feeData.totalDue || 0) > 0 ? 'amber' : 'teal'}
                sessionLabel={feeData.academicYear}
              />

              <div className="grid grid-cols-2 gap-4 bg-[#F2F5F8] p-3.5 rounded border border-slate-200 text-[12px]">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase">Billed To</div>
                  <div className="font-bold text-slate-800">{student.name}</div>
                  <div className="text-slate-600">
                    Guardian: {student.guardianName || 'N/A'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase">Academic Info</div>
                  <div className="font-semibold text-slate-800">
                    Roll #{student.rollNum} •{' '}
                    {student.sClass
                      ? `Grade ${student.sClass.grade}-${student.sClass.section}`
                      : ''}
                  </div>
                  <div className="text-slate-600">
                    Phone: {student.user?.phone || 'N/A'}
                  </div>
                </div>
              </div>

              <table className="w-full text-left border-collapse border border-slate-200 text-[12px]">
                <thead>
                  <tr className="bg-[#0A4A8F] text-white text-[11px] uppercase">
                    <th className="py-2 px-3">Month</th>
                    <th className="py-2 px-3">Particulars & Charges</th>
                    <th className="py-2 px-3 text-right">Billed</th>
                    <th className="py-2 px-3 text-right">Paid</th>
                    <th className="py-2 px-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {monthlyFees.map((m, i) => {
                    const billed = (m.charges || []).reduce(
                      (s, c) => s + Number(c.amount || 0),
                      0
                    );
                    const due = Math.max(0, billed - Number(m.paidAmount || 0));
                    return (
                      <tr key={i}>
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {m.month}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {(m.charges || [])
                            .map((c) => `${c.name} (₹${c.amount})`)
                            .join(', ')}
                        </td>
                        <td className="py-2 px-3 text-right">₹{billed}</td>
                        <td className="py-2 px-3 text-right text-emerald-700">
                          ₹{m.paidAmount}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-rose-600">
                          ₹{due}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="flex justify-end">
                <div className="w-full sm:w-64 bg-slate-50 border border-slate-200 rounded p-3.5 space-y-1.5 text-[12.5px]">
                  <div className="flex justify-between text-slate-600">
                    <span>Total Billed:</span>
                    <span className="font-semibold">₹{totalBilled}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Total Paid:</span>
                    <span className="font-semibold">₹{feeData.totalPaid}</span>
                  </div>
                  <div className="flex justify-between text-rose-700 font-bold border-t border-slate-200 pt-1.5 text-[14px]">
                    <span>Balance Due:</span>
                    <span>₹{feeData.totalDue}</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 flex justify-between items-end text-[10.5px] text-slate-500">
                <span>Generated via CampusGrid ERP</span>
                <div className="text-right">
                  <div className="w-40 border-b border-slate-400 mb-1 ml-auto" />
                  <span className="font-semibold uppercase tracking-wider">
                    Accounts / Authorized Signatory
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  printElementHtml('admin-fee-invoice-content', `Invoice-${student.rollNum}`)
                }
                className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white rounded text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FaPrint size={13} /> Print / Save Invoice PDF
              </button>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded text-[12.5px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {showAdmissionReceipt && (
        <AdmissionReceiptModal
          student={student}
          schoolConfig={schoolConfig}
          feeData={feeData}
          onClose={() => setShowAdmissionReceipt(false)}
        />
      )}
    </div>
  );
};

export default StudentDetailsModal;
