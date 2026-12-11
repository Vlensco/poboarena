import React from 'react';

const TopBarSkeleton: React.FC = () => (
  <div className="bg-[#0d0d0f] border-b border-[#262830] h-14 sm:h-16 px-3 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
    <div className="flex items-center gap-4">
      <div className="h-7 w-20 sm:w-24 pobo-skeleton-dark" />
      <div className="hidden lg:flex items-center gap-3">
        <div className="h-4 w-16 pobo-skeleton-dark" />
        <div className="h-4 w-14 pobo-skeleton-dark" />
        <div className="h-4 w-20 pobo-skeleton-dark" />
      </div>
    </div>
    <div className="hidden md:block flex-1 max-w-sm h-10 pobo-skeleton-dark" />
    <div className="flex items-center gap-1.5 sm:gap-2">
      <div className="hidden sm:block h-9 w-24 pobo-skeleton-dark" />
      <div className="h-9 w-9 pobo-skeleton-dark" />
      <div className="h-9 w-9 pobo-skeleton-dark" />
      <div className="h-9 w-16 sm:w-20 pobo-skeleton-dark" />
    </div>
  </div>
);

/** Full-page home shimmer skeleton matching POBO Obsidian hero + 3-column event grid. */
export const HomePageSkeleton: React.FC<{ withHeader?: boolean }> = ({ withHeader = false }) => (
  <div className="min-h-screen bg-[var(--pobo-bg,#ffffff)] flex flex-col" aria-busy="true" aria-label="Memuat halaman POBO Arena">
    {withHeader && <TopBarSkeleton />}

    {/* Obsidian Hero Stage */}
    <section className="bg-[#0d0d0f] border-b border-[#262830] py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-5">
        <div className="space-y-2.5">
          <div className="h-3 w-44 max-w-full pobo-skeleton-dark" />
          <div className="h-10 sm:h-12 w-full max-w-xs sm:max-w-md pobo-skeleton-dark" />
        </div>
        <div className="h-56 sm:h-80 lg:h-[380px] w-full pobo-skeleton-dark border border-[#262830]" />
        <div className="bg-[#16171b] border border-[#262830] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="h-3 w-36 max-w-full pobo-skeleton-dark" />
            <div className="h-7 w-full max-w-xs sm:max-w-sm pobo-skeleton-dark" />
            <div className="h-3 w-52 max-w-full pobo-skeleton-dark" />
          </div>
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
            <div className="h-10 sm:w-28 pobo-skeleton-dark" />
            <div className="h-10 sm:w-32 bg-[#ed3237]/30" />
          </div>
        </div>
      </div>
    </section>

    {/* Category bar + 3-column event cards */}
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {[92, 136, 96, 128, 100].map((w, idx) => (
          <div key={idx} className="h-9 pobo-skeleton" style={{ width: w }} />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[0, 1, 2].map(i => (
          <div key={i} className="pobo-card overflow-hidden">
            <div className="aspect-[16/9] w-full pobo-skeleton" />
            <div className="p-5 space-y-3.5">
              <div className="h-3 w-28 pobo-skeleton" />
              <div className="h-6 w-4/5 pobo-skeleton" />
              <div className="space-y-2">
                <div className="h-3.5 w-3/5 pobo-skeleton" />
                <div className="h-3.5 w-2/3 pobo-skeleton" />
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between">
                  <div className="h-3 w-24 pobo-skeleton" />
                  <div className="h-3 w-12 pobo-skeleton" />
                </div>
                <div className="h-2 w-full pobo-skeleton" />
              </div>
              <div className="pt-3 border-t border-[var(--pobo-border,#e2e2de)] flex items-center justify-between gap-3">
                <div className="h-6 w-24 pobo-skeleton" />
                <div className="h-10 w-28 pobo-skeleton" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

/** Event detail shimmer skeleton matching POBO Obsidian scoreboard + 12-col content layout. */
export const EventDetailSkeleton: React.FC = () => (
  <div className="pb-16" aria-busy="true" aria-label="Memuat detail event">
    <section className="bg-[#0d0d0f] border-b border-[#262830]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-9 w-36 pobo-skeleton-dark" />
          <div className="h-9 w-28 pobo-skeleton-dark" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-3">
            <div className="h-4 w-44 pobo-skeleton-dark" />
            <div className="h-11 sm:h-14 w-full max-w-xl pobo-skeleton-dark" />
          </div>
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-end justify-between">
              <div className="space-y-2">
                <div className="h-3 w-36 pobo-skeleton-dark" />
                <div className="h-3.5 w-44 pobo-skeleton-dark" />
              </div>
              <div className="h-10 w-20 pobo-skeleton-dark" />
            </div>
            <div className="grid grid-cols-10 gap-1">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="h-2.5 pobo-slash-bar pobo-skeleton-dark" />
              ))}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-t border-[#262830]">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="space-y-1.5">
              <div className="h-2.5 w-20 pobo-skeleton-dark" />
              <div className="h-4 w-32 pobo-skeleton-dark" />
            </div>
          ))}
        </div>
      </div>
    </section>

    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-8 space-y-6">
        <div className="pobo-card overflow-hidden">
          <div className="h-56 sm:h-72 lg:h-[340px] w-full pobo-skeleton" />
          <div className="p-6 space-y-3">
            <div className="h-4 w-48 pobo-skeleton" />
            <div className="h-3.5 w-full pobo-skeleton" />
            <div className="h-3.5 w-4/5 pobo-skeleton" />
          </div>
        </div>
      </div>
      <div className="lg:col-span-4">
        <div className="pobo-card p-6 space-y-4">
          <div className="h-4 w-32 pobo-skeleton" />
          <div className="h-8 w-40 pobo-skeleton" />
          <div className="h-12 w-full pobo-skeleton" />
          <div className="h-12 w-full pobo-skeleton" />
        </div>
      </div>
    </div>
  </div>
);

/** Member dashboard shimmer skeleton matching MemberHome player card & tabs. */
export const MemberDashboardSkeleton: React.FC = () => (
  <div className="max-w-3xl w-full mx-auto px-4 py-6 pb-24 space-y-5" aria-busy="true" aria-label="Memuat dashboard member">
    <div className="hidden sm:grid grid-cols-4 gap-2 bg-zinc-100 p-1.5 rounded-xl">
      {[0, 1, 2, 3].map(i => (
        <div key={i} className="h-9 rounded-lg pobo-skeleton" />
      ))}
    </div>

    <div className="rounded-2xl overflow-hidden bg-[#0d0d0f] p-5 sm:p-6 space-y-6 border border-[#262830]">
      <div className="flex items-center justify-between">
        <div className="h-5 w-16 pobo-skeleton-dark" />
        <div className="h-5 w-24 rounded-full pobo-skeleton-dark" />
      </div>
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl pobo-skeleton-dark shrink-0" />
        <div className="space-y-2 flex-1 min-w-0">
          <div className="h-6 w-full max-w-[176px] pobo-skeleton-dark" />
          <div className="h-4 w-full max-w-[224px] pobo-skeleton-dark" />
          <div className="h-3 w-full max-w-[160px] pobo-skeleton-dark" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-3 pt-1">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <div className="h-7 w-10 pobo-skeleton-dark" />
            <div className="h-3 w-12 pobo-skeleton-dark" />
          </div>
        ))}
      </div>
    </div>

    <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="h-5 w-32 rounded pobo-skeleton" />
        <div className="h-4 w-16 rounded pobo-skeleton" />
      </div>
      <div className="grid sm:grid-cols-2 gap-3 pt-1">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="h-11 rounded-lg pobo-skeleton" />
        ))}
      </div>
    </div>

    <div className="bg-white border border-zinc-200 rounded-2xl p-4 flex items-center gap-4">
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl pobo-skeleton shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <div className="h-4 w-24 rounded pobo-skeleton" />
        <div className="h-5 w-full max-w-[208px] rounded pobo-skeleton" />
        <div className="h-3.5 w-full max-w-[144px] rounded pobo-skeleton" />
      </div>
    </div>
  </div>
);

/** Archive grid shimmer skeleton. */
export const ArchivePageSkeleton: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6" aria-busy="true" aria-label="Memuat arsip event">
    {[0, 1, 2, 3].map(i => (
      <div key={i} className="pobo-card overflow-hidden">
        <div className="h-52 w-full pobo-skeleton" />
        <div className="p-5 space-y-3">
          <div className="h-3.5 w-32 pobo-skeleton" />
          <div className="h-6 w-3/4 pobo-skeleton" />
          <div className="h-3.5 w-full pobo-skeleton" />
          <div className="h-3.5 w-2/3 pobo-skeleton" />
          <div className="pt-3 border-t border-[var(--pobo-border,#e2e2de)] flex justify-between">
            <div className="h-4 w-28 pobo-skeleton" />
            <div className="h-4 w-24 pobo-skeleton" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

/** Full Admin Organizer Console shimmer skeleton matching dark sidebar + KPI grid + event cards. */
export const AdminShellSkeleton: React.FC = () => (
  <div className="min-h-screen bg-zinc-50 text-zinc-900 lg:flex" aria-busy="true" aria-label="Memuat panel admin">
    <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-zinc-950 p-4 space-y-6">
      <div className="space-y-2 px-2">
        <div className="h-7 w-24 pobo-skeleton-dark" />
        <div className="h-3 w-32 pobo-skeleton-dark" />
      </div>
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="h-10 rounded-lg pobo-skeleton-dark" />
        ))}
      </div>
    </aside>

    <div className="flex-1 min-w-0 flex flex-col">
      <div className="lg:hidden h-14 bg-zinc-950 px-4 flex items-center justify-between">
        <div className="h-6 w-32 pobo-skeleton-dark" />
        <div className="h-6 w-16 pobo-skeleton-dark" />
      </div>

      <div className="max-w-6xl w-full p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-40 max-w-full rounded-lg pobo-skeleton" />
          <div className="h-4 w-64 max-w-full rounded pobo-skeleton" />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className={`bg-white border border-zinc-200 rounded-xl p-4 space-y-2 ${i === 4 ? 'col-span-2 lg:col-span-1' : ''}`}>
              <div className="h-3 w-20 rounded pobo-skeleton" />
              <div className="h-7 w-24 rounded pobo-skeleton" />
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {[0, 1, 2].map(i => (
            <div key={i} className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="h-32 w-full pobo-skeleton" />
              <div className="p-4 space-y-3">
                <div className="h-5 w-4/5 rounded pobo-skeleton" />
                <div className="h-3.5 w-3/5 rounded pobo-skeleton" />
                <div className="h-2 w-full rounded-full pobo-skeleton" />
                <div className="flex justify-between pt-2">
                  <div className="h-3.5 w-20 rounded pobo-skeleton" />
                  <div className="h-3.5 w-24 rounded pobo-skeleton" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

/** Reusable shimmer table skeleton for Admin tables (Members, Recap, Dashboard). */
export const AdminTableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 5,
}) => (
  <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden" aria-busy="true" aria-label="Memuat tabel data">
    <div className="bg-zinc-50 border-b border-zinc-200 px-4 py-3 grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: cols }).map((_, i) => (
        <div key={i} className="h-3 w-2/3 rounded pobo-skeleton" />
      ))}
    </div>
    <div className="divide-y divide-zinc-100">
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="px-4 py-3.5 grid gap-3 items-center"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((__, c) => (
            <div
              key={c}
              className="h-4 rounded pobo-skeleton"
              style={{ width: c === 0 ? '85%' : c === cols - 1 ? '55%' : '70%' }}
            />
          ))}
        </div>
      ))}
    </div>
  </div>
);
