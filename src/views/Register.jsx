'use client';

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from '@/lib/routerCompat';
import { User, Phone, Mail, Lock, Shield, School, ArrowRight, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/axios';
import { getCachedSchoolConfig } from '@/utils/documentPrint';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('Admin');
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

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/register', { name, email, phone, password, role });
      toast.success(
        role === 'Teacher'
          ? 'Request sent! Wait for Admin approval.'
          : 'Registration successful! Please login.'
      );
      navigate('/login');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-4xl bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Navy Brand Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#0A4A8F] to-[#1877D2] text-white p-7 md:p-8 flex flex-col justify-between relative overflow-hidden">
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
              <Shield size={14} /> Onboarding
            </div>
            <div>
              <h1 className="text-[22px] font-bold tracking-tight leading-snug">
                Create Portal Account
              </h1>
              <p className="text-[13px] text-white/80 mt-2 leading-relaxed">
                Register as an Administrator or Faculty member to manage classes, attendance, exams, and campus operations.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-8 p-3.5 rounded bg-white/10 border border-white/15 text-[12px] text-white/90 leading-relaxed">
            <strong className="text-[#F2A900] block mb-0.5">Student Accounts</strong>
            Students are enrolled by the Admin or Admission Cell. Credentials use your roll number email and registered phone password.
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 md:p-9">
          <div className="mb-5">
            <h2 className="text-[19px] font-semibold text-slate-800">Account Registration</h2>
            <p className="text-[12.5px] text-slate-500 mt-1">
              Fill in your details below to register.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] text-slate-800 focus:bg-white focus:border-[#1A6EC4] outline-none"
                    placeholder="John Doe"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] text-slate-800 focus:bg-white focus:border-[#1A6EC4] outline-none"
                    placeholder="1234567890"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] text-slate-800 focus:bg-white focus:border-[#1A6EC4] outline-none"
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
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] text-slate-800 focus:bg-white focus:border-[#1A6EC4] outline-none"
                    placeholder="Min 6 characters"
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
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Registration Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-[13px] font-medium text-slate-800 focus:bg-white focus:border-[#1A6EC4] outline-none cursor-pointer"
              >
                <option value="Admin">Master Admin</option>
                <option value="Teacher">Academic Teacher</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#1A6EC4] hover:bg-[#0A4A8F] text-white text-[13.5px] font-semibold rounded transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
              {!loading && <ArrowRight size={15} />}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-[12.5px] text-slate-500">
            <span>
              Already registered?{' '}
              <Link to="/login" className="text-[#1A6EC4] font-semibold hover:underline">
                Sign In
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

export default Register;
