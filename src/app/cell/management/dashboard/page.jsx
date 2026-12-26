import dynamic from 'next/dynamic';
import { DashboardSkeleton } from '@/components/Skeleton';

const ManagementCellDashboard = dynamic(
  () => import('@/views/Cell/ManagementCellDashboard'),
  { loading: () => <DashboardSkeleton title="Loading Management Cell..." /> }
);

export default function Page() {
  return <ManagementCellDashboard />;
}
