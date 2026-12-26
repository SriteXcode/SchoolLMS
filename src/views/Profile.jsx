'use client';

import { safeStorage } from '@/lib/routerCompat';
import React, { useState, useEffect } from 'react';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  FaPhone,
  FaIdCard,
  FaLock,
  FaEdit,
  FaTimes,
  FaCheck,
  FaMapMarkerAlt,
  FaTint,
  FaDownload,
  FaSchool,
  FaUserGraduate,
} from 'react-icons/fa';
import Loader from '@/components/Loader';
import ImageUpload from '@/components/ImageUpload';
import { DashboardPanel } from '@/components/DashboardWidgets';

const Profile = () => {
  const userString = safeStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : {};
  const isStudent = user.role === 'Student';
  const isTeacher = user.role === 'Teacher';

  const [isEditing, setIsEditing] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showIDCard, setShowIDCard] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);

  const [formData, setFormData] = useState({
    name: user.name || '',
    phone: user.phone || '',
    email: user.email || '',
    profileImage: user.profileImage || '',
    bloodGroup: user.bloodGroup || 'Unknown',
    address: user.address || '',
    qualification: '',
    age: '',
    remark: user.remark || '',
    password: '',
    transportMode: 'By Foot',
    bus: '',
  });

  const [buses, setBuses] = useState([]);
  const [schoolConfig, setSchoolConfig] = useState(null);

  const handlePrintID = () => {
    const frontContent = document.getElementById('id-card-front').innerHTML;
    const backContent = document.getElementById('id-card-back').innerHTML;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Identity Card - ${user.name}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @page { size: A4; margin: 0; }
            body { margin: 0; padding: 20mm; font-family: sans-serif; }
            .id-card-print {
              width: 85.6mm;
              height: 54mm;
              border-radius: 10px;
              overflow: hidden;
              margin-bottom: 10mm;
              border: 1px solid #e2e8f0;
              position: relative;
              background: #0A4A8F;
              color: white;
            }
            .back-side-print {
              background: white;
              color: #1e293b;
            }
          </style>
        </head>
        <body>
          <div class="flex flex-col items-center gap-10">
            <div class="id-card-print">${frontContent}</div>
            <div class="id-card-print back-side-print">${backContent}</div>
          </div>
          <script>window.onload = () => { window.print(); window.close(); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const academicYear = '2026-2027';

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        try {
          const schoolRes = await api.get('/management/school/config');
          setSchoolConfig(schoolRes.data);
        } catch (schoolErr) {
          console.error('Failed to load school config:', schoolErr);
        }

        let res;
        if (isStudent) {
          res = await api.get('/student/profile');
        } else if (isTeacher) {
          res = await api.get('/teacher/profile');
        } else {
          setLoading(false);
          return;
        }

        setProfileData(res.data);
        setFormData({
          name: user.name || '',
          phone: user.phone || '',
          email: user.email || '',
          profileImage: user.profileImage || res.data.profileImage || '',
          bloodGroup: res.data.bloodGroup || 'Unknown',
          address: res.data.address || '',
          qualification: res.data.qualification || '',
          age: res.data.age || '',
          remark: res.data.remark || '',
          password: '',
          transportMode: res.data.transportMode || 'By Foot',
          bus: res.data.bus?._id || res.data.bus || '',
        });

        if (isStudent) {
          const busRes = await api.get('/management/bus/all');
          setBuses(busRes.data);
        }
      } catch {
        toast.error('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [isStudent, isTeacher]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const endpoint = isStudent
        ? `/student/update/${profileData._id}`
        : isTeacher
        ? `/teacher/update/${profileData._id}`
        : '/auth/update-profile';

      await api.put(endpoint, formData);

      const updatedUser = {
        ...user,
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        profileImage: formData.profileImage,
        bloodGroup: formData.bloodGroup,
        address: formData.address,
        remark: formData.remark,
      };
      safeStorage.setItem('user', JSON.stringify(updatedUser));
      window.dispatchEvent(new CustomEvent('userProfileUpdated', { detail: updatedUser }));

      toast.success('Profile updated successfully!');
      setFormData((prev) => ({ ...prev, password: '' }));
      setIsEditing(false);
      window.location.reload();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Update failed');
    } finally {
      setSubmitting(false);
    }
  };

  const cancelEdit = () => {
    setFormData({
      name: user.name || '',
      phone: user.phone || '',
      email: user.email || '',
      profileImage: user.profileImage || '',
      bloodGroup: profileData?.bloodGroup || user.bloodGroup || 'Unknown',
      address: profileData?.address || user.address || '',
      qualification: profileData?.qualification || '',
      age: profileData?.age || '',
      remark: profileData?.remark || user.remark || '',
      password: '',
      transportMode: profileData?.transportMode || 'By Foot',
      bus: profileData?.bus?._id || profileData?.bus || '',
    });
    setIsEditing(false);
  };

  if (loading) return <Loader fullScreen text="Accessing Secure Profile..." />;

  return (
    <div className="space-y-5 relative">
      {submitting && <Loader fullScreen text="Synchronizing Profile..." />}

      <style>{`
        .perspective-1000 { perspective: 1000px; }
        .preserve-3d { transform-style: preserve-3d; }
        .backface-hidden { backface-visibility: hidden; }
        .rotate-y-180 { transform: rotateY(180deg); }
      `}</style>

      {/* Top Header Strip */}
      <div className="bg-white px-5 py-3.5 rounded-md border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
        <div>
          <h1 className="text-[18px] font-semibold text-slate-800">
            My Profile & Identity
          </h1>
          <p className="text-[12px] text-slate-500 mt-0.5">
            Manage personal preferences, contact info, and institutional ID card
          </p>
        </div>
        {!isEditing ? (
          <div className="flex gap-2.5">
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white text-[#1A6EC4] rounded border border-slate-200 hover:bg-[#F0F7FF] transition text-[12.5px] font-semibold cursor-pointer"
            >
              <FaEdit size={13} /> Edit Profile
            </button>
            {(isStudent || isTeacher) && (
              <button
                onClick={() => setShowIDCard(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#1A6EC4] text-white rounded hover:bg-[#0A4A8F] transition text-[12.5px] font-semibold cursor-pointer"
              >
                <FaIdCard size={13} /> Identity Card
              </button>
            )}
          </div>
        ) : (
          <div className="flex gap-2.5">
            <button
              onClick={cancelEdit}
              className="px-3.5 py-2 bg-slate-100 text-slate-600 rounded text-[12.5px] font-semibold hover:bg-slate-200 transition cursor-pointer"
            >
              Discard
            </button>
            <button
              onClick={handleUpdate}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#26BFA3] text-white rounded text-[12.5px] font-semibold hover:opacity-90 transition cursor-pointer"
            >
              <FaCheck size={12} /> Save Changes
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Avatar Card */}
        <div className="lg:col-span-4">
          <DashboardPanel title="Account Summary">
            <div className="flex flex-col items-center text-center">
              {isEditing ? (
                <ImageUpload
                  label="Profile Photo"
                  preview={formData.profileImage}
                  onUploadSuccess={(url) =>
                    setFormData((prev) => ({ ...prev, profileImage: url }))
                  }
                />
              ) : (
                <img
                  src={
                    formData.profileImage ||
                    'https://cdn-icons-png.flaticon.com/512/149/149071.png'
                  }
                  alt="Profile"
                  className="w-28 h-28 rounded-full object-cover border-4 border-slate-100 shadow-sm"
                />
              )}

              <h3 className="text-[16px] font-bold text-slate-800 mt-3">{user.name}</h3>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="px-2.5 py-0.5 bg-[#EBF4FF] text-[#1A6EC4] rounded text-[11px] font-semibold">
                  {user.role}
                </span>
                <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[11px] font-semibold">
                  Verified
                </span>
              </div>

              <div className="w-full grid grid-cols-2 gap-2.5 mt-5 pt-4 border-t border-slate-100 text-left">
                <div className="p-2.5 bg-slate-50 rounded border border-slate-200/70">
                  <p className="text-[10.5px] text-slate-400 uppercase">Blood Group</p>
                  <p className="font-semibold text-[12.5px] text-slate-700 flex items-center gap-1.5 mt-0.5">
                    <FaTint className="text-rose-500" size={11} /> {formData.bloodGroup}
                  </p>
                </div>
                <div className="p-2.5 bg-slate-50 rounded border border-slate-200/70">
                  <p className="text-[10.5px] text-slate-400 uppercase">Phone</p>
                  <p className="font-semibold text-[12.5px] text-slate-700 flex items-center gap-1.5 mt-0.5">
                    <FaPhone className="text-[#1A6EC4]" size={11} /> ..{user.phone?.slice(-4)}
                  </p>
                </div>
              </div>
            </div>
          </DashboardPanel>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-8">
          <DashboardPanel title="Profile Information">
            <form onSubmit={handleUpdate} className="space-y-5 text-left">
              <div>
                <h4 className="text-[13px] font-semibold text-slate-800 flex items-center gap-2 mb-3">
                  <FaUserGraduate className="text-[#1A6EC4]" size={14} /> Public Information
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Full Name
                    </label>
                    <input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className={`w-full px-3 py-2 rounded border text-[13px] outline-none ${
                        !isEditing
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : 'bg-white border-slate-300 focus:border-[#1A6EC4]'
                      }`}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Email
                    </label>
                    <input
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={`w-full px-3 py-2 rounded border text-[13px] outline-none ${
                        !isEditing
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : 'bg-white border-slate-300 focus:border-[#1A6EC4]'
                      }`}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Contact Number
                    </label>
                    <input
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className={`w-full px-3 py-2 rounded border text-[13px] outline-none ${
                        !isEditing
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : 'bg-white border-slate-300 focus:border-[#1A6EC4]'
                      }`}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Blood Group
                    </label>
                    <select
                      value={formData.bloodGroup}
                      onChange={(e) =>
                        setFormData({ ...formData, bloodGroup: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded border text-[13px] outline-none ${
                        !isEditing
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : 'bg-white border-slate-300 focus:border-[#1A6EC4]'
                      }`}
                      disabled={!isEditing}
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
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h4 className="text-[13px] font-semibold text-slate-800 flex items-center gap-2 mb-3">
                  <FaMapMarkerAlt className="text-[#1A6EC4]" size={13} /> Address & Bio
                </h4>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Residential Address
                    </label>
                    <input
                      value={formData.address}
                      onChange={(e) =>
                        setFormData({ ...formData, address: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded border text-[13px] outline-none ${
                        !isEditing
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : 'bg-white border-slate-300 focus:border-[#1A6EC4]'
                      }`}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                      Bio / Remark
                    </label>
                    <textarea
                      value={formData.remark}
                      onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                      rows={2}
                      className={`w-full px-3 py-2 rounded border text-[13px] outline-none ${
                        !isEditing
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : 'bg-white border-slate-300 focus:border-[#1A6EC4]'
                      }`}
                      disabled={!isEditing}
                    />
                  </div>
                </div>
              </div>

              {isStudent && (
                <div className="pt-3 border-t border-slate-100">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="text-[13px] font-semibold text-slate-800 flex items-center gap-2">
                      <FaMapMarkerAlt className="text-[#26BFA3]" size={13} /> Logistics &
                      Transport
                    </h4>
                    <span className="text-[10.5px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      Official Records Only
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                        Transport Mode
                      </label>
                      <select
                        value={formData.transportMode}
                        className="w-full px-3 py-2 rounded border border-slate-200 text-[13px] text-slate-500 bg-slate-50 cursor-not-allowed"
                        disabled
                      >
                        <option value="Hostel">Hostel</option>
                        <option value="Bicycle">Bicycle</option>
                        <option value="Bike">Bike</option>
                        <option value="Bus">Bus</option>
                        <option value="By Foot">By Foot</option>
                      </select>
                    </div>
                    {formData.transportMode === 'Bus' && (
                      <div>
                        <label className="block text-[11.5px] font-semibold text-slate-600 mb-1">
                          Assigned Bus
                        </label>
                        <select
                          value={formData.bus}
                          className="w-full px-3 py-2 rounded border border-slate-200 text-[13px] text-slate-500 bg-slate-50 cursor-not-allowed"
                          disabled
                        >
                          <option value="">Select Bus</option>
                          {buses.map((b) => (
                            <option key={b._id} value={b._id}>
                              {b.busNumber} - {b.route}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    To request a change in transport, please visit the Admission Cell.
                  </p>
                </div>
              )}

              {isEditing && (
                <div className="pt-3 border-t border-slate-100">
                  <h4 className="text-[13px] font-semibold text-slate-800 flex items-center gap-2 mb-2">
                    <FaLock className="text-rose-500" size={13} /> Change Password
                  </h4>
                  <input
                    type="password"
                    placeholder="Leave blank to keep current password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-[13px] focus:border-[#1A6EC4] outline-none"
                  />
                </div>
              )}
            </form>
          </DashboardPanel>
        </div>
      </div>

      {/* ID Card Modal */}
      {showIDCard && profileData && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex justify-center z-[120] modal-overlay-safe"
          onClick={() => setShowIDCard(false)}
        >
          <div
            className="bg-white rounded-md max-h-[calc(100vh-6.5rem)] shadow-2xl max-w-[460px] w-full overflow-hidden flex flex-col border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 bg-[#0A4A8F] text-white flex justify-between items-center">
              <div>
                <h3 className="text-[15px] font-semibold">Academy Identity Card</h3>
                <p className="text-[10.5px] text-white/75">Click card to flip</p>
              </div>
              <button
                onClick={() => setShowIDCard(false)}
                className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <FaTimes size={14} />
              </button>
            </div>

            <div className="px-6 py-5 perspective-1000">
              <div
                className={`relative w-full h-[250px] transition-all duration-700 preserve-3d cursor-pointer ${
                  isFlipped ? 'rotate-y-180' : ''
                }`}
                onClick={() => setIsFlipped(!isFlipped)}
              >
                {/* Front Side */}
                <div
                  id="id-card-front"
                  className="absolute inset-0 w-full h-full bg-[#0A4A8F] rounded-md shadow-lg backface-hidden text-white flex flex-col p-5 border border-white/15 overflow-hidden select-none"
                >
                  <div className="w-full flex items-center justify-between pb-2.5 border-b border-white/15 mb-3">
                    <div className="flex items-center gap-2">
                      {schoolConfig?.logo ? (
                        <img
                          src={schoolConfig.logo}
                          alt="Logo"
                          className="w-8 h-8 object-contain rounded"
                        />
                      ) : (
                        <div className="w-8 h-8 bg-[#F2A900] rounded flex items-center justify-center text-white">
                          <FaSchool size={14} />
                        </div>
                      )}
                      <div className="text-left">
                        <h4 className="font-bold text-[11px] uppercase leading-none">
                          {schoolConfig?.schoolName || schoolConfig?.name || 'EduManage'}
                        </h4>
                        <p className="text-[7px] text-white/60 uppercase mt-0.5 truncate max-w-[180px]">
                          {schoolConfig?.address || 'Campus Portal'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <h4 className="font-bold text-[10px] uppercase leading-none">
                        Session
                      </h4>
                      <p className="text-[7px] text-white/60 uppercase mt-0.5">
                        {academicYear}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-1 gap-4 items-start w-full">
                    <div className="w-24 shrink-0 flex flex-col items-center">
                      <div className="w-20 h-20 rounded overflow-hidden border-2 border-[#F2A900]">
                        <img
                          src={
                            formData.profileImage ||
                            'https://cdn-icons-png.flaticon.com/512/149/149071.png'
                          }
                          alt="Profile"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <h3 className="text-xs font-bold uppercase mt-2 text-center truncate w-full">
                        {user.name}
                      </h3>
                      <span className="text-[8px] font-semibold uppercase tracking-wider text-[#F2A900] mt-0.5">
                        {user.role}
                      </span>
                    </div>

                    <div className="flex-1 grid grid-cols-2 gap-x-3 gap-y-2 text-left">
                      <div>
                        <p className="text-[7px] text-white/60 uppercase">Enrollment</p>
                        <p className="font-semibold text-[9.5px] truncate">
                          {isStudent
                            ? profileData.rollNum
                            : 'EMP-' + profileData._id.toString().slice(-4).toUpperCase()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[7px] text-white/60 uppercase">Class</p>
                        <p className="font-semibold text-[9.5px]">
                          {isStudent
                            ? `${profileData.sClass?.grade}-${profileData.sClass?.section}`
                            : 'Faculty'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[7px] text-white/60 uppercase">Guardian</p>
                        <p className="font-semibold text-[9.5px] truncate">
                          {profileData.guardianName || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[7px] text-white/60 uppercase">Phone</p>
                        <p className="font-semibold text-[9.5px]">{user.phone}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-[7px] text-white/60 uppercase">Address</p>
                        <p className="font-medium text-[8.5px] line-clamp-1 text-white/85">
                          {profileData.address || 'Campus Resident'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[7px] text-white/60 uppercase">Transport</p>
                        <p className="font-semibold text-[8.5px]">
                          {profileData.transportMode || 'By Foot'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[7px] text-white/60 uppercase">Blood Group</p>
                        <p className="font-semibold text-[9.5px] text-[#2CE2B7]">
                          {profileData.bloodGroup || 'Unknown'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Back Side */}
                <div
                  id="id-card-back"
                  className="absolute inset-0 w-full h-full bg-white rounded-md shadow-lg backface-hidden rotate-y-180 flex flex-col p-5 border border-slate-200 text-slate-800 overflow-hidden select-none"
                >
                  <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-200 w-full">
                    <div className="p-1 bg-[#F0F7FF] text-[#1A6EC4] rounded">
                      <FaSchool size={10} />
                    </div>
                    <h4 className="font-bold text-[10px] text-slate-800 uppercase">
                      Identity Guidelines
                    </h4>
                  </div>

                  <div className="flex-1 flex gap-4 w-full">
                    <ul className="flex-1 space-y-1.5 text-left">
                      {[
                        'Carry this ID card while on campus or representing the school.',
                        'Non-transferable and must be presented on demand.',
                        'Report any loss of this card to the Office immediately.',
                        'Abide by all school rules and academic integrity standards.',
                      ].map((rule, i) => (
                        <li key={i} className="flex gap-2 items-start">
                          <span className="w-3.5 h-3.5 rounded-full bg-[#F0F7FF] text-[#1A6EC4] flex items-center justify-center text-[7px] font-bold shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <p className="text-[8.5px] text-slate-600 leading-normal">{rule}</p>
                        </li>
                      ))}
                    </ul>

                    <div className="w-24 shrink-0 flex flex-col justify-between border-l border-slate-100 pl-3">
                      <div className="text-center">
                        <div className="w-full h-8 text-[7px] bg-slate-50 rounded flex items-center justify-center border border-slate-200 italic text-slate-400">
                          signature
                        </div>
                        <p className="text-[7px] font-semibold text-slate-400 uppercase mt-1">
                          Authority
                        </p>
                      </div>
                      <div className="text-center">
                        <div className="w-9 h-9 bg-slate-50 rounded flex items-center justify-center mx-auto border border-slate-200 text-[6px] font-bold text-slate-400">
                          QR
                        </div>
                        <p className="text-[6px] text-slate-400 uppercase mt-1">Verify</p>
                      </div>
                    </div>
                  </div>

                  <div className="w-full mt-2 pt-1.5 border-t border-slate-100 text-center">
                    <p className="text-[7.5px] font-bold text-[#0A4A8F] uppercase tracking-wider">
                      EduManage • Excellence in Education
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex">
              <button
                onClick={handlePrintID}
                className="flex-1 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white font-semibold text-[12.5px] rounded transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <FaDownload size={12} /> Print / Save ID
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
