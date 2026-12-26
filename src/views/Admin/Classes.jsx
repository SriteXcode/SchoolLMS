'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from '@/lib/routerCompat';
import api from '@/lib/axios';
import toast from 'react-hot-toast';
import { FaUserTie, FaChalkboard, FaEdit, FaTimes, FaTrash } from 'react-icons/fa';
import {
  Building2,
  Users,
  UserCheck,
  AlertCircle,
  Plus,
  Search,
  BookOpen,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import Loader from '@/components/Loader';
import { KpiGradientCard, DashboardPanel } from '@/components/DashboardWidgets';

const Classes = () => {
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingClassId, setEditingClassId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [classRes, teacherRes] = await Promise.all([
        api.get('/class/getall'),
        api.get('/teacher/getall'),
      ]);
      setClasses(Array.isArray(classRes.data) ? classRes.data : []);
      setTeachers(Array.isArray(teacherRes.data) ? teacherRes.data : []);
    } catch {
      toast.error('Failed to load classes or teachers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddClass = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/class/create', { grade, section, teacherId: selectedTeacher });
      toast.success('Class created successfully!');
      setGrade('');
      setSection('');
      setSelectedTeacher('');
      setShowModal(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create class');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignTeacher = async (classId, teacherId) => {
    try {
      await api.put('/class/assign-teacher', { classId, teacherId });
      toast.success('Teacher assigned!');
      setEditingClassId(null);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Assignment failed');
    }
  };

  const handleDeleteClass = async (id) => {
    if (
      !window.confirm(
        'CRITICAL: Deleting a class will unassign all its students and remove all associated timetables. This cannot be undone. Proceed?'
      )
    ) {
      return;
    }

    setSubmitting(true);
    try {
      await api.delete(`/class/${id}`);
      toast.success('Class and related records cleaned up.');
      fetchData();
    } catch {
      toast.error('Cleanup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const assignedCount = useMemo(
    () => classes.filter((c) => Boolean(c.classTeacher)).length,
    [classes]
  );
  const vacantCount = classes.length - assignedCount;

  const filteredClasses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return classes;
    return classes.filter((cls) => {
      const unitLabel = `${cls.grade || ''} ${cls.section || ''} class ${cls.grade}-${cls.section}`.toLowerCase();
      const headName = (cls.classTeacher?.name || '').toLowerCase();
      return unitLabel.includes(query) || headName.includes(query);
    });
  }, [classes, searchTerm]);

  if (loading) return <Loader message="Syncing Institutional Class Matrix..." />;

  return (
    <div className="space-y-4">
      {/* CampusGrid Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiGradientCard
          variant="teal"
          title="Total Academic Units"
          value={classes.length}
          subtitle={`${assignedCount} assigned heads`}
          icon={Building2}
          chartPoints={[
            Math.max(classes.length - 4, 1),
            Math.max(classes.length - 2, 1),
            Math.max(classes.length - 1, 1),
            classes.length || 1,
          ]}
        />

        <KpiGradientCard
          variant="coral"
          title="Vacant Faculty Heads"
          value={vacantCount}
          subtitle={vacantCount === 0 ? 'All units staffed' : 'Needs class teacher'}
          icon={vacantCount === 0 ? UserCheck : AlertCircle}
          chartPoints={[vacantCount + 2, vacantCount + 1, vacantCount, vacantCount]}
        />

        <KpiGradientCard
          variant="royal"
          title="ACADEMIC UNITS"
          description="Institutional Class Management — register grade sections, assign faculty heads, and manage unit rosters."
          icon={GraduationCap}
          onClick={() => setShowModal(true)}
        />

        <KpiGradientCard
          variant="amber"
          title="Available Faculty"
          value={teachers.length}
          subtitle="Registered educators"
          icon={Users}
          chartPoints={[
            Math.max(teachers.length - 3, 1),
            Math.max(teachers.length - 1, 1),
            teachers.length || 1,
            teachers.length || 1,
          ]}
        />
      </div>

      {/* Main CampusGrid Panel */}
      <DashboardPanel
        title="Institutional Class Management"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search grade, section, head..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F5F8] border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1A6EC4] focus:bg-white w-48 sm:w-56 transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0A4A8F] hover:bg-[#1A6EC4] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add New Class
            </button>
          </div>
        }
      >
        <div className="p-4">
          {filteredClasses.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-md bg-[#F2F5F8]/60 py-12 px-4 text-center">
              <FaChalkboard className="w-9 h-9 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">
                {classes.length === 0 ? 'No Academic Units Found' : 'No Matching Units'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {classes.length === 0
                  ? 'Initialize your institutional structure by registering your first grade and section.'
                  : 'Try adjusting your search query or register a new academic unit.'}
              </p>
              {classes.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Register First Class
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredClasses.map((cls) => {
                const isEditing = editingClassId === cls._id;
                const subjectsCount = Array.isArray(cls.subjects) ? cls.subjects.length : 0;

                return (
                  <div
                    key={cls._id}
                    onClick={() => {
                      if (!isEditing) navigate(`/admin/class/${cls._id}`);
                    }}
                    className="group bg-white border border-slate-200 rounded-md overflow-hidden hover:border-[#1A6EC4]/60 hover:shadow-md transition-all cursor-pointer flex flex-col"
                  >
                    {/* Compact Navy-Top Header Bar */}
                    <div className="px-4 py-2.5 bg-[#F2F5F8] border-b border-slate-200 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded bg-[#0A4A8F] text-white flex items-center justify-center text-xs font-bold shrink-0">
                          {cls.grade}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-800 group-hover:text-[#0A4A8F] transition-colors truncate">
                            Class {cls.grade}-{cls.section}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="px-2 py-0.5 rounded bg-[#26BFA3]/15 text-[#148772] text-[10px] font-bold uppercase tracking-wider">
                          Active Unit
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingClassId(isEditing ? null : cls._id);
                          }}
                          title="Assign / Change Class Teacher"
                          className={`p-1.5 rounded transition-colors cursor-pointer ${
                            isEditing
                              ? 'bg-[#0A4A8F] text-white'
                              : 'text-slate-400 hover:text-[#1A6EC4] hover:bg-white'
                          }`}
                        >
                          <FaEdit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteClass(cls._id);
                          }}
                          disabled={submitting}
                          title="Delete Class"
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <FaTrash className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      {isEditing ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="p-3 bg-[#F2F5F8] rounded-md border border-[#1A6EC4]/30 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0A4A8F]">
                              Assign Faculty Head
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingClassId(null)}
                              className="text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              <FaTimes className="w-3 h-3" />
                            </button>
                          </div>
                          <select
                            className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1A6EC4] text-slate-700"
                            defaultValue={cls.classTeacher?._id || ''}
                            onChange={(e) => handleAssignTeacher(cls._id, e.target.value)}
                          >
                            <option value="">-- Select Faculty Head --</option>
                            {teachers.map((t) => (
                              <option key={t._id} value={t._id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 p-2.5 rounded-md bg-[#F2F5F8]/70 border border-slate-100">
                          <div
                            className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${
                              cls.classTeacher
                                ? 'bg-[#1A6EC4]/10 text-[#0A4A8F]'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            <FaUserTie className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Faculty Head
                            </p>
                            <p className="text-xs font-bold text-slate-800 truncate">
                              {cls.classTeacher ? cls.classTeacher.name : 'Unassigned'}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Footer Metadata & Action */}
                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                          <BookOpen className="w-3.5 h-3.5 text-[#26BFA3]" />
                          {subjectsCount} {subjectsCount === 1 ? 'Subject' : 'Subjects'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#0A4A8F] font-semibold group-hover:translate-x-0.5 transition-transform">
                          Open Unit
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DashboardPanel>

      {/* Register New Class Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px] flex justify-center modal-overlay-safe z-[120]">
          <div className="bg-white rounded-md w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#0A4A8F] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold tracking-tight">Register Academic Unit</h2>
                <p className="text-[11px] text-white/75">
                  Configure grade level, section division, and faculty head
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <FaTimes className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleAddClass} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Grade Level *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 10"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-md focus:outline-none focus:border-[#1A6EC4] text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Section *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. A"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-md focus:outline-none focus:border-[#1A6EC4] text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Faculty Head (Optional)
                </label>
                <select
                  value={selectedTeacher}
                  onChange={(e) => setSelectedTeacher(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-md focus:outline-none focus:border-[#1A6EC4] text-slate-800 bg-white"
                >
                  <option value="">-- Assign Later --</option>
                  {teachers.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1A6EC4] hover:bg-[#0A4A8F] rounded-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Provisioning...' : 'Confirm & Initialize'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Classes;
