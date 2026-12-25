'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  ExternalLink,
  Link2,
  MapPin,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { CountryCode, LocaleLang, MatchdayEvent, Position, UserAccount } from '../types';
import { getAutoEventBannerUrl } from '../data/initialData';
import {
  getAvailablePositions,
  getPositionCounts,
  getRemainingForPosition,
  getTotalCapacity,
  isEventCompletelyFull,
  isSeminarEvent,
  isTeamTournament,
  POSITION_LABEL,
  POSITIONS,
  serverCapacity,
} from '../lib/capacity';
import { formatEventPrice, getCategoryLabel, getCopy } from '../lib/i18n';
import { buildGoogleMapsUrl } from '../lib/maps';
import { usePoboApp } from '../context/PoboContext';
import { MemberOtpAuth, type OtpLoginResult } from './MemberOtpAuth';
import { type RegistrationOrGooglePayload } from './LoginModal';

interface InviteLookupTeam {
  id: number;
  eventId: string;
  eventTitle: string;
  eventCountry: CountryCode;
  name: string;
  captainName: string;
  playerCount: number;
  gkCount: number;
  outfieldCount: number;
  maxPlayers: number;
  maxGk: number;
  isFull: boolean;
}

interface EventQuickModalProps {
  event: MatchdayEvent | null;
  initialInviteCode?: string | null;
  lang: LocaleLang;
  currentUser: UserAccount | null;
  userAccounts: UserAccount[];
  onClose: () => void;
  onOpenEventDetail: (eventId: string, eventCountry?: CountryCode) => void;
  onProceedToPayment: (event: MatchdayEvent, position: Position, opts?: { teamName?: string }) => void;
  onEmailLogin: (
    email: string,
    preferredPosition?: Position,
    opts?: { skipRedirect?: boolean }
  ) => Promise<OtpLoginResult>;
  onCompleteRegistrationOrGoogleAuth: (
    payload: RegistrationOrGooglePayload,
    preferredPosition?: Position,
    opts?: { skipRedirect?: boolean }
  ) => void;
  onJoinTeamSuccess?: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
}

export const EventQuickModal: React.FC<EventQuickModalProps> = ({
  event,
  initialInviteCode = null,
  lang,
  currentUser,
  onClose,
  onOpenEventDetail,
  onProceedToPayment,
  onEmailLogin,
  onCompleteRegistrationOrGoogleAuth,
  onJoinTeamSuccess,
  onNotify,
}) => {
  const { applyMemberState } = usePoboApp();
  const copy = getCopy(lang);
  const [selectedPosition, setSelectedPosition] = useState<Position>(currentUser?.position || 'FORWARD');
  const [tournamentMode, setTournamentMode] = useState<'create' | 'invite'>('create');
  const [teamName, setTeamName] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [lookupTeam, setLookupTeam] = useState<InviteLookupTeam | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isJoiningTeam, setIsJoiningTeam] = useState(false);

  const lookupInvite = useCallback(
    async (rawCode: string, expectedEventId: string) => {
      const clean = rawCode.trim().toUpperCase();
      if (!clean) {
        setLookupTeam(null);
        setLookupError(null);
        return;
      }
      setIsLookingUp(true);
      setLookupError(null);
      const res = await fetch(`/api/teams/join?code=${encodeURIComponent(clean)}`, { cache: 'no-store' }).catch(
        () => null
      );
      const data = (res ? await res.json().catch(() => null) : null) as {
        ok?: boolean;
        error?: string;
        team?: InviteLookupTeam;
      } | null;
      setIsLookingUp(false);
      if (!data?.ok || !data.team) {
        setLookupTeam(null);
        setLookupError(data?.error || 'Kode invite tidak ditemukan.');
        return;
      }
      if (data.team.eventId !== expectedEventId) {
        setLookupTeam(null);
        setLookupError(`Kode invite ini terdaftar untuk event lain: "${data.team.eventTitle}".`);
        return;
      }
      setLookupTeam(data.team);
    },
    []
  );

  useEffect(() => {
    if (!event) return;
    const avail = getAvailablePositions(event);
    const defaultPos =
      currentUser?.position && avail.includes(currentUser.position)
        ? currentUser.position
        : avail[0] || currentUser?.position || 'FORWARD';
    setSelectedPosition(defaultPos);
    setTeamName('');
    setIsJoiningTeam(false);
    const cleanedInvite = (initialInviteCode || '').trim().toUpperCase();
    if (cleanedInvite && isTeamTournament(event)) {
      setTournamentMode('invite');
      setInviteCodeInput(cleanedInvite);
      void lookupInvite(cleanedInvite, event.id);
    } else {
      setTournamentMode('create');
      setInviteCodeInput('');
      setLookupTeam(null);
      setLookupError(null);
    }
  }, [event, initialInviteCode, currentUser?.position, lookupInvite]);

  if (!event) return null;

  const evtCountry: CountryCode = event.country || 'id';
  const isSeminar = isSeminarEvent(event);
  const isTournament = isTeamTournament(event);
  const confirmed = event.confirmed || [];
  const waiting = event.waiting || [];
  const maxTeams = event.maxTeams || 4;
  const teamsCount = (event.registeredTeams || []).length;
  const posCounts = getPositionCounts(confirmed);
  const outfieldCount = confirmed.filter(p => p.position !== 'GK').length;
  const gkCount = posCounts.GK;
  const maxOutfield = event.maxOutfield || (isSeminar ? 50 : 36);
  const maxGk = isSeminar ? 0 : (event.maxGk ?? 4);
  const totalQuota = getTotalCapacity(event);
  const quotaPct = isTournament
    ? Math.min(100, Math.round((teamsCount / Math.max(1, maxTeams)) * 100))
    : Math.min(100, Math.round((confirmed.length / Math.max(1, totalQuota)) * 100));
  const isFull = isTournament ? teamsCount >= maxTeams : isEventCompletelyFull(event, posCounts);
  const isSelectedPosFull = !isSeminar && !isTournament && serverCapacity(event, posCounts, selectedPosition);
  const isCompleted = event.status === 'completed';
  const isClosed = event.status === 'closed';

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

  const bannerImg = event.imageUrl || getAutoEventBannerUrl(event);
  const handleCloseAll = () => {
    onClose();
  };

  const handleDirectGoDetail = () => {
    const targetId = event.id;
    const targetCountry = evtCountry;
    handleCloseAll();
    onOpenEventDetail(targetId, targetCountry);
  };

  const handleRegisterTeamPay = () => {
    const clean = teamName.trim();
    if (clean.length < 2) {
      onNotify('warning', 'Masukkan nama tim minimal 2 karakter terlebih dahulu.', 'Nama Tim Wajib');
      return;
    }
    const targetEvt = event;
    const chosenPos = selectedPosition;
    handleCloseAll();
    onProceedToPayment(targetEvt, chosenPos, { teamName: clean });
  };

  const handleJoinByInvite = async () => {
    const cleanCode = inviteCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      onNotify('warning', 'Masukkan kode invite tim dari captain.', 'Kode Kosong');
      return;
    }
    setIsJoiningTeam(true);
    const res = await fetch('/api/teams/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode: cleanCode, position: selectedPosition }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setIsJoiningTeam(false);
    if (!res?.ok || !data?.ok || !data.member) {
      onNotify('error', data?.error || 'Gagal bergabung ke tim.', 'Gagal Gabung Tim');
      return;
    }
    applyMemberState(data.member);
    onNotify(
      'success',
      `Kamu resmi tergabung di tim "${data.teamName}"! Tiket QR sudah aktif di akunmu.`,
      'Berhasil Gabung Tim'
    );
    handleCloseAll();
    onJoinTeamSuccess?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090b]/85 backdrop-blur-sm">
      <div className="w-full max-w-lg pobo-card shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Top Cover Image (Clean - NO quota counter on image) */}
        <div className="relative h-44 w-full bg-[#0d0d0f] shrink-0 overflow-hidden">
          <img
            src={bannerImg}
            alt={event.title}
            onError={e => {
              (e.currentTarget as HTMLImageElement).src = '/images/events/hero-stadium-night.webp';
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0f]/70 via-transparent to-[#0d0d0f]/30" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.18em] px-2.5 py-1 bg-[#0d0d0f]/90 border border-[#30333d] text-white">
                {getCategoryLabel(event.category, event.title, lang)}
              </span>
              <span className="pobo-mono text-xs font-bold px-2.5 py-1 bg-[var(--pobo-accent-cta)] text-white">
                {formatEventPrice(event.price, evtCountry)}{' '}
                {isTournament ? copy.perTeam : isSeminar ? copy.perParticipant : copy.perPlayer}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCloseAll}
              className="w-8 h-8 bg-[#0d0d0f]/90 hover:border-white text-white border border-[#30333d] flex items-center justify-center transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Event Title & Meta BELOW Image */}
          <div className="space-y-3">
            <span className="pobo-mono text-[10px] uppercase tracking-[0.18em] text-[var(--pobo-ink-muted)] block">
              {isTournament ? copy.formatTeamTournament : isSeminar ? copy.formatSeminar : copy.formatFunMatch}
            </span>
            <h3 className="pobo-display text-2xl font-bold uppercase text-[var(--pobo-ink)] tracking-tight leading-snug">
              {event.title}
            </h3>

            <div className="flex items-center gap-x-4 gap-y-1 text-xs text-[var(--pobo-ink-muted)] flex-wrap pobo-mono text-[11px]">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                {event.date}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                {event.time}
              </span>
              <a
                href={buildGoogleMapsUrl(event)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-[var(--pobo-ink)] hover:text-[var(--pobo-accent)] underline decoration-dotted underline-offset-2"
                title="Buka di Google Maps"
              >
                <MapPin className="w-3.5 h-3.5 text-[var(--pobo-accent)] shrink-0" strokeWidth={1.75} />
                <span>{event.venue}</span>
                <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} />
              </a>
            </div>
            {event.venueAddress && (
              <p className="text-[11px] text-[var(--pobo-ink-muted)] leading-snug">{event.venueAddress}</p>
            )}

            {/* Quota Counter Strictly BELOW Image */}
            <div className="pobo-subsurface p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="pobo-mono font-bold text-[var(--pobo-ink)] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                  {isTournament
                    ? `${teamsCount} / ${maxTeams} ${copy.teamsRegisteredLabel}`
                    : `${confirmed.length} / ${totalQuota} ${copy.registeredLabel}`}
                </span>
                {isTournament ? (
                  <span className="pobo-mono text-[11px] text-[var(--pobo-ink-muted)]">
                    {event.maxPlayersPerTeam ?? 7} OF + {event.maxGkPerTeam ?? 1} GK / tim
                  </span>
                ) : !isSeminar ? (
                  <span className="pobo-mono text-[11px] text-[var(--pobo-ink-muted)]">
                    {copy.outfieldLabel} {outfieldCount}/{maxOutfield} · {copy.gkLabel} {gkCount}/{maxGk}
                  </span>
                ) : (
                  <span className="pobo-mono text-[11px] text-[var(--pobo-ink-muted)]">
                    {Math.max(0, totalQuota - confirmed.length)} {copy.spotsLeft} · QR Check-in
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full bg-[var(--pobo-border)] overflow-hidden">
                <div
                  className="h-full bg-[var(--pobo-accent)] pobo-slash-bar transition-all duration-300"
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
            </div>

            {/* Auto-Direct Button to Full Event Detail */}
            <button
              type="button"
              onClick={handleDirectGoDetail}
              className="w-full bg-[var(--pobo-surface)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] border border-[var(--pobo-border)] px-4 py-2.5 text-xs font-semibold transition flex items-center justify-between cursor-pointer"
            >
              <span>
                {isSeminar
                  ? lang === 'en'
                    ? 'Open Event Detail (Participants & QR Info)'
                    : 'Buka Halaman Detail Event (Info, Peserta & Galeri)'
                  : copy.quickPopupGoDetail}
              </span>
              <ArrowRight className="w-4 h-4 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
            </button>
          </div>

          {/* Event Completed State */}
          {isCompleted ? (
            <div className="pobo-subsurface p-4 text-xs text-[var(--pobo-ink-muted)] space-y-3">
              <p>
                {lang === 'en'
                  ? 'This event has been completed and moved to the Archive with full results and photos.'
                  : 'Event ini sudah selesai dan tersedia di Arsip lengkap dengan hasil pertandingan dan foto.'}
              </p>
              <button
                type="button"
                onClick={handleDirectGoDetail}
                className="w-full min-h-[42px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold text-xs uppercase tracking-wider transition cursor-pointer"
              >
                {copy.viewRecapGallery}
              </button>
            </div>
          ) : isJoined ? (
            <div className="bg-[var(--pobo-success-soft)] border border-[var(--pobo-success-border)] p-4 space-y-3">
              <p className="text-xs font-bold text-[var(--pobo-success)]">
                {copy.quickPopupJoinedBanner}
              </p>
              <button
                type="button"
                onClick={handleDirectGoDetail}
                className="w-full min-h-[42px] bg-[#0d0d0f] hover:bg-[#23252d] text-white font-bold text-xs uppercase tracking-wider transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{isSeminar ? copy.ctaMyTicket : copy.ctaViewSquad}</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ) : isClosed || isFull ? (
            <div className="pobo-subsurface border-l-[3px] border-l-[color:var(--pobo-accent)] p-4 space-y-2 text-xs">
              <p className="font-bold text-[var(--pobo-ink)] uppercase pobo-mono">
                {isClosed
                  ? lang === 'en'
                    ? 'Registration Closed'
                    : 'Pendaftaran Ditutup'
                  : lang === 'en'
                    ? 'Event Quota Full'
                    : 'Kuota Event Sudah Penuh'}
              </p>
              <p className="text-[var(--pobo-ink-muted)]">
                {isClosed
                  ? lang === 'en'
                    ? 'Registration for this event is closed.'
                    : 'Pendaftaran untuk event ini sudah ditutup oleh panitia.'
                  : lang === 'en'
                    ? 'All slots for this event have been filled. Registration is no longer available.'
                    : 'Seluruh slot event ini sudah terisi penuh sehingga tidak dapat mendaftar.'}
              </p>
            </div>
          ) : isTournament ? (
            /* TEAM TOURNAMENT FLOW: Register Team (Captain) OR Join via Captain Invite Link */
            <div className="space-y-4">
              <div className="grid grid-cols-2 border border-[var(--pobo-border)] bg-[var(--pobo-surface)]">
                <button
                  type="button"
                  onClick={() => setTournamentMode('create')}
                  className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                    tournamentMode === 'create'
                      ? 'bg-[#0d0d0f] text-white'
                      : 'text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)]'
                  }`}
                >
                  {copy.registerTeamCta}
                </button>
                <button
                  type="button"
                  onClick={() => setTournamentMode('invite')}
                  className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-l border-[var(--pobo-border)] transition cursor-pointer ${
                    tournamentMode === 'invite'
                      ? 'bg-[#0d0d0f] text-white'
                      : 'text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)]'
                  }`}
                >
                  {copy.joinByInviteCta}
                </button>
              </div>

              {tournamentMode === 'invite' && (
                <div className="pobo-subsurface p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
                    <span className="pobo-mono text-[11px] uppercase tracking-wider font-bold text-[var(--pobo-ink)]">
                      Kode / Link Invite Captain
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inviteCodeInput}
                      onChange={e => setInviteCodeInput(e.target.value.toUpperCase())}
                      placeholder="Contoh: TEAM-A1B2C3D4"
                      className="flex-1 pobo-input px-3 py-2 text-xs pobo-mono uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => void lookupInvite(inviteCodeInput, event.id)}
                      disabled={isLookingUp || !inviteCodeInput.trim()}
                      className="px-3.5 py-2 border border-[var(--pobo-border-strong)] bg-[var(--pobo-bg)] text-[var(--pobo-ink)] text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                    >
                      {isLookingUp ? '...' : 'Cek'}
                    </button>
                  </div>
                  {lookupError && (
                    <p className="text-xs text-[var(--pobo-danger)]">{lookupError}</p>
                  )}
                  {lookupTeam && (
                    <div className="bg-[var(--pobo-bg)] border border-[var(--pobo-border)] p-3 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--pobo-ink)]">{lookupTeam.name}</span>
                        <span className="pobo-mono text-[10px] text-[var(--pobo-success)] font-bold">
                          {lookupTeam.playerCount}/{lookupTeam.maxPlayers + lookupTeam.maxGk} PEMAIN
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--pobo-ink-muted)]">
                        Captain: {lookupTeam.captainName} · OF {lookupTeam.outfieldCount}/{lookupTeam.maxPlayers} · GK {lookupTeam.gkCount}/{lookupTeam.maxGk}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {currentUser ? (
                tournamentMode === 'create' ? (
                  <div className="pobo-subsurface p-4 space-y-3.5">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--pobo-border)] pb-2.5">
                      <div>
                        <span className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)] block">
                          Captain Tim ({copy.quickPopupLoggedInAs})
                        </span>
                        <p className="text-xs font-bold text-[var(--pobo-ink)]">{currentUser.name}</p>
                      </div>
                      <span className="text-[11px] text-[var(--pobo-ink-muted)] pobo-mono">
                        {currentUser.email || currentUser.wa}
                      </span>
                    </div>

                    <div>
                      <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                        Nama Tim
                      </label>
                      <input
                        type="text"
                        value={teamName}
                        onChange={e => setTeamName(e.target.value)}
                        placeholder="Contoh: Batam United FC"
                        maxLength={60}
                        className="w-full pobo-input p-2.5 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                        Posisi Bermain Captain
                      </label>
                      <select
                        value={selectedPosition}
                        onChange={e => setSelectedPosition(e.target.value as Position)}
                        className="w-full pobo-input p-2.5 text-xs"
                      >
                        <option value="FORWARD">Forward</option>
                        <option value="MIDFIELD">Midfielder</option>
                        <option value="BACK">Defender</option>
                        <option value="GK">GK</option>
                      </select>
                    </div>

                    <p className="text-[11px] text-[var(--pobo-ink-muted)]">
                      Setelah lunas, kamu mendapat link invite khusus agar anggota tim (wajib punya akun) bisa masuk ke skuad timmu.
                    </p>

                    <button
                      type="button"
                      disabled={isFull}
                      onClick={handleRegisterTeamPay}
                      className="w-full min-h-[44px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {isFull
                          ? 'Kuota Tim Penuh'
                          : `Daftar Tim & Bayar (${formatEventPrice(event.price, evtCountry)} / tim)`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                ) : (
                  <div className="pobo-subsurface p-4 space-y-3.5">
                    <div>
                      <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                        Pilih Posisi di Tim
                      </label>
                      <select
                        value={selectedPosition}
                        onChange={e => setSelectedPosition(e.target.value as Position)}
                        className="w-full pobo-input p-2.5 text-xs"
                      >
                        <option value="FORWARD">Forward</option>
                        <option value="MIDFIELD">Midfielder</option>
                        <option value="BACK">Defender</option>
                        <option value="GK">GK</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={isJoiningTeam || !inviteCodeInput.trim()}
                      onClick={handleJoinByInvite}
                      className="w-full min-h-[44px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {isJoiningTeam ? 'Memproses...' : 'Gabung Tim via Invite (Gratis — Dibayar Captain)'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                )
              ) : (
                <div className="space-y-3 pobo-tear-line pt-4">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--pobo-ink-muted)] shrink-0 mt-0.5" strokeWidth={1.75} />
                    <div>
                      <h4 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)]">
                        {tournamentMode === 'invite'
                          ? 'Masuk / Buat Akun untuk Gabung Tim'
                          : 'Masuk / Buat Akun Captain Tim'}
                      </h4>
                      <p className="text-[11px] text-[var(--pobo-ink-muted)]">
                        Semua pemain wajib memiliki akun POBO sebelum mendaftarkan tim atau bergabung melalui link invite.
                      </p>
                    </div>
                  </div>

                  <MemberOtpAuth
                    lang={lang}
                    country={evtCountry}
                    initialPosition={selectedPosition}
                    showPosition={true}
                    submitLabel="Verifikasi & Lanjutkan"
                    onLogin={async email => onEmailLogin(email, selectedPosition, { skipRedirect: true })}
                    onRegister={payload =>
                      onCompleteRegistrationOrGoogleAuth(payload, payload.position, { skipRedirect: true })
                    }
                    onNotify={onNotify}
                  />
                </div>
              )}
            </div>
          ) : currentUser ? (
            /* FUN MATCH OR SEMINAR: Logged-in Member */
            <div className="pobo-subsurface p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--pobo-border)] pb-2.5">
                <div>
                  <span className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)] block">
                    {copy.quickPopupLoggedInAs}
                  </span>
                  <p className="text-xs font-bold text-[var(--pobo-ink)]">{currentUser.name}</p>
                </div>
                <span className="text-[11px] text-[var(--pobo-ink-muted)] pobo-mono">
                  {currentUser.email || currentUser.wa}
                </span>
              </div>

              {!isSeminar ? (
                <div className="space-y-2">
                  <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)]">
                    {copy.quickPopupPositionLabel}
                  </label>
                  <select
                    value={selectedPosition}
                    onChange={e => setSelectedPosition(e.target.value as Position)}
                    className="w-full pobo-input p-2.5 text-xs"
                  >
                    {POSITIONS.map(pos => {
                      const rem = getRemainingForPosition(event, posCounts, pos);
                      const fullPos = serverCapacity(event, posCounts, pos);
                      const label =
                        pos === 'FORWARD'
                          ? 'Forward (Depan / Penyerang)'
                          : pos === 'MIDFIELD'
                            ? 'Midfielder (Tengah)'
                            : pos === 'BACK'
                              ? 'Defender (Belakang)'
                              : 'Goalkeeper (GK)';
                      return (
                        <option key={pos} value={pos} disabled={fullPos}>
                          {label} — {fullPos ? 'Penuh' : `${rem} slot tersisa`}
                        </option>
                      );
                    })}
                  </select>
                  {event.roleQuota && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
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
                  )}
                  {isSelectedPosFull && (
                    <p className="text-xs font-semibold text-[var(--pobo-danger)]">
                      Kuota posisi {POSITION_LABEL[selectedPosition]} sudah habis. Pilih posisi lain yang masih tersedia.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-[var(--pobo-ink-muted)]">
                  Tiket QR Code aktif setelah pembayaran berhasil. Tunjukkan QR Code di pintu masuk venue untuk absensi.
                </p>
              )}

              <button
                type="button"
                disabled={isFull || isSelectedPosFull}
                onClick={() => {
                  if (isFull || isSelectedPosFull) {
                    onNotify(
                      'error',
                      isFull
                        ? 'Kuota event sudah penuh.'
                        : `Kuota posisi ${POSITION_LABEL[selectedPosition]} sudah habis.`,
                      'Kuota Penuh'
                    );
                    return;
                  }
                  const targetEvt = event;
                  const chosenPos = isSeminar ? 'FORWARD' : selectedPosition;
                  handleCloseAll();
                  onProceedToPayment(targetEvt, chosenPos);
                }}
                className="w-full min-h-[44px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs uppercase tracking-wider transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>
                  {isFull
                    ? 'Kuota Event Penuh'
                    : isSelectedPosFull
                      ? `Kuota ${POSITION_LABEL[selectedPosition]} Habis`
                      : `${copy.quickPopupContinuePay} (${formatEventPrice(event.price, evtCountry)})`}
                </span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ) : (
            /* Logged-out Visitor: Inline Sign-Up / Google OTP / Login inside Pop-Up */
            <div className="space-y-3 pobo-tear-line pt-4">
              <div className="space-y-1">
                <h4 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)]">
                  {copy.quickPopupTitle}
                </h4>
                <p className="text-[11px] text-[var(--pobo-ink-muted)]">
                  {copy.quickPopupNeedAuth}
                </p>
              </div>

              <MemberOtpAuth
                lang={lang}
                country={evtCountry}
                initialPosition={selectedPosition}
                showPosition={!isSeminar}
                submitLabel={
                  lang === 'en' ? 'Create account & continue to payment' : 'Buat akun & lanjut ke pembayaran'
                }
                onLogin={async email => {
                  const r = await onEmailLogin(email, isSeminar ? 'FORWARD' : selectedPosition);
                  if (r === 'ok') handleCloseAll();
                  return r;
                }}
                onRegister={payload => {
                  handleCloseAll();
                  onCompleteRegistrationOrGoogleAuth(payload, isSeminar ? 'FORWARD' : payload.position);
                }}
                onNotify={onNotify}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
