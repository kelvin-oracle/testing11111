import React from 'react';

export const SkeletonBar = ({ w, h, className }: { w?: string, h?: string, className?: string }) => (
  <div className={`animate-pulse bg-brand-island rounded-xl ${h ?? 'h-4'} ${w ?? 'w-full'} ${className ?? ''}`} />
);

export const AssignmentCardSkeleton = () => (
  <div className="rounded-3xl border border-brand-glass-border p-5 space-y-4">
    <div className="flex justify-between">
      <SkeletonBar h="h-4" w="w-32" className="rounded-lg" />
      <SkeletonBar h="h-4" w="w-20" className="rounded-lg" />
    </div>
    <SkeletonBar h="h-5" w="w-3/4" className="rounded-lg" />
    <SkeletonBar h="h-3" w="w-1/2" className="rounded-lg" />
    <div className="flex gap-2">
      <SkeletonBar h="h-8" className="flex-1 rounded-2xl" />
      <SkeletonBar h="h-8" className="flex-1 rounded-2xl" />
    </div>
  </div>
);

export const ResourceCardSkeleton = () => (
  <div className="rounded-3xl border border-brand-glass-border p-5 space-y-3">
    <div className="flex items-center gap-3">
      <SkeletonBar w="w-10" h="h-10" className="rounded-2xl" />
      <SkeletonBar h="h-4" w="w-40" className="rounded-lg" />
    </div>
    <SkeletonBar h="h-3" w="w-24" className="rounded-lg" />
    <div className="flex gap-2">
      <SkeletonBar h="h-7" w="w-20" className="rounded-xl" />
      <SkeletonBar h="h-7" w="w-20" className="rounded-xl" />
    </div>
  </div>
);

export const GroupCardSkeleton = () => (
  <div className="rounded-3xl border border-brand-glass-border p-5 space-y-3">
    <SkeletonBar h="h-5" w="w-48" className="rounded-lg" />
    <div className="flex gap-2">
      <SkeletonBar w="w-7" h="h-7" className="rounded-full" />
      <SkeletonBar w="w-7" h="h-7" className="rounded-full" />
      <SkeletonBar w="w-7" h="h-7" className="rounded-full" />
    </div>
    <SkeletonBar h="h-8" w="w-full" className="rounded-2xl" />
  </div>
);

export const NotificationSkeleton = () => (
  <div className="flex gap-4 p-4 border-b border-brand-glass-border">
    <SkeletonBar w="w-10" h="h-10" className="rounded-2xl shrink-0" />
    <div className="flex-1 space-y-2">
      <SkeletonBar h="h-4" w="w-3/4" className="rounded-lg" />
      <SkeletonBar h="h-3" w="w-1/2" className="rounded-lg" />
    </div>
  </div>
);

export const DashboardStatSkeleton = () => (
  <div className="rounded-3xl border border-brand-glass-border p-5 space-y-4">
    <SkeletonBar w="w-8" h="h-8" className="rounded-xl" />
    <SkeletonBar h="h-6" w="w-16" className="rounded-lg" />
    <SkeletonBar h="h-3" w="w-24" className="rounded-lg" />
  </div>
);

export const TimetableSkeleton = () => (
  <div className="rounded-3xl border border-brand-glass-border p-5 space-y-4">
    <div className="flex justify-between">
      <SkeletonBar h="h-6" w="w-40" className="rounded-lg" />
      <SkeletonBar h="h-8" w="w-24" className="rounded-2xl" />
    </div>
    <div className="grid grid-cols-7 gap-2">
      {Array.from({ length: 7 }).map((_, i) => (
        <SkeletonBar key={`header-${i}`} h="h-8" className="rounded-xl" />
      ))}
    </div>
    {Array.from({ length: 5 }).map((_, rowIndex) => (
      <div key={`row-${rowIndex}`} className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }).map((_, colIndex) => (
          <SkeletonBar key={`cell-${rowIndex}-${colIndex}`} h="h-16" className="rounded-xl" />
        ))}
      </div>
    ))}
  </div>
);

export const AINotebookSkeleton = () => (
  <div className="rounded-3xl border border-brand-glass-border p-4 space-y-3">
    <SkeletonBar h="h-32" w="w-full" className="rounded-2xl" />
    <SkeletonBar h="h-4" w="w-3/4" className="rounded-lg" />
    <SkeletonBar h="h-3" w="w-1/2" className="rounded-lg" />
  </div>
);

export const MailSkeleton = () => (
  <div className="flex gap-3 p-4 border-b border-brand-glass-border">
    <SkeletonBar w="w-10" h="h-10" className="rounded-full shrink-0" />
    <div className="flex-1 space-y-2">
      <div className="flex justify-between">
        <SkeletonBar h="h-4" w="w-32" className="rounded-lg" />
        <SkeletonBar h="h-3" w="w-16" className="rounded-lg" />
      </div>
      <SkeletonBar h="h-3" w="w-full" className="rounded-lg" />
      <SkeletonBar h="h-3" w="w-2/3" className="rounded-lg" />
    </div>
  </div>
);

export const UserTableSkeleton = () => (
  <div className="flex items-center gap-4 p-4 border-b border-brand-glass-border">
    <SkeletonBar w="w-10" h="h-10" className="rounded-2xl" />
    <div className="flex-1 space-y-2">
      <SkeletonBar h="h-4" w="w-40" className="rounded-lg" />
      <SkeletonBar h="h-3" w="w-28" className="rounded-lg" />
    </div>
    <SkeletonBar h="h-6" w="w-20" className="rounded-full" />
  </div>
);
