'use client';

import React from 'react';
import { useNavigate, safeStorage } from '@/lib/routerCompat';
import { LayoutDashboard, UserPlus, CreditCard, UserCircle } from 'lucide-react';
import PortalShell from '@/components/PortalShell';
import PortalGuard from '@/components/PortalGuard';

const AdmissionCellLayoutInner = ({ children }) => {
  const navigate = useNavigate();
  let user = {};
  try {
    const userString = safeStorage.getItem('user');
    user = userString ? JSON.parse(userString) : {};
  } catch {
    user = {};
  }
  const isAdmin = user?.role === 'Admin';

  const handleLogout = () => {
    safeStorage.removeItem('user');
    safeStorage.removeItem('token');
    navigate('/login');
  };

  const navLinks = [
    { path: '/admission/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/admission/register', icon: UserPlus, label: 'New Admission' },
    { path: '/admission/fees', icon: CreditCard, label: 'Fee Management' },
    { path: '/admission/profile', icon: UserCircle, label: 'Profile' },
  ];

  const backLink = isAdmin
    ? { to: '/admin/cells', label: 'Back to Admin Panel' }
    : { to: '/teacher/dashboard', label: 'Teacher Panel' };

  return (
    <PortalShell
      brandName="EDUMANAGE"
      portalLabel="Admission"
      user={user}
      userSubtitle="Admission Cell"
      profilePath="/admission/profile"
      navLinks={navLinks}
      backLink={backLink}
      onLogout={handleLogout}
    >
      {children}
    </PortalShell>
  );
};

const AdmissionCellLayout = ({ children }) => (
  <PortalGuard role={['Admin', 'Teacher', 'AdmissionCell']}>
    <AdmissionCellLayoutInner>{children}</AdmissionCellLayoutInner>
  </PortalGuard>
);

export default AdmissionCellLayout;
