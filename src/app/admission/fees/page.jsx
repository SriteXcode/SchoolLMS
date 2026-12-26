import dynamic from 'next/dynamic';
import { DashboardSkeleton } from '@/components/Skeleton';

const ManageFees = dynamic(() => import('@/views/AdmissionCell/ManageFees'), {
  loading: () => <DashboardSkeleton title="Loading Fee Management..." />,
});

export default function Page() {
  return <ManageFees />;
}
