'use client';

import React, { useEffect, useState } from 'react';
import { useNavigate, StudentOutletContext, safeStorage } from '@/lib/routerCompat';
import PortalGuard from '@/components/PortalGuard';
import {
  FaHome,
  FaClipboardCheck,
  FaBookOpen,
  FaListAlt,
  FaFileAlt,
  FaCreditCard,
  FaExclamationTriangle,
  FaBus,
} from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '@/lib/axios';
import PortalShell from '@/components/PortalShell';

const StudentLayoutInner = ({ children }) => {
  const navigate = useNavigate();
  const [student, setStudent] = useState(null);
  const [busLiveWidget, setBusLiveWidget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAssigned, setIsAssigned] = useState(true);
  const [user] = useState(() => {
    try {
      const userString = safeStorage.getItem('user');
      return userString ? JSON.parse(userString) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get('/student/profile');
        setStudent(res.data);
        safeStorage.setItem('studentId', res.data._id);
        if (res.data.sClass) {
          safeStorage.setItem('classId', res.data.sClass._id);
        }
        setIsAssigned(true);
      } catch (err) {
        if (err.response && err.response.status === 404) {
          setIsAssigned(false);
        } else {
          console.error(err);
          toast.error('Failed to load profile');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  useEffect(() => {
    if (!student?.bus) {
      setBusLiveWidget(null);
      return undefined;
    }
    let mounted = true;
    const pollBusWidget = async () => {
      try {
        const res = await api.get('/bus-tracking/my-bus');
        if (mounted) setBusLiveWidget(res.data);
      } catch {
        // ignore widget polling errors
      }
    };
    pollBusWidget();
    const timer = setInterval(pollBusWidget, 15000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [student?.bus]);

  const handleLogout = () => {
    safeStorage.clear();
    navigate('/login');
  };

  const navLinks = [
    { to: '/student/dashboard', icon: <FaHome />, label: 'Dashboard' },
    { to: '/student/attendance', icon: <FaClipboardCheck />, label: 'Attendance' },
    { to: '/student/homework', icon: <FaBookOpen />, label: 'Homework' },
    { to: '/student/exams', icon: <FaListAlt />, label: 'Exams' },
    { to: '/student/mock-tests', icon: <FaFileAlt />, label: 'Mock Tests' },
    { to: '/student/participation', icon: <FaClipboardCheck />, label: 'Events & Forms' },
    { to: '/student/syllabus', icon: <FaFileAlt />, label: 'Syllabus' },
    { to: '/student/fees', icon: <FaCreditCard />, label: 'My Fees' },
    { to: '/student/bus-track', icon: <FaBus />, label: 'Live Bus' },
    { to: '/student/comms', icon: <FaExclamationTriangle />, label: 'Raise Issue' },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F2F5F8] space-y-3">
        <div className="w-10 h-10 border-4 border-[#1A6EC4] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-[#1A6EC4] font-semibold tracking-wider text-xs uppercase">
          Loading Student Portal...
        </p>
      </div>
    );
  }

  if (!isAssigned) {
    return (
      <div className="min-h-screen bg-[#F2F5F8] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-md shadow-sm border border-slate-200 max-w-md w-full relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1.5 bg-[#F2A900]"></div>
          <FaExclamationTriangle className="text-5xl text-[#F2A900] mx-auto mb-5" />
          <h1 className="text-xl font-bold text-slate-900 mb-2">Class Not Assigned</h1>
          <p className="text-slate-600 text-[13.5px] mb-6 leading-relaxed">
            Welcome, <b className="text-slate-900">{user.name}</b>! Your account is active,
            but your class assignment is pending. Please contact the <b>School Admin</b> to
            finalize your registration.
          </p>
          <button
            onClick={handleLogout}
            className="w-full py-2.5 bg-[#0A4A8F] text-white rounded text-[13px] font-semibold hover:bg-[#083B73] transition cursor-pointer"
          >
            Logout & Check Later
          </button>
        </div>
      </div>
    );
  }

  const classTag = student?.sClass
    ? `Class ${student.sClass.grade}-${student.sClass.section} • #${student.rollNum || ''}`
    : user.role;

  const busSidebarWidget = student?.bus ? (
    <button
      type="button"
      onClick={() => navigate('/student/bus-track')}
      className={`w-full text-left px-3 py-2 rounded border flex items-center justify-between gap-2 transition cursor-pointer ${
        busLiveWidget?.liveTrip?.isLive
          ? 'bg-[#26BFA3]/15 border-[#26BFA3] text-[#0e5c4d]'
          : 'bg-[#F0F7FF] border-[#CFE4FB] text-[#0A4A8F]'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <FaBus className={busLiveWidget?.liveTrip?.isLive ? 'animate-pulse shrink-0' : 'shrink-0'} size={14} />
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider truncate">
            {busLiveWidget?.liveTrip?.isLive ? `LIVE • #${busLiveWidget.bus?.busNumber}` : 'School Bus'}
          </div>
          <div className="text-[11.5px] font-semibold truncate">
            {busLiveWidget?.liveTrip?.isLive
              ? busLiveWidget.myStopInfo?.etaMinutes != null
                ? `ETA ~${busLiveWidget.myStopInfo.etaMinutes} min`
                : 'Tap to track live'
              : 'Tap for live map'}
          </div>
        </div>
      </div>
      <span className="text-[10px] font-bold underline shrink-0">Track</span>
    </button>
  ) : null;

  return (
    <PortalShell
      brandName="EDUMANAGE"
      portalLabel="Student"
      user={{
        ...user,
        name: student?.name || user.name || 'Student',
        profileImage: student?.profileImage || user.profileImage,
      }}
      userSubtitle={classTag}
      profilePath="/student/profile"
      navLinks={navLinks}
      sidebarBanner={busSidebarWidget}
      onLogout={handleLogout}
    >
      <StudentOutletContext.Provider value={{ student, setStudent }}>
        {children}
      </StudentOutletContext.Provider>
    </PortalShell>
  );
};

const StudentLayout = ({ children }) => (
  <PortalGuard role="Student">
    <StudentLayoutInner>{children}</StudentLayoutInner>
  </PortalGuard>
);

export default StudentLayout;
