'use client';

import PortalGuard from '@/components/PortalGuard';
import DriverDashboard from '@/views/Driver/DriverDashboard';

export default function DriverDashboardPage() {
  return (
    <PortalGuard role={['BusDriver', 'Admin', 'ManagementCell']}>
      <DriverDashboard />
    </PortalGuard>
  );
}
