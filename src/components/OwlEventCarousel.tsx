'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Users,
} from 'lucide-react';
import { CountryCode, LocaleLang, MatchdayEvent, UserAccount } from '../types';
import { getAutoEventBannerUrl } from '../data/initialData';
import { formatEventPrice, getCategoryLabel, getCopy } from '../lib/i18n';
import { buildGoogleMapsUrl } from '../lib/maps';
import { isEventCompletelyFull, isSeminarEvent, isTeamTournament, getTotalCapacity } from '../lib/capacity';

interface OwlEventCarouselProps {
  events: MatchdayEvent[];
  lang: LocaleLang;
  country: CountryCode;
  currentUser: UserAccount | null;
  paused?: boolean;
  onSelectEventPopup: (event: MatchdayEvent) => void;
  onOpenEventDetail: (eventId: string, eventCountry?: CountryCode) => void;
}

export const OwlEventCarousel: React.FC<OwlEventCarouselProps> = ({
  events,
  lang,
  country,
  currentUser,
  paused = false,
  onSelectEventPopup,
  onOpenEventDetail,
}) => {
  const copy = getCopy(lang);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = events.length > 0 ? activeIndex % events.length : 0;

  useEffect(() => {
    setActiveIndex(0);
  }, [country, events.length]);

  useEffect(() => {
    if (events.length <= 1 || isHovered || paused) return;
    const timer = setInterval(() => {
      setActiveIndex(prev => (prev + 1) % events.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [events.length, isHovered, paused]);

  if (events.length === 0) return null;

  const isMemberJoined = (evt: MatchdayEvent) => {
    if (!currentUser) return false;
    if ((currentUser.joinedEventIds || []).includes(evt.id)) return true;
    return (
      (evt.confirmed || []).some(
        p =>
          (currentUser.email && p.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
          p.wa === currentUser.wa
      ) ||
      (evt.waiting || []).some(
        p =>
          (currentUser.email && p.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
          p.wa === currentUser.wa
      )
    );
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex(prev => (prev - 1 + events.length) % events.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex(prev => (prev + 1) % events.length);
  };

  return (
    <section
      className="relative overflow-hidden bg-[#0d0d0f] text-white border-b border-[#262830] pt-8 sm:pt-10 pb-8"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Subtle POBO Wing Geometric Watermark matching tracking.pobosportswear.com */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        fill="none"
        className="pointer-events-none select-none absolute -right-24 -bottom-24 w-[420px] h-[420px] sm:w-[520px] sm:h-[520px] opacity-[0.07]"
      >
        <path d="M120 120L560 220L320 265L120 120Z" fill="#ED3237" />
        <path d="M40 520L240 245L365 280L40 520Z" fill="#ED3237" />
      </svg>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-6">
        {/* Top Stage Header with Skewed Slash Bars & Oswald Headline */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="w-8 h-1.5 bg-[var(--pobo-accent)] pobo-slash-bar inline-block" />
              <span className="w-2.5 h-1.5 bg-[#4b4b52] pobo-slash-bar inline-block" />
            </div>
            <div className="pobo-mono text-[11px] uppercase tracking-[0.25em] text-[#b4b4bc]">
              POBO ARENA · {copy.carouselBadge}
            </div>
            <h1 className="pobo-display pobo-scoreboard-code font-bold uppercase text-white">
              {copy.carouselTitle}
              <span className="text-[var(--pobo-accent)]">.</span>
            </h1>
          </div>

          {events.length > 1 && (
            <div className="flex items-center gap-3 self-start sm:self-end">
              <div className="flex items-center gap-1.5">
                {events.map((evt, idx) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-1.5 pobo-slash-bar transition-all duration-300 cursor-pointer ${
                      idx === safeIndex ? 'w-8 bg-[var(--pobo-accent)]' : 'w-3 bg-[#2c2e38] hover:bg-[#525666]'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous slide"
                  className="w-10 h-10 border border-[#30333d] bg-[#16171b] hover:border-white text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-white" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next slide"
                  className="w-10 h-10 border border-[#30333d] bg-[#16171b] hover:border-white text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 text-white" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Owl Horizontal Auto-Slide Track */}
        <div
          className="overflow-hidden border border-[#262830] bg-[#16171b]"
          onTouchStart={e => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={e => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const diff = touchStartX.current - endX;
            if (Math.abs(diff) > 40) {
              if (diff > 0) {
                setActiveIndex(prev => (prev + 1) % events.length);
              } else {
                setActiveIndex(prev => (prev - 1 + events.length) % events.length);
              }
            }
            touchStartX.current = null;
          }}
        >
          <div
            className="flex transition-transform duration-700 ease-out"
            style={{ transform: `translateX(-${safeIndex * 100}%)` }}
          >
            {events.map(evt => {
              const isSeminar = isSeminarEvent(evt);
              const isTournament = isTeamTournament(evt);
              const confirmedList = evt.confirmed || [];
              const maxTeams = evt.maxTeams || 4;
              const maxOutfield = evt.maxOutfield || (isSeminar ? 50 : 36);
              const maxGk = isSeminar ? 0 : (evt.maxGk ?? 4);
              const totalQuota = getTotalCapacity(evt);
              const joinedCount = confirmedList.length;
              const teamsCount = (evt.registeredTeams || []).length;
              const outfieldCount = confirmedList.filter(p => p.position !== 'GK').length;
              const gkCount = confirmedList.filter(p => p.position === 'GK').length;
              const quotaPct = isTournament
                ? Math.min(100, Math.round((teamsCount / Math.max(1, maxTeams)) * 100))
                : Math.min(100, Math.round((joinedCount / Math.max(1, totalQuota)) * 100));
              const filledSegments = quotaPct === 0 ? 0 : Math.max(1, Math.min(10, Math.round((quotaPct / 100) * 10)));
              const isEventFull = isTournament ? teamsCount >= maxTeams : isEventCompletelyFull(evt);
              const joined = isMemberJoined(evt);
              const evtCountry = evt.country || country;
              const bannerImg = evt.imageUrl || getAutoEventBannerUrl(evt);

              return (
                <div
                  key={evt.id}
                  onClick={() => onSelectEventPopup(evt)}
                  className="w-full shrink-0 cursor-pointer group"
                >
                  {/* TOP: Clean 16:9 WebP Banner Image (NO quota counter overlaid on image) */}
                  <div className="relative h-56 sm:h-80 lg:h-[360px] w-full overflow-hidden bg-[#0d0d0f]">
                    <img
                      src={bannerImg}
                      alt={evt.title}
                      onError={e => {
                        (e.currentTarget as HTMLImageElement).src =
                          '/images/events/hero-stadium-night.webp';
                      }}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0f]/70 via-transparent to-[#0d0d0f]/30" />

                    <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.2em] px-3 py-1 bg-[#0d0d0f]/90 border border-[#30333d] text-white">
                          {getCategoryLabel(evt.category, evt.title, lang)}
                        </span>
                        <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.2em] px-3 py-1 border border-[#6b2429] bg-[#291416]/90 text-[#f87171]">
                          {evt.status === 'live'
                            ? copy.liveNow
                            : isEventFull
                              ? copy.closedReg
                              : quotaPct >= 80
                                ? copy.almostFull
                                : copy.availableStatus}
                        </span>
                      </div>

                      {joined && (
                        <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.2em] px-3 py-1 border border-[#1d4d3d] bg-[#0e241d]/95 text-[#34d399]">
                          {copy.alreadyJoinedBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* BOTTOM: Official POBO Obsidian Scoreboard Panel STRICTLY BELOW Image */}
                  <div className="bg-[#0d0d0f] border-t border-[#262830]">
                    <div className="p-5 sm:p-6 lg:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                      {/* Left (7/12): Title + Action Row */}
                      <div className="lg:col-span-7 space-y-4 min-w-0">
                        <div className="space-y-1.5">
                          <span className="pobo-mono text-[10px] uppercase tracking-[0.25em] text-[#8e909c] block">
                            {isTournament
                              ? copy.formatTeamTournament
                              : isSeminar
                                ? copy.formatSeminar
                                : copy.formatFunMatch}
                          </span>
                          <h2 className="pobo-display text-2xl sm:text-3xl font-bold uppercase text-white tracking-tight">
                            {evt.title}
                          </h2>
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap">
                          {(!isEventFull || joined) && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onSelectEventPopup(evt);
                              }}
                              className="h-11 px-5 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white text-xs font-bold uppercase tracking-[0.12em] transition-colors inline-flex items-center gap-2 cursor-pointer"
                            >
                              <span>
                                {joined
                                  ? isSeminar
                                    ? copy.ctaMyTicket
                                    : copy.ctaViewSquad
                                  : isTournament
                                    ? copy.registerTeamCta
                                    : copy.buyTicket}
                              </span>
                              <ArrowRight className="w-4 h-4 text-white" strokeWidth={1.75} />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onOpenEventDetail(evt.id, evtCountry);
                            }}
                            className="h-11 px-4 border border-[#30333d] bg-[#16171b] hover:border-white text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            {copy.ctaEventDetailShort}
                          </button>
                        </div>
                      </div>

                      {/* Right (5/12): Scoreboard Quota Progress BELOW Image */}
                      <div className="lg:col-span-5 space-y-2.5">
                        <div className="flex items-end justify-between gap-3">
                          <div>
                            <span className="pobo-mono text-[10px] uppercase tracking-[0.25em] text-[#8e909c] block">
                              {isTournament ? 'SLOT TIM TERDAFTAR' : 'PROGRES KUOTA PENDAFTAR'}
                            </span>
                            <div className="flex items-center gap-1.5 text-xs text-[#b4b4bc] mt-0.5">
                              <Users className="w-3.5 h-3.5 text-[#8e909c]" strokeWidth={1.75} />
                              {isTournament ? (
                                <>
                                  <span className="pobo-mono text-white font-semibold">
                                    {teamsCount} / {maxTeams}
                                  </span>
                                  <span>{copy.teamsRegisteredLabel}</span>
                                  <span className="hidden sm:inline pobo-mono text-[11px] text-[#8e909c]">
                                    · {joinedCount}/{totalQuota} {copy.playersCountLabel}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="pobo-mono text-white font-semibold">
                                    {joinedCount} / {totalQuota}
                                  </span>
                                  <span>{copy.registeredLabel}</span>
                                  {!isSeminar && (
                                    <span className="hidden sm:inline pobo-mono text-[11px] text-[#8e909c]">
                                      · OF {outfieldCount}/{maxOutfield} · GK {gkCount}/{maxGk}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <span className="pobo-display pobo-scoreboard-pct font-bold text-white tabular-nums">
                            {quotaPct}%
                          </span>
                        </div>

                        {/* 10 Skewed Slash Progress Segments matching RO-SUB00695 */}
                        <div
                          className="grid grid-cols-10 gap-1"
                          role="progressbar"
                          aria-valuenow={quotaPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          {Array.from({ length: 10 }).map((_, segIdx) => {
                            const isFilled = segIdx < filledSegments;
                            const isLastActive = segIdx === filledSegments - 1 && quotaPct < 100;
                            return (
                              <span
                                key={segIdx}
                                className={`h-2.5 pobo-slash-bar transition-colors ${
                                  isFilled
                                    ? isLastActive
                                      ? 'bg-[var(--pobo-accent)]'
                                      : 'bg-[#10b981]'
                                    : 'bg-[#262830]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 4-Cell Obsidian Scoreboard Metadata Strip */}
                    <dl className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#262830] divide-y lg:divide-y-0 lg:divide-x divide-[#262830]">
                      <div className="px-5 py-3.5">
                        <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                          {lang === 'en' ? 'EVENT DATE' : 'TANGGAL SESI'}
                        </dt>
                        <dd className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                          {evt.date}
                        </dd>
                      </div>
                      <div className="px-5 py-3.5">
                        <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                          {lang === 'en' ? 'TIME WINDOW' : 'WAKTU BERMAIN'}
                        </dt>
                        <dd className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate pobo-mono">
                          {evt.time}
                        </dd>
                      </div>
                      <div className="px-5 py-3.5">
                        <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                          {lang === 'en' ? 'ARENA / VENUE' : 'LOKASI ARENA'}
                        </dt>
                        <dd className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                          {buildGoogleMapsUrl(evt) ? (
                            <a
                              href={buildGoogleMapsUrl(evt)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={e => e.stopPropagation()}
                              className="inline-flex items-center gap-1 hover:text-[var(--pobo-accent)] transition-colors max-w-full"
                              title="Buka lokasi di Google Maps"
                            >
                              <span className="truncate">{evt.venue}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 text-[var(--pobo-accent)]" strokeWidth={2} />
                            </a>
                          ) : (
                            evt.venue
                          )}
                        </dd>
                      </div>
                      <div className="px-5 py-3.5">
                        <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                          {copy.startsFrom}
                        </dt>
                        <dd className="text-sm sm:text-base font-bold text-[var(--pobo-accent)] pobo-mono mt-0.5">
                          {formatEventPrice(evt.price, evtCountry)}{' '}
                          <span className="text-[11px] font-medium text-[#b4b4bc]">
                            {isTournament ? copy.perTeam : isSeminar ? copy.perParticipant : copy.perPlayer}
                          </span>
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
