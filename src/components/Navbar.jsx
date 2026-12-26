'use client';

import React, { useState, useEffect } from 'react';
import { Link, useLocation, safeStorage } from '@/lib/routerCompat';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, LayoutDashboard } from 'lucide-react';
import { getCachedSchoolConfig } from '@/utils/documentPrint';

const MotionDiv = motion.div;

const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [schoolName, setSchoolName] = useState('School Management Portal');
  const [schoolLogo, setSchoolLogo] = useState('');
  const [logoError, setLogoError] = useState(false);
  const [user, setUser] = useState(null);
  const location = useLocation();

  useEffect(() => {
    const syncUser = () => {
      try {
        const userString = safeStorage.getItem('user');
        setUser(userString ? JSON.parse(userString) : null);
      } catch {
        setUser(null);
      }
    };
    syncUser();
    window.addEventListener('userProfileUpdated', syncUser);
    return () => window.removeEventListener('userProfileUpdated', syncUser);
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;
    const applyConfig = (data) => {
      if (!mounted || !data) return;
      const name = data.name || data.schoolName;
      if (name) setSchoolName(name);
      if (data.logo !== undefined) {
        setSchoolLogo(data.logo || '');
        setLogoError(false);
      }
    };
    getCachedSchoolConfig().then(applyConfig);
    const onConfigUpdate = (e) => applyConfig(e?.detail);
    window.addEventListener('schoolConfigUpdated', onConfigUpdate);
    return () => {
      mounted = false;
      window.removeEventListener('schoolConfigUpdated', onConfigUpdate);
    };
  }, []);

  // Hide public Navbar on dashboard portal routes that use PortalShell
  if (
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/teacher') ||
    location.pathname.startsWith('/admission') ||
    location.pathname.startsWith('/cell') ||
    location.pathname.startsWith('/student') ||
    location.pathname.startsWith('/driver')
  ) {
    return null;
  }

  const getDashboardLink = () => {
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

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/wall-of-fame', label: 'Wall of Fame' },
    { to: '/achievements', label: 'Achievements' },
    { to: '/gallery', label: 'Gallery' },
    { to: '/calendar', label: 'Calendar' },
    { to: '/notices', label: 'Notices' },
  ];

  const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev);

  return (
    <>
      <nav className="h-14 sticky top-0 z-50 flex items-stretch shadow-sm bg-[#0A4A8F] text-white">
        {/* Amber-Gold Brand Tile matching PortalShell */}
        <Link
          to="/"
          className="bg-[#F2A900] hover:bg-[#e09c00] transition px-4 md:px-5 flex items-center gap-2.5 shrink-0"
        >
          {schoolLogo && !logoError && (
            <img
              src={schoolLogo}
              alt={schoolName}
              onError={() => setLogoError(true)}
              className="w-8 h-8 rounded bg-white p-0.5 object-contain shrink-0 shadow-xs"
            />
          )}
          <span className="font-bold tracking-wide text-[17px] md:text-[18px] text-white uppercase">
            EDUMANAGE
          </span>
        </Link>

        {/* Deep Navy Main Navigation */}
        <div className="flex-1 flex items-center justify-between px-4 md:px-6 min-w-0">
          <div className="hidden lg:block text-[13.5px] font-medium text-white/85 truncate max-w-[240px]">
            {schoolName}
          </div>

          {/* Desktop Links */}
          <div className="hidden md:flex items-center gap-1 lg:gap-2">
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded text-[13px] font-medium transition ${
                    active
                      ? 'bg-white/15 text-white font-semibold'
                      : 'text-white/85 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Desktop Auth Actions */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {!user ? (
              <>
                <Link
                  to="/register"
                  className="px-3.5 py-1.5 rounded border border-white/30 text-white text-[12.5px] font-semibold hover:bg-white/10 transition"
                >
                  Register
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-1.5 rounded bg-[#F2A900] text-white text-[12.5px] font-semibold hover:bg-[#e09c00] transition shadow-xs"
                >
                  Login
                </Link>
              </>
            ) : (
              <Link
                to={getDashboardLink()}
                className="px-4 py-1.5 rounded bg-[#26BFA3] hover:bg-[#20ab91] text-white text-[12.5px] font-semibold transition flex items-center gap-1.5 shadow-xs"
              >
                <LayoutDashboard size={14} />
                <span>Dashboard</span>
              </Link>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <div className="md:hidden flex items-center justify-between w-full">
            <span className="text-[13px] font-medium text-white/90 truncate pr-2">
              {schoolName}
            </span>
            <button
              type="button"
              onClick={toggleMobileMenu}
              className="p-1.5 rounded bg-white/10 text-white hover:bg-white/20 transition cursor-pointer"
              aria-label="Toggle Menu"
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <MotionDiv
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed inset-x-0 top-14 bg-white border-b border-slate-200 shadow-lg z-40 md:hidden divide-y divide-slate-100"
          >
            <div className="py-1">
              {navItems.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={toggleMobileMenu}
                    className={`block px-5 py-2.5 text-[13.5px] font-medium ${
                      active
                        ? 'text-[#1A6EC4] bg-[#F0F7FF] font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <div className="p-4 flex gap-2.5 bg-slate-50">
              {!user ? (
                <>
                  <Link
                    to="/register"
                    onClick={toggleMobileMenu}
                    className="flex-1 py-2 rounded border border-slate-300 bg-white text-slate-700 text-center text-[13px] font-semibold"
                  >
                    Register
                  </Link>
                  <Link
                    to="/login"
                    onClick={toggleMobileMenu}
                    className="flex-1 py-2 rounded bg-[#0A4A8F] text-white text-center text-[13px] font-semibold"
                  >
                    Login
                  </Link>
                </>
              ) : (
                <Link
                  to={getDashboardLink()}
                  onClick={toggleMobileMenu}
                  className="w-full py-2 rounded bg-[#26BFA3] text-white text-center text-[13px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard size={15} /> Go to Dashboard
                </Link>
              )}
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
