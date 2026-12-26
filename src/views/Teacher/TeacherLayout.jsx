'use client';

import React, { useState, useEffect } from 'react';
import { useNavigate, safeStorage } from '@/lib/routerCompat';
import PortalGuard from '@/components/PortalGuard';
import {
  FaHome,
  FaShieldAlt,
  FaCalendarAlt,
  FaClipboardCheck,
  FaPaperPlane,
  FaBook,
  FaListAlt,
  FaMarker,
  FaClipboardList,
  FaUserGraduate,
  FaMoneyBillWave,
  FaCommentDots,
  FaSchool,
} from 'react-icons/fa';
import api from '@/lib/axios';
import PortalShell from '@/components/PortalShell';

const TeacherLayoutInner = ({ children }) => {
  const navigate = useNavigate();
  const [user] = useState(() => {
    try {
      const userString = safeStorage.getItem('user');
      return userString ? JSON.parse(userString) : {};
    } catch {
      return {};
    }
  });
  const [myClass, setMyClass] = useState(null);
  const [teacherProfile, setTeacherProfile] = useState(null);

  useEffect(() => {
    const fetchTeacherData = async () => {
      try {
        const [classRes, profileRes] = await Promise.all([
          api.get('/class/getall'),
          api.get('/teacher/profile'),
        ]);

        const assigned = classRes.data.find(
          (c) =>
            c.classTeacher?.email &&
            user.email &&
            c.classTeacher.email.toLowerCase() === user.email.toLowerCase()
        );
        if (assigned) setMyClass(assigned);
        setTeacherProfile(profileRes.data);
      } catch (err) {
        console.error('Sidebar: Error fetching teacher data', err);
      }
    };
    fetchTeacherData();
  }, [user.email]);

  const handleLogout = () => {
    safeStorage.clear();
    navigate('/login');
  };

  const activeCell = (() => {
    const profileCell = teacherProfile?.schoolCell;
    if (profileCell && profileCell !== 'None') return profileCell;
    if (user?.schoolCell && user.schoolCell !== 'None') return user.schoolCell;
    if (
      ['AdmissionCell', 'ExamCell', 'DisciplineCell', 'SportsCell', 'ManagementCell'].includes(
        user?.role
      )
    ) {
      return user.role;
    }
    return null;
  })();

  const cellLink = (() => {
    if (!activeCell) return null;
    if (activeCell === 'AdmissionCell') return '/admission/dashboard';
    if (activeCell === 'ExamCell') return '/cell/exam/dashboard';
    if (activeCell === 'DisciplineCell') return '/cell/discipline/dashboard';
    if (activeCell === 'SportsCell') return '/cell/sports/dashboard';
    if (activeCell === 'ManagementCell') return '/cell/management/dashboard';
    return null;
  })();

  const cellLabel = activeCell?.replace('Cell', ' Cell') || 'Cell Dashboard';

  const navLinks = [
    { to: '/teacher/dashboard', icon: <FaHome />, label: 'Dashboard' },
    ...(cellLink ? [{ to: cellLink, icon: <FaShieldAlt />, label: cellLabel }] : []),
    { to: '/teacher/schedule', icon: <FaCalendarAlt />, label: 'Schedule' },
    { to: '/teacher/attendance', icon: <FaClipboardCheck />, label: 'Mark Attendance' },
    { to: '/teacher/leave', icon: <FaPaperPlane />, label: 'Leave Requests' },
    { to: '/teacher/homework', icon: <FaBook />, label: 'Homework' },
    { to: '/teacher/syllabus', icon: <FaListAlt />, label: 'Syllabus' },
    { to: '/teacher/marks', icon: <FaMarker />, label: 'Enter Marks' },
    { to: '/teacher/exams', icon: <FaClipboardList />, label: 'Exams' },
    { to: '/teacher/mock-tests', icon: <FaClipboardCheck />, label: 'Mock Tests & Quiz' },
    { to: '/teacher/students', icon: <FaUserGraduate />, label: 'My Students' },
    { to: '/teacher/salary', icon: <FaMoneyBillWave />, label: 'Payroll' },
    { to: '/teacher/inbox', icon: <FaCommentDots />, label: 'Inbox' },
  ];

  const sidebarBanner = myClass ? (
    <div className="px-3 py-2 rounded bg-[#F0F7FF] border border-[#CFE4FB] flex items-center gap-2.5">
      <FaSchool className="text-[#1A6EC4] shrink-0" size={16} />
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Class Teacher
        </div>
        <div className="text-[12.5px] font-bold text-[#0A4A8F] truncate">
          Grade {myClass.grade} - {myClass.section}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <PortalShell
      brandName="EDUMANAGE"
      portalLabel="Teacher"
      user={user}
      userSubtitle={
        teacherProfile?.idNum || (myClass ? `Class ${myClass.grade}-${myClass.section}` : user.role)
      }
      profilePath="/teacher/profile"
      navLinks={navLinks}
      sidebarBanner={sidebarBanner}
      onLogout={handleLogout}
    >
      {children}
    </PortalShell>
  );
};

const TeacherLayout = ({ children }) => (
  <PortalGuard
    role={['Admin', 'Teacher', 'AdmissionCell', 'ExamCell', 'DisciplineCell', 'SportsCell', 'ManagementCell']}
  >
    <TeacherLayoutInner>{children}</TeacherLayoutInner>
  </PortalGuard>
);

export default TeacherLayout;
