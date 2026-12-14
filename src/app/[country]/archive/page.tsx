'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowRight, Calendar, Image as ImageIcon, MapPin, Users } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { SiteHeader } from '@/components/SiteHeader';
import { ArchivePageSkeleton } from '@/components/PoboSkeleton';
import { getAutoEventBannerUrl } from '@/data/initialData';
import { CountryCode } from '@/types';
import { getCategoryLabel, getCopy, isValidCountry } from '@/lib/i18n';
import { ScrollReveal } from '@/components/ScrollAnimations';

export default function CountryArchiveRoutePage() {
  const params = useParams<{ country: string }>();
  const routeCountry: CountryCode = isValidCountry(params?.country) ? params.country : 'id';

  const {
    state,
    isSessionReady,
    isEventsLoaded,
    lang,
    searchQuery,
    isAdminLoggedIn,
    currentUserAccount,
    openAuthModal,
    handleUserLogout,
    navigateToPage,
    openEventDetail,
  } = usePoboApp();

  const copy = getCopy(lang);
  const [filter, setFilter] = useState<'completed' | 'all'>('completed');
  const canViewArchive = Boolean(currentUserAccount || isAdminLoggedIn);

  if (isSessionReady && !canViewArchive) {
    return (
      <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
        <SiteHeader
          activePage="archive"
          isAdmin={isAdminLoggedIn}
          currentUser={currentUserAccount}
          onNavigatePage={navigateToPage}
          onOpenLogin={() => openAuthModal({ mode: 'login' })}
          onOpenSignup={() => openAuthModal({ mode: 'signup' })}
          onLogoutUser={handleUserLogout}
        />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full pobo-card p-8 text-center space-y-4">
            <h1 className="pobo-display text-2xl font-bold uppercase text-[var(--pobo-ink)]">
              Arsip Khusus Member
            </h1>
            <p className="text-xs sm:text-sm text-[var(--pobo-ink-muted)]">
              Masuk atau daftar sebagai member terlebih dahulu untuk melihat riwayat event, hasil pertandingan, dan dokumentasi arsip POBO Arena.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => openAuthModal({ mode: 'login' })}
                className="min-h-[42px] px-5 bg-[#d12328] hover:bg-[#b51c20] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Masuk / Daftar
              </button>
              <button
                type="button"
                onClick={() => navigateToPage('home')}
                className="min-h-[42px] px-5 border border-[var(--pobo-border)] text-xs font-bold uppercase tracking-wider text-[var(--pobo-ink)] cursor-pointer"
              >
                Beranda
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const countryEvents = state.eventsList.filter(e => (e.country || 'id') === routeCountry);
  const archivedEvents = countryEvents.filter(e => e.status === 'completed');
  const rawList = filter === 'completed' ? archivedEvents : countryEvents;
  const displayList = normalizedQuery
    ? rawList.filter(e =>
      `${e.title} ${e.venue} ${e.date} ${e.description}`.toLowerCase().includes(normalizedQuery)
    )
    : rawList;

  return (
    <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
      <SiteHeader
        activePage="archive"
        isAdmin={isAdminLoggedIn}
        currentUser={currentUserAccount}
        onNavigatePage={navigateToPage}
        onOpenLogin={() => openAuthModal({ mode: 'login' })}
        onOpenSignup={() => openAuthModal({ mode: 'signup' })}
        onLogoutUser={handleUserLogout}
      />

      {/* Obsidian Scoreboard Stage */}
      <section className="relative overflow-hidden bg-[#0d0d0f] text-white border-b border-[#262830] py-8 sm:py-10">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 600"
          fill="none"
          className="pointer-events-none select-none absolute -right-24 -bottom-24 w-[420px] h-[420px] opacity-[0.07]"
        >
          <path d="M120 120L560 220L320 265L120 120Z" fill="#ED3237" />
          <path d="M40 520L240 245L365 280L40 520Z" fill="#ED3237" />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-8 h-1.5 bg-[#ed3237] pobo-slash-bar inline-block" />
            <span className="w-2.5 h-1.5 bg-[#4b4b52] pobo-slash-bar inline-block" />
          </div>
          <span className="pobo-mono text-[11px] uppercase tracking-[0.25em] text-[#b4b4bc] block">
            {routeCountry.toUpperCase()} · POBO ARENA ARCHIVE
          </span>
          <h1 className="pobo-display pobo-scoreboard-code font-bold uppercase text-white">
            {copy.archivePageTitle}
            <span className="text-[#ed3237]">.</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#d4d4dc] max-w-2xl">{copy.archivePageSubtitle}</p>
        </div>
      </section>

      {/* Stone Numbered Filter Sub-Nav */}
      <nav
        aria-label="Filter Arsip"
        className="w-full bg-[var(--pobo-surface)] border-b border-[var(--pobo-border)]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setFilter('completed')}
              className={`min-h-[52px] px-4 pl-0 flex items-center gap-2.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${filter === 'completed'
                  ? 'border-[#ed3237] text-[var(--pobo-ink)]'
                  : 'border-transparent text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)]'
                }`}
            >
              <span
                className={`pobo-mono text-xs font-semibold ${filter === 'completed'
                    ? 'text-[var(--pobo-accent-ink)]'
                    : 'text-[var(--pobo-ink-muted)]'
                  }`}
              >
                01
              </span>
              <span className="text-xs sm:text-sm font-bold">
                {copy.filterCompleted} ({archivedEvents.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[52px] px-4 flex items-center gap-2.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${filter === 'all'
                  ? 'border-[#ed3237] text-[var(--pobo-ink)]'
                  : 'border-transparent text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)]'
                }`}
            >
              <span
                className={`pobo-mono text-xs font-semibold ${filter === 'all'
                    ? 'text-[var(--pobo-accent-ink)]'
                    : 'text-[var(--pobo-ink-muted)]'
                  }`}
              >
                02
              </span>
              <span className="text-xs sm:text-sm font-bold">
                {copy.filterAll} ({countryEvents.length})
              </span>
            </button>
          </div>

          <span className="hidden sm:inline pobo-mono text-[11px] uppercase tracking-[0.2em] text-[var(--pobo-ink-muted)]">
            {displayList.length} RECORDS
          </span>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 w-full flex-1 space-y-6">
        {!isEventsLoaded && displayList.length === 0 ? (
          <ArchivePageSkeleton />
        ) : displayList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayList.map((evt, idx) => {
              const isNonFootball = evt.category === 'workshop' || evt.category === 'community';
              const totalQuota = isNonFootball
                ? evt.maxParticipants || evt.maxOutfield || 50
                : (evt.maxOutfield || 36) + (evt.maxGk ?? 4);
              const joinedCount = (evt.confirmed || []).length;
              const photoCount = evt.galleryUrls?.length || 1;
              const coverUrl = evt.imageUrl || getAutoEventBannerUrl(evt);

              return (
                <ScrollReveal key={evt.id} delay={(idx % 3) * 0.06} className="h-full">
                  <div
                    onClick={() => openEventDetail(evt.id, routeCountry)}
                    className="h-full pobo-card hover:border-[var(--pobo-border-strong)] flex flex-col justify-between transition-all duration-300 cursor-pointer group"
                  >
                    <div>
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0d0d0f]">
                        <img
                          src={coverUrl}
                          alt={evt.title}
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src =
                              '/images/events/hero-stadium-night.webp';
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />

                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                          <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.18em] px-2.5 py-1 bg-[#0d0d0f]/90 border border-[#30333d] text-white">
                            {getCategoryLabel(evt.category, evt.title, lang)}
                          </span>
                          <span className="pobo-mono text-[10px] font-semibold uppercase px-2.5 py-1 bg-[#0d0d0f]/90 border border-[#30333d] text-white inline-flex items-center gap-1">
                            <ImageIcon className="w-3 h-3 text-[#b4b4bc]" strokeWidth={1.75} />
                            {photoCount} {copy.photosCountLabel}
                          </span>
                        </div>

                        {evt.championTeamName && (
                          <div className="absolute bottom-3 left-3">
                            <span className="pobo-mono text-[10px] font-bold uppercase px-2.5 py-1 bg-[var(--pobo-success-soft)] text-[var(--pobo-success)] border border-[var(--pobo-success-border)]">
                              {copy.championPrefix}: {evt.championTeamName}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 space-y-2.5">
                        <h2 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)] leading-snug line-clamp-2 group-hover:text-[#ed3237] transition-colors">
                          {evt.title}
                        </h2>
                        <div className="text-xs text-[var(--pobo-ink-muted)] space-y-1">
                          <div className="flex items-center gap-2 pobo-mono text-[11px]">
                            <Calendar
                              className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)] shrink-0"
                              strokeWidth={1.75}
                            />
                            <span>{evt.date}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin
                              className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)] shrink-0"
                              strokeWidth={1.75}
                            />
                            <span className="truncate">{evt.venue}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pobo-tear-line px-5 py-3.5 bg-[var(--pobo-surface)] flex items-center justify-between text-xs">
                      <span className="pobo-mono font-semibold text-[var(--pobo-ink-muted)] flex items-center gap-1.5">
                        <Users
                          className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]"
                          strokeWidth={1.75}
                        />
                        {joinedCount} / {totalQuota} {copy.registeredLabel}
                      </span>
                      <span className="pobo-mono text-[11px] font-bold uppercase tracking-wider text-[var(--pobo-accent-ink)] inline-flex items-center gap-1">
                        <span>{copy.archiveCardCta}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-current" strokeWidth={1.75} />
                      </span>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        ) : (
          <ScrollReveal>
            <div className="pobo-card p-10 text-center text-xs text-[var(--pobo-ink-muted)]">
              {copy.noArchiveEmpty}
            </div>
          </ScrollReveal>
        )}
      </main>
    </div>
  );
}
