'use client';

import React, { Suspense, useEffect, useState, useRef } from 'react';
import { Link, useLocation, useNavigate, safeStorage } from '@/lib/routerCompat';
import { motion, AnimatePresence } from 'framer-motion';

const MotionDiv = motion.div;
const MotionAside = motion.aside;
import {
  LayoutGrid,
  Bell,
  BookOpen,
  Settings,
  Calendar,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  LogOut,
  UserCircle,
  ExternalLink,
  ArrowLeft,
} from 'lucide-react';
import api from '@/lib/axios';
import { DashboardSkeleton } from './Skeleton';
import { getCachedSchoolConfig } from '@/utils/documentPrint';

/**
 * CampusGrid Shell: 56px Amber + Navy Topbar, 240px white divider sidebar, and #F2F5F8 content canvas.
 */
const PortalShell = ({
  brandName = 'EDUMANAGE',
  schoolName: schoolNameProp,
  portalLabel,
  user,
  userSubtitle,
  profilePath = '/',
  navLinks = [],
  backLink,
  sidebarBanner,
  onLogout,
  children,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [fetchedSchoolName, setFetchedSchoolName] = useState('EduManage School Portal');
  const [schoolLogo, setSchoolLogo] = useState('');
  const [logoError, setLogoError] = useState(false);
  const schoolName = schoolNameProp || fetchedSchoolName;
  const [recentNotices, setRecentNotices] = useState([]);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [todayDay, setTodayDay] = useState('');
  const profileRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    setTodayDay(new Date().getDate());
  }, []);

  useEffect(() => {
    let mounted = true;
    const applyConfig = (data) => {
      if (!mounted || !data) return;
      const name = data.name || data.schoolName;
      if (name && !schoolNameProp) setFetchedSchoolName(name);
      if (data.logo !== undefined) {
        setSchoolLogo(data.logo || '');
        setLogoError(false);
      }
    };
    const loadShellMeta = async () => {
      try {
        const token = safeStorage.getItem('token');
        const configPromise = getCachedSchoolConfig();
        const noticePromise = token ? api.get('/notice/getall') : Promise.resolve(null);
        const [configData, noticeRes] = await Promise.allSettled([
          configPromise,
          noticePromise,
        ]);
        if (!mounted) return;
        if (configData.status === 'fulfilled' && configData.value) {
          applyConfig(configData.value);
        }
        if (noticeRes.status === 'fulfilled' && Array.isArray(noticeRes.value?.data)) {
          setRecentNotices(noticeRes.value.data.slice(0, 5));
        }
      } catch {
        // Non-blocking metadata fetch
      }
    };
    loadShellMeta();
    const onConfigUpdate = (e) => applyConfig(e?.detail);
    window.addEventListener('schoolConfigUpdated', onConfigUpdate);
    return () => {
      mounted = false;
      window.removeEventListener('schoolConfigUpdated', onConfigUpdate);
    };
  }, [schoolNameProp]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setIsProfileMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleGroup = (label) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [label]: prev[label] === undefined ? false : !prev[label],
    }));
  };

  const displayName = user?.name || 'User';
  const displayRole = userSubtitle || user?.role || 'Portal';

  const getDashboardHome = () => {
    const firstDirect = navLinks.find((item) => item.to || item.path);
    return firstDirect?.to || firstDirect?.path || '/';
  };

  const renderAvatar = () => {
    if (
      user?.profileImage &&
      user.profileImage !== 'https://cdn-icons-png.flaticon.com/512/149/149071.png'
    ) {
      return (
        <img
          src={user.profileImage}
          alt={displayName}
          className="w-8 h-8 rounded-full object-cover border border-white/40 shrink-0"
        />
      );
    }
    return (
      <div className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center text-xs font-bold border border-white/30 shrink-0">
        {displayName.charAt(0).toUpperCase()}
      </div>
    );
  };

  const isLinkActive = (targetPath) => {
    if (!targetPath) return false;
    const currentFull = location.pathname + location.search;
    return currentFull === targetPath || location.pathname === targetPath;
  };

  const renderNavIcon = (icon, size = 16) => {
    if (!icon) return null;
    if (React.isValidElement(icon)) return icon;
    const IconComponent = icon;
    return <IconComponent size={size} />;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white text-slate-700 select-none">
      {backLink && (
        <div className="px-3 pt-3 pb-2 border-b border-slate-100">
          <Link
            to={backLink.to}
            onClick={() => setIsSidebarOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded bg-[#FFF7E0] text-[#9A6700] hover:bg-[#FDECB8] transition text-[12px] font-semibold"
          >
            <ArrowLeft size={14} />
            <span>{backLink.label}</span>
          </Link>
        </div>
      )}

      {sidebarBanner && (
        <div className="px-3 pt-3 pb-2 border-b border-slate-100">{sidebarBanner}</div>
      )}

      <nav className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
        {navLinks.map((item, idx) => {
          if (item.isHeader && item.subLinks) {
            const isExpanded = expandedGroups[item.label] !== false;
            const hasActiveChild = item.subLinks.some((sub) =>
              isLinkActive(sub.path || sub.to)
            );
            const GroupIcon = item.icon;
            return (
              <div key={`group-${idx}`} className="bg-white">
                <button
                  type="button"
                  onClick={() => toggleGroup(item.label)}
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-[13px] transition-colors ${
                    hasActiveChild
                      ? 'text-[#1A6EC4] font-semibold bg-[#F4F9FF]'
                      : 'text-slate-600 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {GroupIcon && (
                      <span className="text-[14px] text-slate-500 shrink-0">
                        {renderNavIcon(GroupIcon, 15)}
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isExpanded ? (
                    <ChevronDown size={14} className="text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight size={14} className="text-slate-400 shrink-0" />
                  )}
                </button>
                {isExpanded && (
                  <div className="bg-slate-50/70 border-t border-slate-100 divide-y divide-slate-100/80">
                    {item.subLinks.map((sub, subIdx) => {
                      const subTarget = sub.path || sub.to;
                      const active = isLinkActive(subTarget);
                      return (
                        <Link
                          key={subIdx}
                          to={subTarget}
                          onClick={() => setIsSidebarOpen(false)}
                          className={`block pl-10 pr-4 py-2 text-[12.5px] transition-colors ${
                            active
                              ? 'text-[#1A6EC4] font-semibold bg-[#EBF4FF] border-l-[3px] border-[#1A6EC4]'
                              : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                          }`}
                        >
                          {sub.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          const target = item.to || item.path;
          const active = isLinkActive(target);
          const IconComp = item.icon;

          return (
            <Link
              key={target || idx}
              to={target}
              onClick={() => setIsSidebarOpen(false)}
              className={`flex items-center justify-between px-4 py-2.5 text-[13px] transition-colors ${
                active
                  ? 'text-[#1A6EC4] font-semibold bg-[#F0F7FF] border-l-[3px] border-[#1A6EC4]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium border-l-[3px] border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`text-[15px] shrink-0 ${
                    active ? 'text-[#1A6EC4]' : 'text-slate-500'
                  }`}
                >
                  {renderNavIcon(IconComp, 16)}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.hasArrow && (
                <ChevronDown size={13} className="text-slate-400 shrink-0" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3 space-y-1.5 bg-slate-50/50">
        <Link
          to={profilePath}
          onClick={() => setIsSidebarOpen(false)}
          className="flex items-center gap-2.5 px-3 py-2 rounded text-[12.5px] font-medium text-slate-600 hover:bg-white hover:text-[#1A6EC4] transition"
        >
          <UserCircle size={15} />
          <span>My Profile</span>
        </Link>
        <Link
          to="/"
          onClick={() => setIsSidebarOpen(false)}
          className="flex items-center gap-2.5 px-3 py-2 rounded text-[12.5px] font-medium text-slate-600 hover:bg-white hover:text-[#1A6EC4] transition"
        >
          <ExternalLink size={15} />
          <span>Public Portal</span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-[12.5px] font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer"
        >
          <LogOut size={15} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F5F8] text-slate-800">
      {/* Top Enterprise Header Bar */}
      <header className="h-14 sticky top-0 z-40 flex items-stretch shadow-sm">
        {/* Amber-Gold Brand Tile */}
        <div className="w-auto md:w-60 bg-[#F2A900] flex items-center justify-between px-3 md:px-4 shrink-0">
          <button
            type="button"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className="md:hidden mr-2 p-1.5 rounded text-white hover:bg-black/10 transition"
            aria-label="Toggle Menu"
          >
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link
            to={getDashboardHome()}
            className="flex items-center gap-2 text-white font-bold tracking-wide text-[18px] md:text-[19px] mx-auto md:mx-0 min-w-0"
          >
            {schoolLogo && !logoError && (
              <img
                src={schoolLogo}
                alt={schoolName}
                onError={() => setLogoError(true)}
                className="w-8 h-8 rounded bg-white p-0.5 object-contain shrink-0 shadow-xs"
              />
            )}
            <span className="uppercase truncate">{brandName}</span>
          </Link>
          {portalLabel && (
            <span className="hidden lg:inline-block text-[10px] font-semibold uppercase tracking-wider bg-black/15 text-white px-2 py-0.5 rounded">
              {portalLabel}
            </span>
          )}
        </div>

        {/* Deep Navy Main Top Bar */}
        <div className="flex-1 bg-[#0A4A8F] text-white flex items-center justify-between px-3 md:px-5 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[14px] md:text-[15.5px] font-medium truncate">
              {schoolName}
            </span>
          </div>

          <div className="flex items-stretch h-full shrink-0">
            {/* 5 Flush Square Colored Action Tiles */}
            <div className="hidden sm:flex items-stretch h-full">
              <button
                type="button"
                onClick={() => navigate(getDashboardHome())}
                title="Dashboard Home"
                className="w-12 h-full bg-[#4B85BC] hover:bg-[#5893CA] flex items-center justify-center transition cursor-pointer"
              >
                <LayoutGrid size={17} />
              </button>

              <div className="relative h-full" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setIsNotifOpen((prev) => !prev)}
                  title="Recent Notifications"
                  className="w-12 h-full bg-[#6C757D] hover:bg-[#7A838B] flex items-center justify-center relative transition cursor-pointer"
                >
                  <Bell size={17} />
                  {recentNotices.length > 0 && (
                    <span className="absolute top-2 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-white text-slate-800 text-[10px] font-bold flex items-center justify-center shadow-xs">
                      {recentNotices.length}
                    </span>
                  )}
                </button>

                {isNotifOpen && (
                  <div className="absolute right-0 mt-1 w-72 bg-white text-slate-800 rounded-md shadow-lg border border-slate-200 z-50 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-slate-800">
                        Recent Notices
                      </span>
                      <Link
                        to="/notices"
                        onClick={() => setIsNotifOpen(false)}
                        className="text-[11px] font-semibold text-[#1A6EC4] hover:underline"
                      >
                        View All
                      </Link>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {recentNotices.length > 0 ? (
                        recentNotices.map((n) => (
                          <div key={n._id} className="px-4 py-2.5 hover:bg-slate-50">
                            <p className="text-[12.5px] font-semibold text-slate-800 line-clamp-1">
                              {n.title}
                            </p>
                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                              {n.details}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="px-4 py-6 text-center text-[12px] text-slate-400">
                          No recent notices
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate('/notices')}
                title="Notice Board"
                className="w-12 h-full bg-[#8B2E5D] hover:bg-[#9C376B] flex items-center justify-center relative transition cursor-pointer"
              >
                <BookOpen size={17} />
                {recentNotices.length > 0 && (
                  <span className="absolute top-2 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E53935] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {recentNotices.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate(profilePath)}
                title="Profile & Settings"
                className="w-12 h-full bg-[#3A8446] hover:bg-[#449652] flex items-center justify-center transition cursor-pointer"
              >
                <Settings size={17} />
              </button>

              <button
                type="button"
                onClick={() => navigate('/calendar')}
                title="School Calendar"
                className="w-12 h-full bg-[#C93B32] hover:bg-[#D8453B] flex items-center justify-center relative transition cursor-pointer"
              >
                <Calendar size={17} />
                <span className="absolute top-2 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E53935] border border-white/40 text-white text-[10px] font-bold flex items-center justify-center">
                  {todayDay}
                </span>
              </button>
            </div>

            {/* User Profile Block */}
            <div className="relative h-full" ref={profileRef}>
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                className="h-full flex items-center gap-2.5 pl-3 pr-2 md:px-3.5 hover:bg-white/10 transition cursor-pointer"
              >
                {renderAvatar()}
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-[12px] font-semibold text-white truncate max-w-[130px]">
                    {displayName}
                  </div>
                  <div className="text-[10.5px] text-white/80 truncate max-w-[130px]">
                    {displayRole}
                  </div>
                </div>
                <ChevronDown size={14} className="text-white/80 shrink-0" />
              </button>

              {isProfileMenuOpen && (
                <div className="absolute right-0 mt-1 w-48 bg-white text-slate-700 rounded-md shadow-lg border border-slate-200 py-1 z-50">
                  <div className="px-3.5 py-2 border-b border-slate-100 md:hidden">
                    <p className="text-[12.5px] font-semibold text-slate-900 truncate">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{displayRole}</p>
                  </div>
                  <Link
                    to={profilePath}
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-[12.5px] hover:bg-slate-50 hover:text-[#1A6EC4]"
                  >
                    <UserCircle size={15} />
                    <span>My Profile</span>
                  </Link>
                  <Link
                    to="/"
                    onClick={() => setIsProfileMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-[12.5px] hover:bg-slate-50 hover:text-[#1A6EC4]"
                  >
                    <ExternalLink size={15} />
                    <span>Public Site</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-[12.5px] text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Body Layout: Sidebar + Content Canvas */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden md:block w-60 shrink-0 bg-white border-r border-slate-200 sticky top-14 h-[calc(100vh-3.5rem)]">
          {sidebarContent}
        </aside>

        {/* Mobile Sidebar Drawer */}
        <AnimatePresence>
          {isSidebarOpen && (
            <>
              <MotionDiv
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsSidebarOpen(false)}
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-40 md:hidden"
              />
              <MotionAside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 26, stiffness: 240 }}
                className="fixed inset-y-0 left-0 w-64 bg-white z-50 md:hidden shadow-2xl pt-0"
              >
                <div className="h-14 bg-[#F2A900] px-4 flex items-center justify-between text-white">
                  <span className="font-bold tracking-wide text-[17px] uppercase">
                    {brandName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSidebarOpen(false)}
                    className="p-1 rounded hover:bg-black/10"
                  >
                    <X size={19} />
                  </button>
                </div>
                <div className="h-[calc(100vh-3.5rem)]">{sidebarContent}</div>
              </MotionAside>
            </>
          )}
        </AnimatePresence>

        {/* Main Content Canvas */}
        <main className="flex-1 min-w-0 p-4 md:p-5 lg:p-6 overflow-x-hidden">
          <div className="max-w-[1380px] mx-auto animate-page-enter">
            <Suspense fallback={<DashboardSkeleton />}>{children}</Suspense>
          </div>
        </main>
      </div>
    </div>
  );
};

export default PortalShell;
