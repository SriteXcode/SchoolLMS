'use client';

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, safeStorage } from '@/lib/routerCompat';
import PortalGuard from '@/components/PortalGuard';
import {
  LayoutDashboard,
  FileText,
  Shield,
  Trophy,
  Users,
  Clock,
  Mail,
} from 'lucide-react';
import api from '@/lib/axios';
import PortalShell from '@/components/PortalShell';

const CellLayoutInner = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [profile, setProfile] = useState(null);
  const [user] = useState(() => {
    try {
      return JSON.parse(safeStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const fetchProfile = async () => {
      if (user?.role === 'Admin') return;

      try {
        const res = await api.get('teacher/profile');
        setProfile(res.data);
      } catch (err) {
        if (err.response?.status !== 404) {
          console.error('Cell Sidebar: Error fetching profile', err);
        }
      }
    };
    fetchProfile();
  }, [user?.role]);

  const handleLogout = () => {
    safeStorage.removeItem('user');
    safeStorage.removeItem('token');
    navigate('/login');
  };

  const isAdmin = user?.role === 'Admin';

  const getCellConfig = () => {
    let cell = profile?.schoolCell || user?.role;

    if (user?.role === 'Admin') {
      if (location.pathname.includes('/cell/management')) cell = 'ManagementCell';
      else if (location.pathname.includes('/cell/exam')) cell = 'ExamCell';
      else if (location.pathname.includes('/cell/discipline')) cell = 'DisciplineCell';
      else if (location.pathname.includes('/cell/sports')) cell = 'SportsCell';
      else if (location.pathname.includes('/admission')) cell = 'AdmissionCell';
    }

    if (!cell || cell === 'Teacher' || cell === 'None') return { title: 'Portal', menu: [] };

    switch (cell) {
      case 'ExamCell':
        return {
          title: 'Exam Cell',
          menu: [
            { path: '/cell/exam/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { path: '/cell/exam/exams', icon: FileText, label: 'Manage Exams' },
            { path: '/cell/exam/marks', icon: FileText, label: 'Mark Entry' },
            { path: '/cell/exam/mock-tests', icon: FileText, label: 'Mock Tests & Quiz' },
          ],
        };
      case 'DisciplineCell':
        return {
          title: 'Discipline Cell',
          menu: [
            { path: '/cell/discipline/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { path: '/cell/discipline/incidents', icon: Shield, label: 'Incidents' },
            { path: '/cell/discipline/students', icon: Users, label: 'Student Lookup' },
          ],
        };
      case 'SportsCell':
        return {
          title: 'Sports Cell',
          menu: [
            { path: '/cell/sports/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { path: '/cell/sports/records', icon: Trophy, label: 'Sports Records' },
            { path: '/cell/sports/events', icon: Trophy, label: 'Sports Events' },
          ],
        };
      case 'ManagementCell':
        return {
          title: 'Management Cell',
          menu: [
            { path: '/cell/management/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            {
              label: 'Academics',
              icon: Clock,
              isHeader: true,
              subLinks: [
                { path: '/cell/management/dashboard?tab=phases', label: 'Schedule Phases' },
                { path: '/cell/management/dashboard?tab=timetable', label: 'Timetable Editor' },
              ],
            },
            {
              label: 'Staff Hub',
              icon: Users,
              isHeader: true,
              subLinks: [
                { path: '/cell/management/dashboard?tab=staff', label: 'Personal' },
                { path: '/cell/management/dashboard?tab=salary', label: 'Payroll & HR' },
                { path: '/cell/management/dashboard?tab=transport', label: 'Fleet Manager' },
                { path: '/cell/management/dashboard?tab=media', label: 'CMS & Media' },
                { path: '/cell/management/dashboard?tab=participation', label: 'Participation Forms' },
                { path: '/cell/management/dashboard?tab=config', label: 'Configurations' },
              ],
            },
            {
              label: 'Reports & Feedback',
              icon: Mail,
              isHeader: true,
              subLinks: [{ path: '/cell/management/dashboard?tab=inbox', label: 'Inbox' }],
            },
          ],
        };
      default:
        return { title: 'Portal', menu: [] };
    }
  };

  const config = getCellConfig();

  const backLink = isAdmin
    ? { to: '/admin/cells', label: 'Back to Admin' }
    : { to: '/teacher/dashboard', label: 'Teacher Panel' };

  return (
    <PortalShell
      brandName="EDUMANAGE"
      portalLabel={config.title.split(' ')[0]}
      user={user}
      userSubtitle={config.title}
      profilePath="/cell/profile"
      navLinks={config.menu}
      backLink={backLink}
      onLogout={handleLogout}
    >
      {children}
    </PortalShell>
  );
};

const CellLayout = ({ children }) => (
  <PortalGuard
    role={['Admin', 'Teacher', 'AdmissionCell', 'ExamCell', 'DisciplineCell', 'SportsCell', 'ManagementCell']}
  >
    <CellLayoutInner>{children}</CellLayoutInner>
  </PortalGuard>
);

export default CellLayout;
