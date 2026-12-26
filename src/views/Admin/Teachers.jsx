'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from '@/lib/routerCompat';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import {
  FaUserTie,
  FaChalkboardTeacher,
  FaTimes,
  FaLink,
  FaTrash,
  FaPhoneAlt,
  FaEnvelope,
} from 'react-icons/fa';
import {
  Users,
  UserCheck,
  GraduationCap,
  Search,
  Plus,
  Eye,
  EyeOff,
  Award,
  ArrowRight,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';
import Pagination, { paginateItems } from '@/components/Pagination';

const initialTeacherForm = {
  name: '',
  email: '',
  password: '',
  phone: '',
  qualification: '',
  age: '',
  gender: 'Male',
};

const Teachers = () => {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [genderFilter, setGenderFilter] = useState('All');
  const [teachersPage, setTeachersPage] = useState(1);
  const [teachersPageSize, setTeachersPageSize] = useState(9);
  const navigate = useNavigate();

  useEffect(() => {
    setTeachersPage(1);
  }, [searchTerm, genderFilter]);

  // Assignment Modal State
  const [showModal, setShowModal] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [assignments, setAssignments] = useState({
    classTeacherOf: [],
    subjectTeacherOf: [],
  });
  const [loadingAssignments, setLoadingAssignments] = useState(false);

  const [formData, setFormData] = useState(initialTeacherForm);

  const fetchTeachers = async () => {
    try {
      const response = await api.get('/teacher/getall');
      setTeachers(Array.isArray(response.data) ? response.data : []);
    } catch {
      toast.error('Failed to load faculty directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  const fetchAssignments = async (teacher) => {
    setSelectedTeacher(teacher);
    setShowModal(true);
    setLoadingAssignments(true);
    try {
      const res = await api.get(`/teacher/assignments/${teacher._id}`);
      setAssignments({
        classTeacherOf: res.data?.classTeacherOf || [],
        subjectTeacherOf: res.data?.subjectTeacherOf || [],
      });
    } catch {
      toast.error('Failed to fetch assignments');
    } finally {
      setLoadingAssignments(false);
    }
  };

  const handleDeleteTeacher = async (id) => {
    if (
      !window.confirm(
        'CRITICAL: Deleting a teacher will remove their system access and unassign them from all classes/subjects. This action is permanent. Proceed?'
      )
    ) {
      return;
    }

    setSubmitting(true);
    try {
      await api.delete(`/teacher/${id}`);
      toast.success('Faculty member and records removed.');
      fetchTeachers();
    } catch {
      toast.error('Cleanup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleAddTeacher = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/teacher/register', formData);
      toast.success('Teacher registered successfully!');
      setFormData(initialTeacherForm);
      setShowPassword(false);
      setShowAddModal(false);
      fetchTeachers();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to register teacher');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const male = teachers.filter((t) => t.gender === 'Male').length;
    const female = teachers.filter((t) => t.gender === 'Female').length;
    const qualified = teachers.filter((t) => Boolean(t.qualification?.trim())).length;
    return { male, female, qualified };
  }, [teachers]);

  const filteredTeachers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return teachers.filter((teacher) => {
      const matchesGender =
        genderFilter === 'All' || teacher.gender === genderFilter;
      if (!matchesGender) return false;
      if (!query) return true;
      const hay = `${teacher.name || ''} ${teacher.qualification || ''} ${
        teacher.user?.email || teacher.email || ''
      } ${teacher.user?.phone || ''}`.toLowerCase();
      return hay.includes(query);
    });
  }, [teachers, searchTerm, genderFilter]);

  const paginatedTeachers = paginateItems(filteredTeachers, teachersPage, teachersPageSize);

  if (loading) return <Loader message="Accessing Faculty Directory..." />;

  return (
    <div className="space-y-4">
      {submitting && <Loader fullScreen text="Synchronizing Personnel Data..." />}

      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Faculty"
          value={teachers.length}
          subtitle={`${stats.male} Male • ${stats.female} Female`}
          icon={Users}
          chartPoints={[
            Math.max(teachers.length - 3, 1),
            Math.max(teachers.length - 2, 1),
            Math.max(teachers.length - 1, 1),
            teachers.length || 1,
          ]}
        />

        <KpiGradientCard
          variant="coral"
          title="Verified Staff"
          value={teachers.length}
          subtitle="Active portal accounts"
          icon={UserCheck}
          chartPoints={[
            Math.max(teachers.length - 2, 1),
            Math.max(teachers.length - 1, 1),
            teachers.length || 1,
            teachers.length || 1,
          ]}
        />

        <KpiGradientCard
          variant="royal"
          title="FACULTY DIRECTORY"
          description="Institutional Personnel Management — onboard educators, inspect class & subject allocations, and manage faculty access."
          icon={GraduationCap}
          onClick={() => setShowAddModal(true)}
        />

        <KpiGradientCard
          variant="amber"
          title="Qualified Faculty"
          value={stats.qualified}
          subtitle={`${teachers.length - stats.qualified} pending profile`}
          icon={Award}
          chartPoints={[
            Math.max(stats.qualified - 2, 1),
            Math.max(stats.qualified - 1, 1),
            stats.qualified || 1,
            stats.qualified || 1,
          ]}
        />
      </div>

      {/* Main CampusGrid Panel */}
      <DashboardPanel
        title="Faculty Directory — Institutional Personnel Management"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, email, qualification..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white w-48 sm:w-56 transition-colors"
              />
            </div>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-[#1A6EC4] focus:bg-white cursor-pointer"
            >
              <option value="All">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Register Faculty
            </button>
          </div>
        }
      >
        <div className="p-4">
          {filteredTeachers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {paginatedTeachers.items.map((teacher) => {
                const email = teacher.user?.email || teacher.email || 'Not Provided';
                const phone = teacher.user?.phone || 'Not Provided';
                const hasPhone = Boolean(teacher.user?.phone && teacher.user.phone !== 'Not Provided');

                return (
                  <div
                    key={teacher._id}
                    className="group bg-white border border-slate-200 rounded-md overflow-hidden hover:border-[#1A6EC4]/60 hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    {/* Card Header Bar */}
                    <div className="px-4 py-2.5 bg-[#F2F5F8] border-b border-slate-200 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded bg-[#0A4A8F] text-white flex items-center justify-center text-xs font-bold shrink-0">
                          {(teacher.name || 'F').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-800 truncate">
                            {teacher.name}
                          </h3>
                          <p className="text-[11px] font-medium text-slate-500 truncate">
                            {teacher.qualification || 'General Faculty'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="px-2 py-0.5 rounded bg-[#26BFA3]/15 text-[#148772] text-[10px] font-bold uppercase tracking-wider">
                          Verified
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteTeacher(teacher._id)}
                          title="Delete Teacher"
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <FaTrash className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Card Details */}
                    <div className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                          Email
                        </span>
                        <span className="font-medium text-slate-700 truncate">
                          {email}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                          Phone
                        </span>
                        <span className="font-semibold text-slate-800">
                          {phone}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                          Profile
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                            {teacher.gender || 'N/A'}
                          </span>
                          {teacher.age ? (
                            <span className="px-2 py-0.5 rounded bg-[#F0F7FF] text-[#0A4A8F] text-[10px] font-semibold">
                              Age {teacher.age}
                            </span>
                          ) : null}
                        </span>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="px-4 py-2.5 bg-[#F2F5F8]/60 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {hasPhone && (
                          <a
                            href={`tel:${teacher.user.phone}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-[#26BFA3] hover:text-white text-[11px] font-semibold transition-colors"
                          >
                            <FaPhoneAlt size={9} /> Call
                          </a>
                        )}
                        {email !== 'Not Provided' && (
                          <a
                            href={`mailto:${email}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F0F7FF] text-[#1A6EC4] hover:bg-[#1A6EC4] hover:text-white text-[11px] font-semibold transition-colors"
                          >
                            <FaEnvelope size={9} /> Mail
                          </a>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => fetchAssignments(teacher)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-200 hover:border-[#0A4A8F] text-[#0A4A8F] text-[11px] font-semibold transition-colors cursor-pointer"
                        title="View Assignments"
                      >
                        <FaLink size={10} /> Assignments
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center">
              <FaChalkboardTeacher className="w-9 h-9 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">
                {teachers.length === 0
                  ? 'No Faculty Members Registered'
                  : 'No Matching Faculty Records'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {teachers.length === 0
                  ? 'Start building your institutional faculty directory by registering your first educator.'
                  : 'Try clearing or adjusting your search query or gender filter.'}
              </p>
              {teachers.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Register First Faculty
                </button>
              )}
            </div>
          )}
        </div>
        <Pagination
          totalItems={filteredTeachers.length}
          currentPage={paginatedTeachers.currentPage}
          pageSize={teachersPageSize}
          onPageChange={setTeachersPage}
          onPageSizeChange={setTeachersPageSize}
          pageSizeOptions={[9, 18, 36]}
          itemLabel="faculty"
        />
      </DashboardPanel>

      {/* Register Faculty Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[120] flex justify-center bg-slate-900/55 backdrop-blur-[2px] modal-overlay-safe"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] text-white px-5 py-3.5 flex justify-between items-center">
              <div>
                <h2 className="text-sm font-bold tracking-tight">
                  Register Faculty — Onboarding
                </h2>
                <p className="text-[11px] text-white/75">
                  Create institutional personnel profile and portal credentials
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <FaTimes size={13} />
              </button>
            </div>

            <form onSubmit={handleAddTeacher} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Legal Full Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    placeholder="e.g. Dr. Meera Krishnan"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Work Email *
                  </label>
                  <input
                    type="email"
                    name="email"
                    placeholder="faculty@school.edu"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    placeholder="10-digit mobile"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Initial Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      placeholder="Set login password"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      className="w-full pl-3 pr-9 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0A4A8F] cursor-pointer"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Highest Qualification
                  </label>
                  <input
                    type="text"
                    name="qualification"
                    placeholder="e.g. M.Sc. Physics, B.Ed."
                    value={formData.qualification}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Age
                    </label>
                    <input
                      type="number"
                      name="age"
                      placeholder="30"
                      value={formData.age}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Gender
                    </label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      className="w-full px-2.5 py-2 bg-[#F2F5F8] border border-slate-200 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-[#1A6EC4] focus:bg-white"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1A6EC4] hover:bg-[#0A4A8F] rounded-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Registering...' : 'Finalize Registration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Faculty Assignments Matrix Modal */}
      {showModal && selectedTeacher && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px] flex justify-center z-[150] modal-overlay-safe"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white rounded-md shadow-2xl border border-slate-200 max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0A4A8F] text-white px-5 py-3.5 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-white/15 rounded flex items-center justify-center font-bold text-sm">
                  {(selectedTeacher.name || 'F').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight">
                    {selectedTeacher.name}
                  </h3>
                  <p className="text-[11px] text-white/75">
                    Class & Subject Allocation Matrix
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <FaTimes size={13} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F2F5F8]/50">
              {loadingAssignments ? (
                <div className="py-14 text-center flex flex-col items-center gap-3">
                  <div className="w-8 h-8 border-3 border-slate-200 border-t-[#0A4A8F] rounded-full animate-spin" />
                  <p className="text-xs font-semibold text-slate-400">
                    Loading Faculty Allocations...
                  </p>
                </div>
              ) : (
                <>
                  {/* Class Teacher Assignments */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <h4 className="flex items-center gap-1.5 text-[#0A4A8F] font-bold text-xs uppercase tracking-wider">
                        <FaUserTie size={12} /> Class Teacher Responsibility
                      </h4>
                      <span className="text-[10px] font-bold bg-[#F0F7FF] text-[#1A6EC4] px-2 py-0.5 rounded">
                        {assignments.classTeacherOf.length} Units
                      </span>
                    </div>
                    {assignments.classTeacherOf.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2">
                        {assignments.classTeacherOf.map((c, i) => (
                          <div
                            key={i}
                            onClick={() => navigate(`/admin/class/${c.classId}`)}
                            className="flex justify-between items-center p-3 bg-white rounded-md border border-slate-200 hover:border-[#1A6EC4] transition-all cursor-pointer group"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded bg-[#0A4A8F] text-white flex items-center justify-center font-bold text-xs">
                                {c.grade}
                              </span>
                              <span className="font-semibold text-slate-800 text-xs">
                                Class {c.grade}-{c.section}
                              </span>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0A4A8F]" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 bg-white rounded-md border border-dashed border-slate-200 text-center">
                        <p className="text-xs text-slate-400 italic">
                          No primary class ownership
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Subject Teacher Assignments */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <h4 className="flex items-center gap-1.5 text-[#148772] font-bold text-xs uppercase tracking-wider">
                        <FaChalkboardTeacher size={12} /> Subject Specializations
                      </h4>
                      <span className="text-[10px] font-bold bg-[#26BFA3]/15 text-[#148772] px-2 py-0.5 rounded">
                        {assignments.subjectTeacherOf.length} Papers
                      </span>
                    </div>
                    {assignments.subjectTeacherOf.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2">
                        {assignments.subjectTeacherOf.map((s, i) => (
                          <div
                            key={i}
                            onClick={() => navigate(`/admin/class/${s.classId}`)}
                            className="flex justify-between items-center p-3 bg-white rounded-md border border-slate-200 hover:border-[#26BFA3] transition-all cursor-pointer group"
                          >
                            <div>
                              <span className="font-bold text-slate-800 text-xs block">
                                {s.subjectName}
                              </span>
                              <span className="text-[11px] font-medium text-[#148772]">
                                Class {s.grade}-{s.section}
                              </span>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#148772]" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 bg-white rounded-md border border-dashed border-slate-200 text-center">
                        <p className="text-xs text-slate-400 italic">
                          No subject assignments found
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 bg-[#0A4A8F] hover:bg-[#083B73] text-white text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                Close Matrix
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Teachers;
