'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { ALL_TEAM_KEYS, LocaleLang, MatchdayEvent, Team, TeamKey, TicketInfo, UserAccount } from '../types';
import { createEmptyTeams, getAutoEventBannerUrl } from '../data/initialData';
import {
  getPositionCounts,
  getTotalCapacity,
  isEventCompletelyFull,
  isSeminarEvent,
  isTeamTournament,
  POSITION_LABEL,
  POSITIONS,
} from '../lib/capacity';
import { formatEventPrice, getCategoryLabel, getCopy } from '../lib/i18n';
import { buildGoogleMapsEmbedUrl, buildGoogleMapsUrl } from '../lib/maps';
import { usePoboApp } from '../context/PoboContext';
import { AvatarWithLightbox } from './AvatarLightbox';
import { ScrollReveal } from './ScrollAnimations';

interface EventDetailViewProps {
  event: MatchdayEvent;
  lang?: LocaleLang;
  currentUser: UserAccount | null;
  isAdmin?: boolean;
  memberTickets?: TicketInfo[];
  inviteCode?: string | null;
  onBack: () => void;
  onJoinEvent: (evt: MatchdayEvent) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
}

interface TeamStanding {
  key: TeamKey;
  team: Team;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  form: ('W' | 'D' | 'L')[];
}

const TEAM_DOT_COLORS: Record<TeamKey, string> = {
  green: 'bg-emerald-500',
  orange: 'bg-amber-500',
  red: 'bg-[var(--pobo-accent)]',
  blue: 'bg-sky-500',
  purple: 'bg-purple-500',
  yellow: 'bg-yellow-400',
  cyan: 'bg-cyan-400',
  pink: 'bg-pink-400',
};

type DetailTab = 'schedule' | 'squads' | 'players' | 'gallery';
const VALID_DETAIL_TABS = new Set<DetailTab>(['schedule', 'squads', 'players', 'gallery']);
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const EventDetailView: React.FC<EventDetailViewProps> = ({
  event,
  lang = 'id',
  currentUser,
  isAdmin = false,
  memberTickets = [],
  inviteCode = null,
  onBack,
  onJoinEvent,
  onNotify,
}) => {
  const { navigateToPage } = usePoboApp();
  const copy = getCopy(lang);
  const evtCountry = event.country || 'id';
  const isNonFootball = isSeminarEvent(event);
  const isTournament = isTeamTournament(event);

  const [activeTab, setActiveTab] = useState<DetailTab>(
    isNonFootball ? 'players' : 'schedule'
  );
  const [selectedTier, setSelectedTier] = useState<'OUTFIELD' | 'GK'>('OUTFIELD');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedTeamInvite, setCopiedTeamInvite] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const confirmed = event.confirmed || [];
  const waiting = event.waiting || [];
  const matches = event.matches || [];
  const fullTeams = { ...createEmptyTeams(), ...(event.teams || {}) };
  const hasTeamsAssigned = ALL_TEAM_KEYS.some(
    k => Boolean(fullTeams[k]?.gk) || (fullTeams[k]?.outfield?.length || 0) > 0
  );
  const gallery =
    event.galleryUrls && event.galleryUrls.length > 0
      ? event.galleryUrls
      : [event.imageUrl || getAutoEventBannerUrl(event)];

  const maxTeams = event.maxTeams ?? 4;
  const teamsCount = (event.registeredTeams || []).length;
  const posCounts = getPositionCounts(confirmed);
  const gkCount = posCounts.GK;
  const outfieldCount = confirmed.filter(p => p.position !== 'GK').length;
  const maxOutfield = event.maxOutfield || (isNonFootball ? 50 : 36);
  const maxGk = isNonFootball ? 0 : (event.maxGk ?? 4);
  const totalQuota = getTotalCapacity(event);
  const quotaPct = isTournament
    ? Math.min(100, Math.round((teamsCount / Math.max(1, maxTeams)) * 100))
    : Math.min(100, Math.round((confirmed.length / Math.max(1, totalQuota)) * 100));
  const filledSegments = quotaPct === 0 ? 0 : Math.max(1, Math.min(10, Math.round((quotaPct / 100) * 10)));

  const isCompleted = event.status === 'completed';
  const isClosed = event.status === 'closed';
  const isFull = isTournament ? teamsCount >= maxTeams : isEventCompletelyFull(event, posCounts);

  const myTicket = memberTickets.find(t => t.eventId === event.id && t.status !== 'cancelled') || null;

  const isJoined = Boolean(
    currentUser &&
      ((currentUser.joinedEventIds || []).includes(event.id) ||
        confirmed.some(
          p =>
            (currentUser.email && p.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
            p.wa === currentUser.wa
        ) ||
        waiting.some(
          p =>
            (currentUser.email && p.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
            p.wa === currentUser.wa
        ))
  );
  const canViewMemberDetails = Boolean(isJoined || isAdmin);
  // Registered members see disabled feature tabs + waiting notice until team draw is done by admin.
  const waitingForTeamDraw = Boolean(isJoined && !isAdmin && !isNonFootball && !hasTeamsAssigned && !isCompleted);
  const canAccessFeatureTabs = Boolean(canViewMemberDetails && !waitingForTeamDraw);
  const googleMapsUrl = buildGoogleMapsUrl(event);
  const googleMapsEmbedUrl = buildGoogleMapsEmbedUrl(event);

  useIsomorphicLayoutEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const fromUrl = sp.get('tab') as DetailTab | null;
      if (fromUrl && VALID_DETAIL_TABS.has(fromUrl)) {
        if (isNonFootball && (fromUrl === 'schedule' || fromUrl === 'squads')) {
          return;
        }
        setActiveTab(fromUrl);
      }
    } catch {
      // ignore
    }
  }, [isNonFootball]);

  const changeActiveTab = (next: DetailTab) => {
    setActiveTab(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState(null, '', url.toString());
    } catch {
      // ignore
    }
  };

  const bannerUrl = event.imageUrl || getAutoEventBannerUrl(event);
  const categoryLabel = getCategoryLabel(event.category, event.title, lang);

  const handleCopyShareLink = () => {
    const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/${evtCountry}/events/${event.id}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    onNotify('success', copy.linkCopied, copy.copyLink);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const myTeamInviteUrl =
    myTicket?.teamInviteCode && typeof window !== 'undefined'
      ? `${window.location.origin}/${evtCountry}/events/${event.id}?invite=${myTicket.teamInviteCode}`
      : myTicket?.teamInviteCode
        ? `/${evtCountry}/events/${event.id}?invite=${myTicket.teamInviteCode}`
        : null;

  const handleCopyTeamInvite = () => {
    if (!myTeamInviteUrl) return;
    navigator.clipboard.writeText(myTeamInviteUrl);
    setCopiedTeamInvite(true);
    onNotify('success', 'Link invite tim berhasil disalin. Bagikan ke anggota timmu!', 'Link Invite Disalin');
    setTimeout(() => setCopiedTeamInvite(false), 2500);
  };

  // Standings calculation
  const activeCount = Math.min(8, Math.max(2, event.maxTeams ?? 4));
  const activeKeys = ALL_TEAM_KEYS.slice(0, activeCount);
  const standingsMap: Record<string, TeamStanding> = {};
  activeKeys.forEach(k => {
    standingsMap[k] = {
      key: k,
      team: fullTeams[k],
      p: 0,
      w: 0,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      pts: 0,
      form: [],
    };
  });

  matches.forEach(m => {
    if (m.scoreA !== null && m.scoreB !== null) {
      if (!standingsMap[m.teamA]) {
        standingsMap[m.teamA] = {
          key: m.teamA,
          team: fullTeams[m.teamA],
          p: 0,
          w: 0,
          d: 0,
          l: 0,
          gf: 0,
          ga: 0,
          gd: 0,
          pts: 0,
          form: [],
        };
      }
      if (!standingsMap[m.teamB]) {
        standingsMap[m.teamB] = {
          key: m.teamB,
          team: fullTeams[m.teamB],
          p: 0,
          w: 0,
          d: 0,
          l: 0,
          gf: 0,
          ga: 0,
          gd: 0,
          pts: 0,
          form: [],
        };
      }
      const a = standingsMap[m.teamA];
      const b = standingsMap[m.teamB];
      a.p += 1;
      b.p += 1;
      a.gf += m.scoreA;
      a.ga += m.scoreB;
      b.gf += m.scoreB;
      b.ga += m.scoreA;
      if (m.scoreA > m.scoreB) {
        a.w += 1;
        a.pts += 3;
        a.form.push('W');
        b.l += 1;
        b.form.push('L');
      } else if (m.scoreA < m.scoreB) {
        b.w += 1;
        b.pts += 3;
        b.form.push('W');
        a.l += 1;
        a.form.push('L');
      } else {
        a.d += 1;
        a.pts += 1;
        a.form.push('D');
        b.d += 1;
        b.pts += 1;
        b.form.push('D');
      }
    }
  });

  const sortedStandings = Object.values(standingsMap)
    .map(s => ({ ...s, gd: s.gf - s.ga }))
    .sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.gd !== a.gd) return b.gd - a.gd;
      return b.gf - a.gf;
    });

  const scorers = [...confirmed]
    .filter(p => (p.goals || 0) > 0)
    .sort((a, b) => (b.goals || 0) - (a.goals || 0));

  const assisters = [...confirmed]
    .filter(p => (p.assists || 0) > 0)
    .sort((a, b) => (b.assists || 0) - (a.assists || 0));

  const getPlayerTeam = (playerId: string) => {
    for (const key of ALL_TEAM_KEYS) {
      const t = fullTeams[key];
      if (t.gk?.id === playerId) return t;
      if (t.outfield.some(p => p.id === playerId)) return t;
    }
    return null;
  };

  const statusLabel = isCompleted
    ? copy.completedArchive
    : event.status === 'live'
      ? copy.liveNow
      : isClosed
        ? copy.closedReg
        : copy.openRegistration;

  const formattedPrice = formatEventPrice(event.price, evtCountry);

  const stageTabs = [
    ...(!isNonFootball
      ? [
          { num: '01', key: 'schedule' as const, label: copy.tabSchedule },
          { num: '02', key: 'squads' as const, label: copy.tabSquads },
        ]
      : []),
    {
      num: isNonFootball ? '01' : '03',
      key: 'players' as const,
      label: isNonFootball
        ? `${copy.tabParticipants} (${confirmed.length}/${totalQuota})`
        : `${copy.tabPlayers} (${confirmed.length})`,
    },
    {
      num: isNonFootball ? '02' : '04',
      key: 'gallery' as const,
      label: `${copy.tabGallery} (${gallery.length})`,
    },
  ];

  return (
    <div className="pb-20 lg:pb-10">
      {/* 1. OBSIDIAN SCOREBOARD HERO MATCHING RO-SUB00695 */}
      <section className="relative overflow-hidden bg-[#0d0d0f] text-white border-b border-[#262830]">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 600"
          fill="none"
          className="pointer-events-none select-none absolute -right-24 -bottom-24 w-[420px] h-[420px] opacity-[0.07]"
        >
          <path d="M120 120L560 220L320 265L120 120Z" fill="#ED3237" />
          <path d="M40 520L240 245L365 280L40 520Z" fill="#ED3237" />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 pb-0 space-y-6">
          {/* Top Back Link & Share */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs text-[#b4b4bc] min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[38px] px-3 border border-[#2c2e38] bg-[#16171b] hover:border-white text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#b4b4bc]" strokeWidth={1.75} />
                <span className="pobo-mono text-[11px] uppercase tracking-wider">
                  {isCompleted ? copy.backToArchive : copy.breadcrumbEvent}
                </span>
              </button>
              <span className="hidden sm:inline text-[#4b4b52]">/</span>
              <span className="hidden sm:inline pobo-mono text-[11px] uppercase tracking-wider text-[#b4b4bc]">
                {categoryLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="min-h-[40px] px-3.5 border border-[#30333d] bg-[#16171b] hover:border-white text-white text-xs font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-white" strokeWidth={1.75} />
              ) : (
                <Share2 className="w-3.5 h-3.5 text-[#b4b4bc]" strokeWidth={1.75} />
              )}
              <span>{copiedLink ? copy.linkCopied : copy.copyLink}</span>
            </button>
          </div>

          {/* Scoreboard Main Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="pobo-mono text-[10px] uppercase tracking-[0.25em] text-[#8e909c]">
                  {categoryLabel}
                </span>
                <span
                  className={`pobo-mono text-[10px] font-semibold uppercase tracking-[0.18em] px-2.5 py-0.5 border ${
                    isCompleted || isJoined
                      ? 'border-[#1d4d3d] bg-[#0e241d] text-[#34d399]'
                      : 'border-[#6b2429] bg-[#291416] text-[#f87171]'
                  }`}
                >
                  {statusLabel}
                </span>
                {event.championTeamName && (
                  <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.18em] px-2.5 py-0.5 border border-[#1d4d3d] bg-[#0e241d] text-[#34d399]">
                    {copy.championPrefix}: {event.championTeamName}
                  </span>
                )}
              </div>

              <h1 className="pobo-display pobo-scoreboard-code font-bold uppercase text-white">
                {event.title}
                <span className="text-[var(--pobo-accent)]">.</span>
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <span className="pobo-mono text-[10px] uppercase tracking-[0.25em] text-[#8e909c] block">
                    {isTournament ? 'SLOT TIM TERDAFTAR' : 'PROGRES KUOTA PESERTA'}
                  </span>
                  <span className="pobo-mono text-xs text-[#b4b4bc]">
                    {isTournament
                      ? `${teamsCount} / ${maxTeams} ${copy.teamsRegisteredLabel} · ${confirmed.length}/${totalQuota} ${copy.playersCountLabel}`
                      : `${confirmed.length} / ${totalQuota} ${copy.registeredLabel}`}
                  </span>
                </div>
                <span className="pobo-display pobo-scoreboard-pct font-bold text-white tabular-nums">
                  {quotaPct}%
                </span>
              </div>

              <div className="grid grid-cols-10 gap-1" role="progressbar" aria-valuenow={quotaPct}>
                {Array.from({ length: 10 }).map((_, segIdx) => {
                  const isFilled = segIdx < filledSegments;
                  const isLastActive = segIdx === filledSegments - 1 && quotaPct < 100;
                  return (
                    <span
                      key={segIdx}
                      className={`h-2.5 pobo-slash-bar ${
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

          {/* 4-Column Scoreboard Metadata Grid */}
          <dl className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#262830] divide-y lg:divide-y-0 lg:divide-x divide-[#262830]">
            <div className="py-4 pr-4">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                TANGGAL EVENT
              </dt>
              <dd className="text-xs sm:text-sm font-bold text-white mt-0.5">{event.date}</dd>
            </div>
            <div className="py-4 lg:px-5">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                WAKTU SESI
              </dt>
              <dd className="text-xs sm:text-sm font-bold text-white mt-0.5 pobo-mono">
                {event.time}
              </dd>
            </div>
            <div className="py-4 lg:px-5">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                VENUE / ARENA
              </dt>
              <dd className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                {googleMapsUrl ? (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[var(--pobo-accent)] transition-colors max-w-full"
                    title="Buka di Google Maps"
                  >
                    <span className="truncate">{event.venue}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 text-[var(--pobo-accent)]" strokeWidth={2} />
                  </a>
                ) : (
                  event.venue
                )}
              </dd>
            </div>
            <div className="py-4 lg:pl-5">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                {isTournament ? 'BIAYA PER TIM' : copy.startsFrom}
              </dt>
              <dd className="text-sm sm:text-base font-bold text-[var(--pobo-accent)] pobo-mono mt-0.5">
                {formattedPrice}{' '}
                <span className="text-[11px] text-[#b4b4bc]">
                  {isTournament ? copy.perTeam : isNonFootball ? copy.perParticipant : copy.perPlayer}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* 2. STONE NUMBERED STAGE SUB-NAV BAR (disabled until team draw completes for registered football members) */}
      {canViewMemberDetails && (
        <nav
          aria-label="Detail Event Stages"
          className="w-full bg-[var(--pobo-surface)] border-b border-[var(--pobo-border)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex items-center gap-1 overflow-x-auto">
            {stageTabs.map(tab => {
              const isActive = canAccessFeatureTabs && activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  disabled={waitingForTeamDraw}
                  onClick={() => {
                    if (!waitingForTeamDraw) changeActiveTab(tab.key);
                  }}
                  className={`min-h-[54px] px-4 first:pl-0 flex items-center gap-2 border-b-2 whitespace-nowrap text-left transition-colors shrink-0 ${
                    waitingForTeamDraw
                      ? 'border-transparent text-[var(--pobo-ink-muted)] opacity-45 cursor-not-allowed'
                      : isActive
                        ? 'border-[color:var(--pobo-accent)] text-[var(--pobo-ink)] cursor-pointer'
                        : 'border-transparent text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] cursor-pointer'
                  }`}
                >
                  <span
                    className={`pobo-mono text-xs font-semibold ${
                      isActive ? 'text-[var(--pobo-accent-ink)]' : 'text-[var(--pobo-ink-muted)]'
                    }`}
                  >
                    {tab.num}
                  </span>
                  <span className="text-xs sm:text-sm font-bold tracking-tight">{tab.label}</span>
                  {waitingForTeamDraw && <Lock className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* 3. MAIN 12-COLUMN POBO CONTENT LAYOUT (full width when user is already registered) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN */}
        <div className={`${isJoined ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-8`}>
          {inviteCode && isTournament && !isJoined && !isCompleted && (
            <div className="pobo-card border-l-[3px] border-l-[color:var(--pobo-accent)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="pobo-mono text-[10px] uppercase tracking-[0.2em] text-[var(--pobo-accent-ink)] block">
                  UNDANGAN TIM CAPTAIN · {inviteCode}
                </span>
                <p className="text-xs sm:text-sm font-bold text-[var(--pobo-ink)] mt-0.5">
                  Kamu membuka link invite tim. Login / buat akun POBO lalu pilih posisi untuk masuk tim.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJoinEvent(event)}
                className="bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold px-4 py-2.5 text-xs uppercase tracking-wider shrink-0 cursor-pointer"
              >
                {copy.joinByInviteCta}
              </button>
            </div>
          )}
          {/* Pure 16:9 Banner Card (No quota text overlaid on image) */}
          <ScrollReveal>
            <div className="pobo-card overflow-hidden">
              <div className="relative h-56 sm:h-72 lg:h-[340px] w-full bg-[#0d0d0f] overflow-hidden">
                <img
                  src={bannerUrl}
                  alt={event.title}
                  onError={e => {
                    (e.currentTarget as HTMLImageElement).src =
                      '/images/events/hero-stadium-night.webp';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="inline-flex items-center gap-2 text-xs text-[var(--pobo-ink-muted)]">
                    <ShieldCheck
                      className="w-4 h-4 text-[var(--pobo-ink-muted)]"
                      strokeWidth={1.75}
                    />
                    <span className="font-bold text-[var(--pobo-ink)]">POBO ARENA Official</span>
                    <span>·</span>
                    <span>{copy.verifiedCommunity}</span>
                  </div>
                  {isJoined && (
                    <span className="pobo-mono text-[10px] font-bold uppercase tracking-[0.18em] px-2.5 py-1 bg-[var(--pobo-success-soft)] border border-[var(--pobo-success-border)] text-[var(--pobo-success)]">
                      {copy.alreadyJoinedBadge}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-[var(--pobo-ink-muted)] leading-relaxed">
                  {event.description}
                </p>

                <div className="flex items-center gap-x-5 gap-y-1.5 text-xs text-[var(--pobo-ink-muted)] flex-wrap pt-1 pobo-mono text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                    {event.date}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                    {event.time}
                  </span>
                  {googleMapsUrl ? (
                    <a
                      href={googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-[var(--pobo-ink)] hover:text-[var(--pobo-accent)] underline decoration-dotted underline-offset-2"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[var(--pobo-accent)]" strokeWidth={1.75} />
                      <span>{event.venue}</span>
                      <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                    </a>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                      {event.venue}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* GOOGLE MAPS LOCATION CARD */}
          {googleMapsEmbedUrl && (
            <div className="pobo-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--pobo-border)] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="pobo-mono text-[10px] uppercase tracking-[0.2em] text-[var(--pobo-ink-muted)] block">
                    {lang === 'en' ? 'VENUE LOCATION' : 'LOKASI & PETA ARENA'}
                  </span>
                  <h2 className="text-sm font-bold text-[var(--pobo-ink)] truncate">{event.venue}</h2>
                  {event.venueAddress && (
                    <p className="text-xs text-[var(--pobo-ink-muted)] mt-0.5">{event.venueAddress}</p>
                  )}
                </div>
                {googleMapsUrl && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0d0d0f] hover:bg-[var(--pobo-accent-cta)] text-white text-xs font-bold uppercase tracking-wider transition shrink-0"
                  >
                    <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{lang === 'en' ? 'Open in Google Maps' : 'Buka di Google Maps'}</span>
                    <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                  </a>
                )}
              </div>
              <div className="h-52 sm:h-64 w-full bg-[var(--pobo-surface)]">
                <iframe
                  title={`Peta lokasi ${event.venue}`}
                  src={googleMapsEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          )}

          {/* REGISTERED MEMBER BUT TEAM DRAW NOT DONE YET: DISABLE FEATURES & SHOW CLEAR NOTICE */}
          {waitingForTeamDraw && (
            <div className="pobo-card p-5 sm:p-6 space-y-4 border-l-[4px] border-l-[color:var(--pobo-accent)]">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="pobo-mono text-[10px] font-bold uppercase tracking-[0.2em] px-2.5 py-0.5 inline-block bg-[var(--pobo-success-soft)] border border-[var(--pobo-success-border)] text-[var(--pobo-success)]">
                    {lang === 'en' ? 'REGISTERED · WAITING FOR TEAM DRAW' : 'TERDAFTAR · MENUNGGU PEMBAGIAN TIM'}
                  </span>
                  <h2 className="pobo-display text-xl sm:text-2xl font-bold uppercase text-[var(--pobo-ink)]">
                    {lang === 'en'
                      ? 'Features Will Unlock After Team Draw'
                      : 'Fitur Akan Muncul Setelah Pembagian Tim Berhasil'}
                  </h2>
                </div>
                <Lock className="w-5 h-5 text-[var(--pobo-accent)] shrink-0 mt-1" strokeWidth={1.75} />
              </div>

              <p className="text-xs sm:text-sm text-[var(--pobo-ink-muted)] leading-relaxed">
                {lang === 'en'
                  ? `You are officially registered for "${event.title}" (${confirmed.length}/${totalQuota} slots filled). Match schedules, team squads, standings, player roster, and documentation features are currently locked and will automatically appear once the organizer completes the team draw.`
                  : `Kamu sudah resmi terdaftar di "${event.title}". Saat ini slot terisi ${confirmed.length}/${totalQuota}${!isFull ? ' (slot belum penuh)' : ''} dan pembagian tim belum dilakukan oleh panitia. Semua tampilan fitur (Jadwal & Klasemen, Pembagian Tim, Pemain & Top Skor, dan Galeri) sementara dinonaktifkan dan akan otomatis muncul setelah pembagian tim berhasil dilakukan.`}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => navigateToPage('user')}
                  className="min-h-[42px] px-4 bg-[#0d0d0f] hover:bg-[var(--pobo-accent-cta)] text-white text-xs font-bold uppercase tracking-wider transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{lang === 'en' ? 'View My QR Ticket' : 'Lihat Tiket QR Saya'}</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          )}

          {/* PUBLIC VISITORS: SCHEDULE INFO ONLY (SQUADS/PLAYERS/TOP SCORER/GALLERY UNLOCK AFTER REGISTRATION) */}
          {!canViewMemberDetails && (
            <div className="pobo-card p-5 sm:p-6 space-y-4 border-l-[3px] border-l-[color:var(--pobo-accent)]">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <span className="pobo-mono text-[10px] uppercase tracking-[0.2em] text-[var(--pobo-accent-ink)] block">
                    JADWAL PELAKSANAAN EVENT
                  </span>
                  <h2 className="pobo-display text-xl font-bold uppercase text-[var(--pobo-ink)] mt-1">
                    {event.date} · {event.time}
                  </h2>
                  <p className="text-xs text-[var(--pobo-ink-muted)] mt-1">{event.venue}</p>
                </div>
                <Lock className="w-5 h-5 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
              </div>
              <p className="text-xs text-[var(--pobo-ink-muted)] leading-relaxed">
                {isNonFootball
                  ? 'Daftar peserta & galeri dokumentasi hanya terbuka setelah kamu mendaftar di event ini.'
                  : 'Detail pembagian tim, daftar pemain, pencetak gol, klasemen, dan galeri dokumentasi hanya dapat dilihat setelah kamu resmi mendaftar di event ini.'}
              </p>
            </div>
          )}

          {/* TAB 1: JADWAL & KLASEMEN */}
          {canAccessFeatureTabs && !isNonFootball && activeTab === 'schedule' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex items-baseline justify-between gap-2">
                  <h2 className="pobo-display text-2xl font-bold uppercase tracking-tight text-[var(--pobo-ink)]">
                    Klasemen
                  </h2>
                  <span className="pobo-mono text-[11px] uppercase tracking-[0.18em] text-[var(--pobo-ink-muted)]">
                    {lang === 'en' ? 'W: 3 · D: 1 · L: 0' : 'MENANG: 3 · SERI: 1 · KALAH: 0'}
                  </span>
                </div>

                <div className="border border-[var(--pobo-border)] bg-[var(--pobo-surface-elevated)] overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink-muted)] pobo-mono text-[10px] uppercase tracking-[0.2em]">
                        <th className="py-3 px-3 text-center">#</th>
                        <th className="py-3 px-3">Tim</th>
                        <th className="py-3 px-2.5 text-center">P</th>
                        <th className="py-3 px-2.5 text-center">W</th>
                        <th className="py-3 px-2.5 text-center">D</th>
                        <th className="py-3 px-2.5 text-center">L</th>
                        <th className="py-3 px-2.5 text-center">GD</th>
                        <th className="py-3 px-4 text-center text-[var(--pobo-ink)]">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--pobo-border)] text-xs">
                      {sortedStandings.map((item, idx) => (
                        <tr key={item.key} className="hover:bg-[var(--pobo-surface)] transition">
                          <td className="py-3 px-3 text-center pobo-display text-lg font-bold text-[var(--pobo-ink-muted)]">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-2.5 h-2.5 shrink-0 ${
                                  TEAM_DOT_COLORS[item.key] || 'bg-slate-400'
                                }`}
                              />
                              <div>
                                <div className="font-bold text-[var(--pobo-ink)]">
                                  {item.team.name}
                                </div>
                                <div className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)]">
                                  Kapten: {item.team.captain || 'TBA'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2.5 text-center pobo-mono text-[var(--pobo-ink-muted)]">
                            {item.p}
                          </td>
                          <td className="py-3 px-2.5 text-center pobo-mono font-bold text-[var(--pobo-ink)]">
                            {item.w}
                          </td>
                          <td className="py-3 px-2.5 text-center pobo-mono text-[var(--pobo-ink-muted)]">
                            {item.d}
                          </td>
                          <td className="py-3 px-2.5 text-center pobo-mono text-[var(--pobo-ink-muted)]">
                            {item.l}
                          </td>
                          <td className="py-3 px-2.5 text-center pobo-mono text-[var(--pobo-ink)]">
                            {item.gd > 0 ? `+${item.gd}` : item.gd}
                          </td>
                          <td className="py-3 px-4 text-center pobo-display text-lg font-bold text-[var(--pobo-ink)]">
                            {item.pts}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-4">
                <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex items-baseline justify-between gap-2">
                  <h2 className="pobo-display text-2xl font-bold uppercase tracking-tight text-[var(--pobo-ink)]">
                    {lang === 'en' ? 'Fixtures & Match Results' : 'Jadwal & Hasil Laga'}
                  </h2>
                  <span className="pobo-mono text-[11px] uppercase tracking-[0.18em] text-[var(--pobo-accent-ink)]">
                    {matches.length} MATCH
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {matches.map(m => {
                    const tA = fullTeams[m.teamA];
                    const tB = fullTeams[m.teamB];
                    const isLive = m.status === 'live';
                    const isFinished = m.status === 'finished';

                    return (
                      <div
                        key={m.id}
                        className={`pobo-card-subtle p-4 ${
                          isLive ? 'border-l-[3px] border-l-[color:var(--pobo-accent)]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs border-b border-[var(--pobo-border)] pb-2.5 mb-3">
                          <span className="pobo-mono text-[11px] font-semibold text-[var(--pobo-ink)]">
                            {m.time}
                          </span>
                          <span
                            className={`pobo-mono text-[10px] font-semibold uppercase tracking-[0.15em] px-2 py-0.5 border ${
                              isLive
                                ? 'bg-[var(--pobo-accent-soft)] text-[var(--pobo-accent-ink)] border-[color:var(--pobo-accent-border)]'
                                : isFinished
                                  ? 'bg-[var(--pobo-success-soft)] text-[var(--pobo-success)] border-[var(--pobo-success-border)]'
                                  : 'bg-[var(--pobo-surface)] border-[var(--pobo-border)] text-[var(--pobo-ink-muted)]'
                            }`}
                          >
                            {isLive ? 'LIVE' : isFinished ? 'FT' : 'UPCOMING'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0 flex items-center gap-2">
                            <span
                              className={`w-2 h-2 shrink-0 ${TEAM_DOT_COLORS[m.teamA]}`}
                            />
                            <span className="font-bold text-xs text-[var(--pobo-ink)] truncate">
                              {tA.name}
                            </span>
                          </div>
                          <div className="px-3 py-1 bg-[var(--pobo-surface)] border border-[var(--pobo-border)] min-w-[60px] text-center">
                            {m.scoreA !== null && m.scoreB !== null ? (
                              <span className="font-bold text-xs text-[var(--pobo-ink)] pobo-mono">
                                {m.scoreA} - {m.scoreB}
                              </span>
                            ) : (
                              <span className="pobo-mono text-[11px] font-semibold text-[var(--pobo-ink-muted)]">
                                VS
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 flex items-center justify-end gap-2">
                            <span className="font-bold text-xs text-[var(--pobo-ink)] truncate">
                              {tB.name}
                            </span>
                            <span
                              className={`w-2 h-2 shrink-0 ${TEAM_DOT_COLORS[m.teamB]}`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PEMBAGIAN TIM */}
          {canAccessFeatureTabs && !isNonFootball && activeTab === 'squads' && (
            <div className="space-y-4">
              <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex items-baseline justify-between gap-2">
                <h2 className="pobo-display text-2xl font-bold uppercase tracking-tight text-[var(--pobo-ink)]">
                  {isTournament ? 'Tim Terdaftar (Invite Captain)' : copy.tabSquads}
                </h2>
                <span className="pobo-mono text-[11px] uppercase tracking-[0.18em] text-[var(--pobo-accent-ink)]">
                  {isTournament ? `${teamsCount}/${event.maxTeams ?? 4} TIM` : `${event.maxTeams ?? 4} SQUADS`}
                </span>
              </div>

              {isTournament && (event.registeredTeams || []).length === 0 ? (
                <div className="pobo-card p-6 text-center space-y-2 text-xs text-[var(--pobo-ink-muted)]">
                  <p className="font-bold text-[var(--pobo-ink)]">
                    Belum ada tim yang mendaftar.
                  </p>
                  <p>
                    Captain tim dapat mendaftarkan nama tim dan membayar biaya tim, lalu membagikan link invite ke anggota skuad.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(Object.values(fullTeams) as Team[])
                  .slice(0, event.maxTeams ?? 4)
                  .map(team => {
                    const squadCount = (team.gk ? 1 : 0) + team.outfield.length;
                    const maxPerSquad = (event.maxPlayersPerTeam ?? 9) + (event.maxGkPerTeam ?? 1);
                    return (
                      <div key={team.key} className="pobo-card p-4 space-y-3">
                        <div className="flex items-start justify-between border-b border-[var(--pobo-border)] pb-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 mt-1.5 shrink-0 ${
                                TEAM_DOT_COLORS[team.key] || 'bg-slate-400'
                              }`}
                            />
                            <div className="min-w-0">
                              <h3 className="pobo-display text-base font-bold uppercase text-[var(--pobo-ink)] truncate">
                                {team.name}
                              </h3>
                              <span className="pobo-mono text-[11px] text-[var(--pobo-ink-muted)] block truncate">
                                C1: {team.captain || 'TBA'} · C2: {team.secondCaptain || 'TBA'}
                              </span>
                            </div>
                          </div>
                          <span className="pobo-mono text-[11px] font-bold text-[var(--pobo-ink)] bg-[var(--pobo-surface)] px-2 py-0.5 border border-[var(--pobo-border)]">
                            {squadCount}/{maxPerSquad}
                          </span>
                        </div>

                        <div>
                          <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--pobo-ink-muted)] block mb-1.5">
                            KIPER (GK)
                          </span>
                          {team.gk ? (
                            <div className="bg-[var(--pobo-surface)] border border-[var(--pobo-border)] px-3 py-2 flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <AvatarWithLightbox name={team.gk.name} src={team.gk.avatarUrl} size={24} />
                                <span className="font-bold text-[var(--pobo-ink)] truncate">
                                  {team.gk.name}
                                </span>
                              </div>
                              <span className="pobo-mono text-[10px] bg-[var(--pobo-bg)] text-[var(--pobo-ink)] border border-[var(--pobo-border)] px-1.5 py-0.5 font-bold">
                                GK
                              </span>
                            </div>
                          ) : (
                            <div className="p-2 bg-[var(--pobo-surface)] border border-dashed border-[var(--pobo-border)] text-[11px] text-[var(--pobo-ink-muted)] text-center">
                              Belum ditentukan
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--pobo-ink-muted)] block">
                            OUTFIELD ({team.outfield.length}/{event.maxPlayersPerTeam ?? 9})
                          </span>
                          <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                            {team.outfield.length > 0 ? (
                              team.outfield.map((p, idx) => (
                                <div
                                  key={p.id}
                                  className="bg-[var(--pobo-surface)] border border-[var(--pobo-border)] px-2.5 py-1.5 flex items-center justify-between text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <AvatarWithLightbox name={p.name} src={p.avatarUrl} size={22} />
                                    <span className="text-[var(--pobo-ink)] font-medium truncate">
                                      <span className="pobo-mono text-[var(--pobo-ink-muted)] mr-1.5">
                                        {idx + 1}.
                                      </span>
                                      {p.name}
                                    </span>
                                  </div>
                                  <span className="pobo-mono text-[10px] font-semibold px-1.5 py-0.5 bg-[var(--pobo-bg)] border border-[var(--pobo-border)] text-[var(--pobo-ink-muted)]">
                                    {p.position.slice(0, 3)}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="p-3 bg-[var(--pobo-surface)] border border-dashed border-[var(--pobo-border)] text-[11px] text-[var(--pobo-ink-muted)] text-center">
                                Menunggu pembagian tim
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PEMAIN & TOP SKOR */}
          {canAccessFeatureTabs && activeTab === 'players' && (
            <div className="space-y-6">
              {!isNonFootball && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="pobo-card p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[var(--pobo-border)] pb-2.5">
                      <h3 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)]">
                        Pencetak Gol
                      </h3>
                      <span className="pobo-mono text-xs text-[var(--pobo-accent-ink)]">
                        {scorers.length} {copy.playersCountLabel}
                      </span>
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {scorers.length > 0 ? (
                        scorers.map((p, i) => {
                          const t = getPlayerTeam(p.id);
                          return (
                            <div
                              key={p.id}
                              className="bg-[var(--pobo-surface)] border border-[var(--pobo-border)] px-3 py-2 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="pobo-display text-base font-bold text-[var(--pobo-ink-muted)] w-6">
                                  {String(i + 1).padStart(2, '0')}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-bold text-[var(--pobo-ink)] truncate">
                                    {p.name}
                                  </div>
                                  <div className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)] truncate">
                                    {t ? t.name : p.position}
                                  </div>
                                </div>
                              </div>
                              <span className="pobo-mono font-bold text-[var(--pobo-accent-ink)]">
                                {p.goals} GOL
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <p className="py-6 text-center text-xs text-[var(--pobo-ink-muted)]">
                          Belum ada gol tercatat.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pobo-card p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[var(--pobo-border)] pb-2.5">
                      <h3 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)]">
                        Pemberi Assist
                      </h3>
                      <span className="pobo-mono text-xs text-[var(--pobo-ink-muted)]">
                        {assisters.length} {copy.playersCountLabel}
                      </span>
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {assisters.length > 0 ? (
                        assisters.map((p, i) => {
                          const t = getPlayerTeam(p.id);
                          return (
                            <div
                              key={p.id}
                              className="bg-[var(--pobo-surface)] border border-[var(--pobo-border)] px-3 py-2 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="pobo-display text-base font-bold text-[var(--pobo-ink-muted)] w-6">
                                  {String(i + 1).padStart(2, '0')}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-bold text-[var(--pobo-ink)] truncate">
                                    {p.name}
                                  </div>
                                  <div className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)] truncate">
                                    {t ? t.name : p.position}
                                  </div>
                                </div>
                              </div>
                              <span className="pobo-mono font-bold text-[var(--pobo-ink)]">
                                {p.assists} ASSIST
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <p className="py-6 text-center text-xs text-[var(--pobo-ink-muted)]">
                          Belum ada assist tercatat.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex items-baseline justify-between gap-2">
                  <h3 className="pobo-display text-xl font-bold uppercase text-[var(--pobo-ink)]">
                    {lang === 'en' ? 'Registered Participants' : 'Daftar Peserta Terdaftar'} (
                    {confirmed.length}/{totalQuota})
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {confirmed.map((p, idx) => (
                    <div
                      key={p.id}
                      className="bg-[var(--pobo-surface)] border border-[var(--pobo-border)] px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarWithLightbox name={p.name} src={p.avatarUrl} size={26} />
                        <span className="text-[var(--pobo-ink)] font-semibold truncate">
                          <span className="pobo-mono text-[var(--pobo-ink-muted)] mr-1.5">
                            {idx + 1}.
                          </span>
                          {p.name}
                        </span>
                      </div>
                      {!isNonFootball && (
                        <span className="pobo-mono text-[10px] font-bold text-[var(--pobo-ink)] bg-[var(--pobo-bg)] border border-[var(--pobo-border)] px-1.5 py-0.5 shrink-0">
                          {p.position.slice(0, 3)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: GALERI FOTO */}
          {canAccessFeatureTabs && activeTab === 'gallery' && (
            <div className="space-y-4">
              <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex items-baseline justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="pobo-display text-2xl font-bold uppercase text-[var(--pobo-ink)]">
                    {lang === 'en' ? 'Event Photo Gallery' : 'Dokumentasi & Galeri Foto'}
                  </h2>
                  <p className="text-xs text-[var(--pobo-ink-muted)]">
                    {lang === 'en' ? 'Click any photo to enlarge.' : 'Klik foto untuk memperbesar.'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {event.driveFolderUrl && (
                    <a
                      href={event.driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pobo-mono text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 border border-[var(--pobo-border-strong)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] inline-flex items-center gap-1.5 hover:border-[color:var(--pobo-accent)]"
                    >
                      <span>Buka Google Drive</span>
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </a>
                  )}
                  <span className="pobo-mono text-xs uppercase tracking-[0.18em] text-[var(--pobo-accent-ink)]">
                    {gallery.length} {copy.photosCountLabel}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative aspect-[16/10] overflow-hidden border border-[var(--pobo-border)] hover:border-[var(--pobo-border-strong)] bg-[#0d0d0f] cursor-pointer"
                  >
                    <img
                      src={url}
                      alt={`${event.title} ${idx + 1}`}
                      onError={e => {
                        (e.currentTarget as HTMLImageElement).src =
                          '/images/events/hero-stadium-night.webp';
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute bottom-2 right-2 pobo-mono text-[10px] font-bold bg-[#0d0d0f]/90 border border-[#30333d] text-white px-2 py-0.5">
                      #{idx + 1}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (4/12): MANIFEST TICKET SIDEBAR — HIDDEN ONCE USER IS ALREADY REGISTERED */}
        {!isJoined && (
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="pobo-card">
            <div className="px-5 py-4 border-b border-[var(--pobo-border)] flex items-baseline justify-between gap-2">
              <h2 className="pobo-display text-xl font-bold uppercase tracking-wide text-[var(--pobo-ink)]">
                {copy.selectTicketTier}
              </h2>
              <span className="pobo-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--pobo-accent-ink)]">
                {isNonFootball ? '1 TIER' : maxGk > 0 ? '2 TIER' : '1 TIER'}
              </span>
            </div>

            <div className="p-5 space-y-5">
              <p className="text-xs font-bold text-[var(--pobo-ink)]">{event.title}</p>

              {/* Quota Status strictly inside Sidebar (not on image) */}
              <div className="pobo-subsurface p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="pobo-mono font-bold text-[var(--pobo-ink)] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                    {isTournament
                      ? `${teamsCount} / ${maxTeams} ${copy.teamsRegisteredLabel}`
                      : `${confirmed.length} / ${totalQuota} ${copy.registeredLabel}`}
                  </span>
                  <span className="pobo-mono text-[11px] font-bold text-[var(--pobo-accent-ink)]">
                    {quotaPct}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[var(--pobo-border)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--pobo-accent)] pobo-slash-bar transition-all duration-300"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
                {isTournament ? (
                  <div className="flex items-center justify-between pobo-mono text-[10px] text-[var(--pobo-ink-muted)]">
                    <span>
                      {event.maxPlayersPerTeam ?? 7} OF + {event.maxGkPerTeam ?? 1} GK / tim
                    </span>
                    <span>
                      {confirmed.length}/{totalQuota} {copy.playersCountLabel}
                    </span>
                  </div>
                ) : !isNonFootball ? (
                  event.roleQuota ? (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {POSITIONS.map(pos => {
                        const filled = posCounts[pos] || 0;
                        const max = event.roleQuota?.[pos] ?? 0;
                        const fullPos = filled >= max;
                        return (
                          <div
                            key={pos}
                            className={`px-2 py-1 border text-[10px] pobo-mono flex items-center justify-between ${
                              fullPos
                                ? 'bg-[var(--pobo-danger-soft)] border-[var(--pobo-danger-border)] text-[var(--pobo-danger)]'
                                : 'bg-[var(--pobo-bg)] border-[var(--pobo-border)] text-[var(--pobo-ink)]'
                            }`}
                          >
                            <span>{POSITION_LABEL[pos]}</span>
                            <b>{fullPos ? 'PENUH' : `${filled}/${max}`}</b>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between pobo-mono text-[10px] text-[var(--pobo-ink-muted)]">
                      <span>
                        {copy.outfieldLabel}: {outfieldCount}/{maxOutfield}
                      </span>
                      <span>
                        {copy.gkLabel}: {gkCount}/{maxGk}
                      </span>
                    </div>
                  )
                ) : null}
              </div>

              {/* Ticket Tiers */}
              <div className="space-y-2.5">
                {isTournament ? (
                  <div className="p-3.5 border border-[var(--pobo-border-strong)] border-l-[3px] border-l-[color:var(--pobo-accent)] bg-[var(--pobo-surface)] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[var(--pobo-ink)] uppercase">
                        Team Slot Pass (1 Tim)
                      </span>
                      <span className="pobo-mono font-bold text-sm text-[var(--pobo-accent-ink)]">
                        {formattedPrice}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--pobo-ink-muted)]">
                      Maks {event.maxPlayersPerTeam ?? 7} Outfield + {event.maxGkPerTeam ?? 1} GK · {Math.max(0, maxTeams - teamsCount)} slot tim tersisa
                    </p>
                  </div>
                ) : !isNonFootball ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedTier('OUTFIELD')}
                      className={`w-full text-left p-3.5 border transition cursor-pointer ${
                        selectedTier === 'OUTFIELD'
                          ? 'border-[var(--pobo-border-strong)] bg-[var(--pobo-surface)] border-l-[3px] border-l-[color:var(--pobo-accent)]'
                          : 'border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-[var(--pobo-ink)] uppercase">
                          {copy.outfieldTier}
                        </span>
                        <span className="pobo-mono font-bold text-sm text-[var(--pobo-accent-ink)]">
                          {formattedPrice}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--pobo-ink-muted)] mt-1">
                        Forward · Midfielder · Defender · {Math.max(0, maxOutfield - outfieldCount)}{' '}
                        {copy.spotsLeft}
                      </p>
                    </button>

                    {maxGk > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedTier('GK')}
                        className={`w-full text-left p-3.5 border transition cursor-pointer ${
                          selectedTier === 'GK'
                            ? 'border-[var(--pobo-border-strong)] bg-[var(--pobo-surface)] border-l-[3px] border-l-[color:var(--pobo-accent)]'
                            : 'border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-[var(--pobo-ink)] uppercase">
                            {copy.gkTier}
                          </span>
                          <span className="pobo-mono font-bold text-sm text-[var(--pobo-accent-ink)]">
                            {formattedPrice}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--pobo-ink-muted)] mt-1">
                          Goalkeeper · {Math.max(0, maxGk - gkCount)} {copy.spotsLeft}
                        </p>
                      </button>
                    )}
                  </>
                ) : (
                  <div className="p-3.5 border border-[var(--pobo-border-strong)] border-l-[3px] border-l-[color:var(--pobo-accent)] bg-[var(--pobo-surface)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[var(--pobo-ink)] uppercase">
                        {copy.generalTier}
                      </span>
                      <span className="pobo-mono font-bold text-sm text-[var(--pobo-accent-ink)]">
                        {formattedPrice}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--pobo-ink-muted)] mt-1">
                      {Math.max(0, totalQuota - confirmed.length)} {copy.spotsLeft} · QR Check-in
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Dashed Tear-Line CTA Footer */}
            <div className="pobo-tear-line p-5 bg-[var(--pobo-surface)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="pobo-mono text-[11px] uppercase tracking-[0.15em] text-[var(--pobo-ink-muted)]">
                  {copy.startsFrom}
                </span>
                <span className="text-lg font-bold pobo-mono text-[var(--pobo-ink)]">
                  {formattedPrice}
                </span>
              </div>

              {isCompleted ? (
                <div className="w-full text-center py-3 px-4 border border-[var(--pobo-border)] bg-[var(--pobo-bg)] text-[var(--pobo-ink-muted)] pobo-mono text-xs uppercase font-bold">
                  {copy.completedArchive}
                </div>
              ) : isClosed ? (
                <div className="w-full text-center py-3 px-4 border border-[var(--pobo-border)] bg-[var(--pobo-bg)] text-[var(--pobo-ink-muted)] pobo-mono text-xs uppercase font-bold">
                  {copy.closedReg}
                </div>
              ) : isFull ? (
                <div className="w-full text-center py-3 px-4 border border-[var(--pobo-danger-border)] bg-[var(--pobo-danger-soft)] text-[var(--pobo-danger)] pobo-mono text-xs uppercase font-bold">
                  {lang === 'en' ? 'Quota Full · Registration Closed' : 'Kuota Penuh · Tidak Bisa Bergabung'}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onJoinEvent(event)}
                  className="w-full min-h-[46px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold px-4 text-xs uppercase tracking-[0.14em] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>
                    {isTournament ? copy.registerTeamCta : copy.buyTicket}
                  </span>
                  <ArrowRight className="w-4 h-4 text-white" strokeWidth={1.75} />
                </button>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--pobo-ink-muted)] pt-1">
                <Lock className="w-3 h-3 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                <span>{copy.instantETicket}</span>
              </div>
            </div>
          </div>
        </aside>
        )}
      </div>

      {/* MOBILE STICKY BOTTOM BAR */}
      {!isCompleted && !isClosed && !isJoined && !isFull && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0d0d0f] text-white border-t border-[#262830] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <span className="pobo-mono text-[10px] uppercase tracking-[0.18em] text-[#8e909c] block">
              {isTournament ? 'BIAYA PER TIM' : copy.startsFrom}
            </span>
            <span className="text-base font-bold pobo-mono text-[var(--pobo-accent)]">
              {formattedPrice}{' '}
              <span className="text-[11px] text-[#b4b4bc]">
                {isTournament ? copy.perTeam : isNonFootball ? copy.perParticipant : copy.perPlayer}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onJoinEvent(event)}
            className="bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold px-5 h-11 text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>
              {isTournament ? copy.registerTeamCta : copy.buyTicket}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-white" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Full-Screen Photo Lightbox */}
      {lightboxIndex !== null && gallery[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-[#09090b]/95 backdrop-blur-md flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 bg-[#16171b] hover:border-white text-white p-2.5 border border-[#30333d] cursor-pointer"
            aria-label="Close gallery"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + gallery.length) % gallery.length);
                }}
                className="absolute left-4 bg-[#16171b] hover:border-white text-white p-2.5 border border-[#30333d] cursor-pointer"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % gallery.length);
                }}
                className="absolute right-4 bg-[#16171b] hover:border-white text-white p-2.5 border border-[#30333d] cursor-pointer"
                aria-label="Next photo"
              >
                <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </>
          )}

          <div
            onClick={e => e.stopPropagation()}
            className="max-w-5xl w-full space-y-3 text-center"
          >
            <img
              src={gallery[lightboxIndex]}
              alt={`${event.title} preview`}
              onError={e => {
                (e.currentTarget as HTMLImageElement).src =
                  '/images/events/hero-stadium-night.webp';
              }}
              className="max-h-[80vh] w-auto mx-auto border border-[#30333d] object-contain"
            />
            <p className="text-xs text-[#b4b4bc] pobo-mono">
              {event.title} · {lightboxIndex + 1} / {gallery.length}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
