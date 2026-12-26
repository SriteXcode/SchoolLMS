'use client';

import React, { useState, useEffect } from 'react';
import { useNavigate, safeStorage } from '@/lib/routerCompat';
import PortalGuard from '@/components/PortalGuard';
import {
  FaTachometerAlt,
  FaSchool,
  FaChalkboardTeacher,
  FaUserGraduate,
  FaClipboardCheck,
  FaBook,
  FaBullhorn,
  FaShieldAlt,
  FaEnvelope,
  FaMoneyBillWave,
} from 'react-icons/fa';
import PortalShell from '@/components/PortalShell';

const AdminLayoutInner = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(safeStorage.getItem('user')) || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const syncUser = (e) => {
      if (e?.detail) {
        setUser(e.detail);
        return;
      }
      try {
        setUser(JSON.parse(safeStorage.getItem('user')) || {});
      } catch {
        setUser({});
      }
    };
    window.addEventListener('userProfileUpdated', syncUser);
    return () => window.removeEventListener('userProfileUpdated', syncUser);
  }, []);

  const handleLogout = () => {
    safeStorage.clear();
    navigate('/login');
  };

  const navLinks = [
    { to: '/admin/dashboard', icon: <FaTachometerAlt />, label: 'Dashboard' },
    { to: '/admin/classes', icon: <FaSchool />, label: 'Classes' },
    { to: '/admin/teachers', icon: <FaChalkboardTeacher />, label: 'Teachers' },
    { to: '/admin/students', icon: <FaUserGraduate />, label: 'Students' },
    { to: '/admin/attendance', icon: <FaClipboardCheck />, label: 'Attendance' },
    { to: '/admin/syllabus-overview', icon: <FaBook />, label: 'Academic Progress' },
    { to: '/admin/notices', icon: <FaBullhorn />, label: 'Notices' },
    { to: '/admin/participation-forms', icon: <FaClipboardCheck />, label: 'Event & Quiz Forms' },
    { to: '/admin/salaries', icon: <FaMoneyBillWave />, label: 'Salaries' },
    { to: '/admin/cells', icon: <FaShieldAlt />, label: 'Cell Management' },
    { to: '/admin/inbox', icon: <FaEnvelope />, label: 'Reports & Feedback' },
  ];

  return (
    <PortalShell
      brandName="EDUMANAGE"
      portalLabel="Admin"
      user={user}
      userSubtitle={user.role || 'ADMIN'}
      profilePath="/admin/profile"
      navLinks={navLinks}
      onLogout={handleLogout}
    >
      {children}
    </PortalShell>
  );
};

const AdminLayout = ({ children }) => (
  <PortalGuard role="Admin">
    <AdminLayoutInner>{children}</AdminLayoutInner>
  </PortalGuard>
);

export default AdminLayout;
