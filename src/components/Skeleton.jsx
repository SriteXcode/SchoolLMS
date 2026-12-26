'use client';

import React from 'react';

export function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded bg-slate-200/80 ${className}`} />;
}

export function DashboardSkeleton({ title = 'Loading Workspace...' }) {
  return (
    <div className="space-y-4 animate-page-enter" aria-label={title}>
      <div className="bg-white border border-slate-200/90 rounded-md p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <SkeletonBlock className="w-10 h-10 rounded-md" />
          <div className="space-y-2">
            <SkeletonBlock className="w-40 h-4" />
            <SkeletonBlock className="w-64 h-3" />
          </div>
        </div>
        <SkeletonBlock className="w-28 h-8 rounded-md" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-slate-200/90 rounded-md p-5 min-h-[132px] space-y-3"
          >
            <SkeletonBlock className="w-24 h-3.5" />
            <SkeletonBlock className="w-20 h-7" />
            <SkeletonBlock className="w-36 h-3" />
          </div>
        ))}
      </div>

      <TableSkeleton rows={6} />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="bg-white border border-slate-200/90 rounded-md overflow-hidden shadow-xs">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-3">
        <SkeletonBlock className="w-44 h-4" />
        <div className="flex gap-2">
          <SkeletonBlock className="w-36 h-7" />
          <SkeletonBlock className="w-24 h-7" />
        </div>
      </div>
      <div className="divide-y divide-slate-100 p-4 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 pt-2 first:pt-0">
            <div className="flex items-center gap-3 flex-1">
              <SkeletonBlock className="w-8 h-8 rounded-full shrink-0" />
              <div className="space-y-1.5 flex-1 max-w-xs">
                <SkeletonBlock className="w-full h-3.5" />
                <SkeletonBlock className="w-2/3 h-2.5" />
              </div>
            </div>
            <SkeletonBlock className="w-20 h-5 hidden sm:block" />
            <SkeletonBlock className="w-16 h-6" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardGridSkeleton({ cards = 6 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-page-enter">
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className="bg-white border border-slate-200/90 rounded-md p-4 space-y-3 shadow-xs"
        >
          <div className="flex items-center gap-3">
            <SkeletonBlock className="w-9 h-9 rounded" />
            <div className="space-y-1.5 flex-1">
              <SkeletonBlock className="w-3/4 h-3.5" />
              <SkeletonBlock className="w-1/2 h-2.5" />
            </div>
          </div>
          <SkeletonBlock className="w-full h-3" />
          <SkeletonBlock className="w-4/5 h-3" />
        </div>
      ))}
    </div>
  );
}
