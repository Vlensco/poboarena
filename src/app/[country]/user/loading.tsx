import React from 'react';
import { MemberDashboardSkeleton } from '@/components/PoboSkeleton';

export default function MemberLoading() {
  return (
    <div className="min-h-screen bg-[var(--pobo-bg,#ffffff)] flex flex-col">
      <div className="bg-[#0d0d0f] border-b border-[#262830] h-16" />
      <MemberDashboardSkeleton />
    </div>
  );
}
