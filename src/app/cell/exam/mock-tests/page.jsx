import dynamic from 'next/dynamic';
import { DashboardSkeleton } from '@/components/Skeleton';

const ExamCellDashboard = dynamic(() => import('@/views/Cell/ExamCellDashboard'), {
  loading: () => <DashboardSkeleton title="Loading Mock Tests..." />,
});

export default function Page() {
  return <ExamCellDashboard />;
}
