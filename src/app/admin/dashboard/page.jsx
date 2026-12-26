import dynamic from 'next/dynamic';
import { DashboardSkeleton } from '@/components/Skeleton';

const AdminHome = dynamic(() => import('@/views/Admin/AdminHome'), {
  loading: () => <DashboardSkeleton title="Loading Admin Dashboard..." />,
});

export default function Page() {
  return <AdminHome />;
}
