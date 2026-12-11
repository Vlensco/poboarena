'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Image as ImageIcon,
  MapPin,
  Search,
  Users,
} from 'lucide-react';
import { CountryCode, EventCategory, LocaleLang, MatchdayEvent, Player, UserAccount } from '../types';
import { getAutoEventBannerUrl } from '../data/initialData';
import { COUNTRY_CONFIGS, formatEventPrice, getCategoryLabel, getCopy } from '../lib/i18n';
import { isSeminarEvent, isTeamTournament } from '../lib/capacity';
import { usePoboApp } from '../context/PoboContext';
import { OwlEventCarousel } from './OwlEventCarousel';
import { ScrollReveal } from './ScrollAnimations';

interface RegistrationTabProps {
  country?: CountryCode;
  lang?: LocaleLang;
  event: MatchdayEvent;
  eventsList?: MatchdayEvent[];
  onSelectEvent?: (event: MatchdayEvent) => void;
  onJoinEvent: (event: MatchdayEvent) => void;
  onOpenEventPopup?: (event: MatchdayEvent) => void;
  onOpenEventDetail: (eventId: string, eventCountry?: CountryCode) => void;
  onOpenArchive?: () => void;
  confirmed: Player[];
  waiting: Player[];
  currentUser?: UserAccount | null;
  isAnyModalOpen?: boolean;
  onOpenLogin?: () => void;
  onOpenUserDashboard?: () => void;
}

export const RegistrationTab: React.FC<RegistrationTabProps> = ({
  country = 'id',
  lang = 'id',
  event,
  eventsList = [event],
  onJoinEvent,
  onOpenEventPopup,
  onOpenEventDetail,
  onOpenArchive,
  currentUser,
  isAnyModalOpen = false,
}) => {
  const { searchQuery, setSearchQuery } = usePoboApp();
  const [selectedCategory, setSelectedCategory] = useState<'all' | EventCategory>('all');

  const copy = getCopy(lang);
  const countryCfg = COUNTRY_CONFIGS[country] || COUNTRY_CONFIGS.id;
  const allOpenEvents = eventsList.filter(e => e.status !== 'completed');
  const archiveEvents = eventsList.filter(e => e.status === 'completed');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesFilter = (evt: MatchdayEvent) => {
    const cat = evt.category || 'football';
    if (selectedCategory !== 'all' && cat !== selectedCategory) return false;
    if (!normalizedQuery) return true;
    return `${evt.title} ${evt.venue} ${evt.date} ${evt.description}`
      .toLowerCase()
      .includes(normalizedQuery);
  };

  const filteredOpenEvents = allOpenEvents.filter(matchesFilter);
  const triggerPopup = onOpenEventPopup || onJoinEvent;

  const isCurrentUserJoined = (evt: MatchdayEvent) => {
    if (!currentUser) return false;
    if ((currentUser.joinedEventIds || []).includes(evt.id)) return true;
    const evtConfirmed = evt.confirmed || [];
    const evtWaiting = evt.waiting || [];
    return (
      evtConfirmed.some(
        p =>
          (currentUser.email && p.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
          p.wa === currentUser.wa
      ) ||
      evtWaiting.some(
        p =>
          (currentUser.email && p.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
          p.wa === currentUser.wa
      )
    );
  };

  const categoryPills: { num: string; key: 'all' | EventCategory; label: string }[] = [
    { num: '01', key: 'all', label: copy.catAll },
    { num: '02', key: 'football', label: copy.catFootball },
    { num: '03', key: 'tournament', label: copy.catTournament },
    { num: '04', key: 'workshop', label: copy.catWorkshop },
    { num: '05', key: 'coaching', label: copy.catCoaching },
    { num: '06', key: 'community', label: copy.catCommunity },
  ];

  return (
    <div className="space-y-8 pb-10">
      {/* OBSIDIAN SCOREBOARD STAGE + OWL AUTO-CAROUSEL */}
      {allOpenEvents.length > 0 && (
        <OwlEventCarousel
          events={allOpenEvents}
          lang={lang}
          country={country}
          currentUser={currentUser || null}
          paused={isAnyModalOpen}
          onSelectEventPopup={triggerPopup}
          onOpenEventDetail={onOpenEventDetail}
        />
      )}

      {/* OFFICIAL POBO STONE SUB-NAV BAR WITH NUMBERED STAGE TABS */}
      <nav
        aria-label="Kategori Event"
        className="w-full bg-[var(--pobo-surface)] border-b border-[var(--pobo-border)] -mt-8"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center">
            {categoryPills.map(pill => {
              const isActive = selectedCategory === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setSelectedCategory(pill.key)}
                  className={`min-h-[54px] px-4 first:pl-0 flex items-center gap-2.5 border-b-2 whitespace-nowrap text-left transition-colors cursor-pointer shrink-0 ${isActive
                      ? 'border-[#ed3237] text-[var(--pobo-ink)]'
                      : 'border-transparent text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)]'
                    }`}
                >
                  <span
                    className={`pobo-mono text-xs font-semibold ${isActive ? 'text-[var(--pobo-accent-ink)]' : 'text-[var(--pobo-ink-muted)]'
                      }`}
                  >
                    {pill.num}
                  </span>
                  <span className="text-xs sm:text-sm font-bold tracking-tight">{pill.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-3 shrink-0 py-2">
            {(selectedCategory !== 'all' || normalizedQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="pobo-mono text-[11px] uppercase tracking-[0.15em] font-semibold text-[var(--pobo-accent-ink)] underline underline-offset-4 cursor-pointer"
              >
                {copy.resetFilter}
              </button>
            )}
            <span className="pobo-mono text-[11px] uppercase tracking-[0.18em] text-[var(--pobo-ink-muted)]">
              {countryCfg.shortLabel} · {allOpenEvents.length} {copy.activeSessions}
            </span>
            {onOpenArchive && (
              <button
                type="button"
                onClick={onOpenArchive}
                className="pobo-mono text-[11px] font-semibold uppercase tracking-[0.15em] px-3 py-1.5 border border-[var(--pobo-border)] bg-[var(--pobo-surface-elevated)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] transition-colors cursor-pointer"
              >
                {copy.navArchive} ({archiveEvents.length})
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* ACTIVE EVENTS SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-6">
        <ScrollReveal>
          <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div className="space-y-1">
              <h2 className="pobo-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-[var(--pobo-ink)]">
                {copy.upcomingTitle}
              </h2>
              <p className="text-xs text-[var(--pobo-ink-muted)]">{copy.upcomingSubtitle}</p>
            </div>
            <div className="flex items-center gap-3">
              {normalizedQuery && (
                <span className="text-xs text-[var(--pobo-ink-muted)] inline-flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                  &ldquo;{searchQuery}&rdquo;
                </span>
              )}
              <span className="pobo-mono text-xs font-semibold uppercase tracking-[0.2em] text-[var(--pobo-accent-ink)]">
                {filteredOpenEvents.length} EVENT
              </span>
            </div>
          </div>
        </ScrollReveal>

        {/* POBO ARCHITECTURAL CARDS GRID (Quota strictly below image) */}
        {filteredOpenEvents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredOpenEvents.map((evt, idx) => {
              const isSeminar = isSeminarEvent(evt);
              const isTournament = isTeamTournament(evt);
              const maxTeams = evt.maxTeams || 4;
              const maxOutfield = evt.maxOutfield || (isSeminar ? 50 : 36);
              const maxGk = isSeminar ? 0 : (evt.maxGk ?? 4);
              const evtTotalQuota = isSeminar ? evt.maxParticipants || maxOutfield : maxOutfield + maxGk;
              const evtConfirmed = evt.confirmed || [];
              const evtJoined = evtConfirmed.length;
              const teamsCount = (evt.registeredTeams || []).length;
              const evtOutfield = evtConfirmed.filter(p => p.position !== 'GK').length;
              const evtGk = evtConfirmed.filter(p => p.position === 'GK').length;
              const evtPct = isTournament
                ? Math.min(100, Math.round((teamsCount / Math.max(1, maxTeams)) * 100))
                : Math.min(100, Math.round((evtJoined / Math.max(1, evtTotalQuota)) * 100));
              const isEventFull = isTournament ? teamsCount >= maxTeams : evtJoined >= evtTotalQuota;
              const isMemberJoined = isCurrentUserJoined(evt);
              const cardPhoto = evt.imageUrl || getAutoEventBannerUrl(evt);
              const evtCountry = evt.country || country;

              return (
                <ScrollReveal key={evt.id} delay={(idx % 3) * 0.06} className="h-full">
                  <div
                    onClick={() => triggerPopup(evt)}
                    className="h-full pobo-card hover:border-[var(--pobo-border-strong)] transition-all duration-300 flex flex-col justify-between cursor-pointer group"
                  >
                    <div>
                      {/* Pure Event Poster — ZERO quota counter on image */}
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0d0d0f]">
                        <img
                          src={cardPhoto}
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
                          {isMemberJoined ? (
                            <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.15em] px-2.5 py-1 bg-[var(--pobo-success-soft)] text-[var(--pobo-success)] border border-[var(--pobo-success-border)]">
                              {copy.alreadyJoinedBadge}
                            </span>
                          ) : isEventFull ? (
                            <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.15em] px-2.5 py-1 bg-[#0d0d0f]/90 text-white border border-[#30333d]">
                              {isTournament ? copy.joinByInviteCta : copy.ctaWaitlistShort}
                            </span>
                          ) : evtPct >= 80 ? (
                            <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.15em] px-2.5 py-1 bg-[#d12328] text-white">
                              {copy.almostFull}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Card Body & Quota STRICTLY below image */}
                      <div className="p-5 space-y-3.5">
                        <span className="pobo-mono text-[10px] uppercase tracking-[0.16em] text-[var(--pobo-ink-muted)] block">
                          {isTournament
                            ? copy.formatTeamTournament
                            : isSeminar
                              ? copy.formatSeminar
                              : copy.formatFunMatch}
                        </span>
                        <h3 className="pobo-display text-lg sm:text-xl font-bold uppercase text-[var(--pobo-ink)] leading-tight line-clamp-2 group-hover:text-[#ed3237] transition-colors">
                          {evt.title}
                        </h3>

                        <div className="text-xs text-[var(--pobo-ink-muted)] space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Calendar
                              className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)] shrink-0"
                              strokeWidth={1.75}
                            />
                            <span className="truncate pobo-mono text-[11px]">
                              {evt.date} · {evt.time}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin
                              className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)] shrink-0"
                              strokeWidth={1.75}
                            />
                            <span className="truncate">{evt.venue}</span>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[var(--pobo-border)] space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[var(--pobo-ink)] inline-flex items-center gap-1.5 pobo-mono text-[11px] uppercase tracking-wider">
                              <Users
                                className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]"
                                strokeWidth={1.75}
                              />
                              {isTournament
                                ? `${teamsCount} / ${maxTeams} ${copy.teamsRegisteredLabel}`
                                : `${evtJoined} / ${evtTotalQuota} ${copy.registeredLabel}`}
                            </span>
                            {isTournament ? (
                              <span className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)]">
                                {evtJoined}/{evtTotalQuota} {copy.playersCountLabel}
                              </span>
                            ) : !isSeminar ? (
                              <span className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)]">
                                OF {evtOutfield}/{maxOutfield} · GK {evtGk}/{maxGk}
                              </span>
                            ) : (
                              <span className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)]">
                                QR Check-in
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full bg-[var(--pobo-border)] overflow-hidden">
                            <div
                              className="h-full bg-[#ed3237] pobo-slash-bar transition-all duration-300"
                              style={{ width: `${evtPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Dashed Tear-Line Ticket Footer */}
                    <div className="pobo-tear-line px-4 sm:px-5 py-3.5 bg-[var(--pobo-surface)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-2">
                      <div className="flex items-baseline justify-between sm:block gap-2">
                        <span className="pobo-mono text-[10px] uppercase tracking-[0.18em] text-[var(--pobo-ink-muted)] block shrink-0">
                          {isTournament ? 'Biaya Tim' : copy.startsFrom}
                        </span>
                        <div className="whitespace-nowrap">
                          <span className="text-sm sm:text-base font-bold pobo-mono text-[var(--pobo-accent-ink)]">
                            {formatEventPrice(evt.price, evtCountry)}
                          </span>
                          <span className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)] ml-1">
                            {isTournament ? copy.perTeam : isSeminar ? copy.perParticipant : copy.perPlayer}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            onOpenEventDetail(evt.id, evtCountry);
                          }}
                          className="bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] border border-[var(--pobo-border)] px-3 py-2.5 sm:py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-center"
                        >
                          {copy.ctaEventDetailShort}
                        </button>

                        {currentUser && isMemberJoined ? (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onOpenEventDetail(evt.id, evtCountry);
                            }}
                            className="bg-[#0d0d0f] hover:bg-[#23252d] text-white px-3.5 py-2.5 sm:py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap text-center"
                          >
                            {isSeminar ? copy.ctaMyTicket : copy.ctaViewSquad}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              triggerPopup(evt);
                            }}
                            className="bg-[#d12328] hover:bg-[#b51c20] text-white px-3.5 py-2.5 sm:py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap text-center"
                          >
                            {isTournament
                              ? isEventFull
                                ? copy.joinByInviteCta
                                : copy.registerTeamCta
                              : isEventFull
                                ? copy.ctaWaitlistShort
                                : copy.buyTicket}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        ) : (
          <ScrollReveal>
            <div className="pobo-card p-10 text-center space-y-3">
              <p className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)]">
                {normalizedQuery || selectedCategory !== 'all'
                  ? copy.searchEmptyTitle
                  : copy.noActiveEventsTitle}
              </p>
              <p className="text-xs text-[var(--pobo-ink-muted)]">{copy.noActiveEventsDesc}</p>
              {(normalizedQuery || selectedCategory !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                  }}
                  className="bg-[#d12328] hover:bg-[#b51c20] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  {copy.resetFilter}
                </button>
              )}
            </div>
          </ScrollReveal>
        )}
      </section>

      {/* PAST SESSIONS & MATCHDAY GALLERY ARCHIVE */}
      {archiveEvents.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-6 pt-4">
          <ScrollReveal>
            <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <h2 className="pobo-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-[var(--pobo-ink)]">
                  {copy.archiveSectionTitle}
                </h2>
                <p className="text-xs text-[var(--pobo-ink-muted)]">{copy.archiveSectionSubtitle}</p>
              </div>

              {onOpenArchive && (
                <button
                  type="button"
                  onClick={onOpenArchive}
                  className="pobo-mono text-xs font-semibold uppercase tracking-[0.15em] text-[var(--pobo-accent-ink)] hover:underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <span>{copy.viewAllArchive}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-current" strokeWidth={1.75} />
                </button>
              )}
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {archiveEvents.slice(0, 2).map((arch, idx) => {
              const totalQuota = (arch.maxOutfield || 36) + (arch.maxGk ?? 4);
              const joinedCount = (arch.confirmed || []).length;
              const photoCount = arch.galleryUrls?.length || 1;
              const coverUrl = arch.imageUrl || getAutoEventBannerUrl(arch);

              return (
                <ScrollReveal key={arch.id} delay={idx * 0.08}>
                  <div
                    onClick={() => onOpenEventDetail(arch.id, arch.country || country)}
                    className="pobo-card hover:border-[var(--pobo-border-strong)] grid grid-cols-1 sm:grid-cols-5 transition-all duration-300 cursor-pointer group"
                  >
                    <div className="relative sm:col-span-2 h-44 sm:h-auto bg-[#0d0d0f] overflow-hidden">
                      <img
                        src={coverUrl}
                        alt={arch.title}
                        onError={e => {
                          (e.currentTarget as HTMLImageElement).src =
                            '/images/events/hero-stadium-night.webp';
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute bottom-2.5 left-2.5 pobo-mono text-[10px] font-semibold uppercase px-2.5 py-1 bg-[#0d0d0f]/90 border border-[#30333d] text-white inline-flex items-center gap-1">
                        <ImageIcon className="w-3 h-3 text-[#b4b4bc]" strokeWidth={1.75} />
                        {photoCount} {copy.photosCountLabel}
                      </span>
                    </div>

                    <div className="sm:col-span-3 flex flex-col justify-between">
                      <div className="p-4 sm:p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2 pobo-mono text-[10px] uppercase tracking-[0.15em] text-[var(--pobo-ink-muted)]">
                          <span>{copy.completedArchive}</span>
                          {arch.championTeamName && (
                            <span className="px-2 py-0.5 bg-[var(--pobo-success-soft)] text-[var(--pobo-success)] border border-[var(--pobo-success-border)]">
                              {copy.championPrefix}: {arch.championTeamName}
                            </span>
                          )}
                        </div>
                        <h3 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)] leading-snug group-hover:text-[#ed3237] transition-colors">
                          {arch.title}
                        </h3>
                        <p className="text-xs text-[var(--pobo-ink-muted)] pobo-mono text-[11px]">
                          {arch.date} · {arch.venue}
                        </p>
                        <p className="text-xs text-[var(--pobo-ink-muted)] line-clamp-2">
                          {arch.description}
                        </p>
                      </div>

                      <div className="pobo-tear-line px-4 sm:px-5 py-3 bg-[var(--pobo-surface)] flex items-center justify-between text-xs">
                        <span className="pobo-mono font-semibold text-[var(--pobo-ink-muted)]">
                          {joinedCount} / {totalQuota} {copy.registeredLabel}
                        </span>
                        <span className="pobo-mono text-[11px] font-bold uppercase tracking-wider text-[var(--pobo-accent-ink)] inline-flex items-center gap-1">
                          <span>{copy.viewRecapGallery}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-current" strokeWidth={1.75} />
                        </span>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
