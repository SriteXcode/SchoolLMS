import { CardGridSkeleton } from '@/components/Skeleton';

export default function GalleryLoading() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F2F5F8] p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <CardGridSkeleton cards={8} />
      </div>
    </div>
  );
}
