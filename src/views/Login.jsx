'use client';

import React, { useState, useEffect } from 'react';
import { useNavigate, Link, safeStorage } from '@/lib/routerCompat';
import { Lock, Mail, School, ArrowRight, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/axios';
import { getCachedSchoolConfig } from '@/utils/documentPrint';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [schoolMeta, setSchoolMeta] = useState({ name: '', logo: '' });
  const [logoError, setLogoError] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    getCachedSchoolConfig().then((data) => {
      if (mounted && data) {
        setSchoolMeta({ name: data.name || data.schoolName || '', logo: data.logo || '' });
        setLogoError(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const getLandingRoute = (user) => {
    if (!user) return '/';
    if (user.role === 'Admin') return '/admin/dashboard';
    if (user.role === 'Teacher' || user.isTeacher) return '/teacher/dashboard';
    if (user.role === 'AdmissionCell') return '/admission/dashboard';
    if (user.role === 'ExamCell') return '/cell/exam/dashboard';
    if (user.role === 'DisciplineCell') return '/cell/discipline/dashboard';
    if (user.role === 'SportsCell') return '/cell/sports/dashboard';
    if (user.role === 'ManagementCell') return '/cell/management/dashboard';
    if (user.role === 'BusDriver') return '/driver/dashboard';
    if (user.role === 'Student') return '/student/dashboard';
    return '/';
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await api.post('/auth/login', { email, password });
      const { token, user } = response.data;

      safeStorage.setItem('token', token);
      safeStorage.setItem('user', JSON.stringify(user));

      toast.success('Welcome back!');
      navigate(getLandingRoute(user));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-4xl bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Navy Brand Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#0A4A8F] to-[#0D5BB5] text-white p-7 md:p-8 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 text-white/10 pointer-events-none">
            <School size={180} strokeWidth={1.2} />
          </div>

          <div className="relative z-10 space-y-5">
            {schoolMeta.logo && !logoError && (
              <div className="w-14 h-14 rounded-md bg-white p-1.5 shadow-sm inline-flex items-center justify-center">
                <img
                  src={schoolMeta.logo}
                  alt={schoolMeta.name || 'Institution Logo'}
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div className="inline-flex items-center gap-2 bg-[#F2A900] text-white px-3 py-1 rounded text-[11px] font-bold uppercase tracking-wider">
              <ShieldCheck size={14} /> Portal Access
            </div>
            <div>
              <h1 className="text-[22px] font-bold tracking-tight leading-snug">
                {schoolMeta.name || 'EduManage Academic Portal'}
              </h1>
              <p className="text-[13px] text-white/80 mt-2 leading-relaxed">
                Unified campus workspace for Students, Faculty, Administration, and School Cells.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-4 border-t border-white/15 space-y-2 text-[12px] text-white/85">
            <div className="flex items-center justify-between">
              <span>Role-Based Dashboards</span>
              <span className="font-semibold text-[#2CE2B7]">Active</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Offline Sync Support</span>
              <span className="font-semibold text-[#F2A900]">Enabled</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 md:p-9 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-[19px] font-semibold text-slate-800">Sign in to your account</h2>
            <p className="text-[12.5px] text-slate-500 mt-1">
              Enter your institutional email and password to continue.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded text-[13.5px] text-slate-800 focus:bg-white focus:border-[#1A6EC4] outline-none transition"
                  placeholder="name@school.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded text-[13.5px] text-slate-800 focus:bg-white focus:border-[#1A6EC4] outline-none transition"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white text-[13.5px] font-semibold rounded transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <span>{loading ? 'Validating...' : 'Login to Portal'}</span>
              {!loading && <ArrowRight size={15} />}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12.5px] text-slate-500">
            <span>
              New Admin or Teacher?{' '}
              <Link to="/register" className="text-[#1A6EC4] font-semibold hover:underline">
                Create Account
              </Link>
            </span>
            <Link to="/" className="text-slate-500 hover:text-slate-800 font-medium">
              ← Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
