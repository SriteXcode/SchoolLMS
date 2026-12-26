import { TableSkeleton } from '@/components/Skeleton';

export default function NoticesLoading() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6">
      <div className="max-w-5xl mx-auto">
        <TableSkeleton rows={6} />
      </div>
    </div>
  );
}
