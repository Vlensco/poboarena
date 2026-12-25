'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  CreditCard,
  MapPin,
} from 'lucide-react';
import {
  Match,
  MatchdayEvent,
  Player,
  Position,
  Team,
  TeamKey,
  TransactionRecord,
  UserAccount,
} from '../types';
import { usePoboApp } from '../context/PoboContext';
import { formatEventPrice, getCopy } from '../lib/i18n';
import { getAvailablePositions, getTotalCapacity, isEventCompletelyFull } from '../lib/capacity';
import { MidtransModal } from './MidtransModal';
import { TicketQr } from './TicketQr';
import { buildGoogleMapsUrl } from '../lib/maps';
import { ScrollReveal } from './ScrollAnimations';

interface UserDashboardProps {
  account: UserAccount;
  userAccounts?: UserAccount[];
  onSelectUserAccount?: (account: UserAccount) => void;
  event: MatchdayEvent;
  eventsList?: MatchdayEvent[];
  onSelectEvent?: (event: MatchdayEvent) => void;
  onOpenEventDetail?: (eventId: string) => void;
  confirmed: Player[];
  waiting: Player[];
  teams: Record<TeamKey, Team>;
  matches: Match[];
  transactions: TransactionRecord[];
  onJoinEvent?: (
    event: MatchdayEvent,
    paymentDetails?: {
      orderId: string;
      paidAmount: number;
      method: string;
      position?: Position;
      isWaitlist?: boolean;
    }
  ) => void;
  onOpenHome?: () => void;
  onOpenArchive?: () => void;
  onOpenLivePreview?: () => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  account,
  event,
  eventsList = [event],
  onSelectEvent,
  onOpenEventDetail,
  confirmed,
  waiting,
  teams,
  transactions,
  onJoinEvent,
  onOpenHome,
  onOpenArchive,
  onOpenLivePreview,
  onNotify,
}) => {
  const { country: activeCountry, lang, memberTickets, pendingOrders } = usePoboApp();
  const copy = getCopy(lang);
  const allAvailableEvents = eventsList.length > 0 ? eventsList : [event];

  const [selectedPosition, setSelectedPosition] = useState<Position>(
    account.position || 'FORWARD'
  );
  const [pendingJoinPayment, setPendingJoinPayment] = useState<{
    event: MatchdayEvent;
    position: Position;
    isWaitlist: boolean;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const isMemberJoinedEvent = (evt: MatchdayEvent) => {
    const joinedIds = account.joinedEventIds || [];
    if (joinedIds.includes(evt.id)) return true;
    const evtConfirmed = evt.confirmed || [];
    const evtWaiting = evt.waiting || [];
    return (
      evtConfirmed.some(
        p =>
          (account.email && p.email?.toLowerCase() === account.email.toLowerCase()) ||
          p.wa === account.wa
      ) ||
      evtWaiting.some(
        p =>
          (account.email && p.email?.toLowerCase() === account.email.toLowerCase()) ||
          p.wa === account.wa
      )
    );
  };

  const joinedEvents = allAvailableEvents.filter(e => isMemberJoinedEvent(e));
  const openEvents = allAvailableEvents.filter(
    e => e.status === 'open' && !isMemberJoinedEvent(e) && !isEventCompletelyFull(e)
  );

  const userTransactions = transactions.filter(
    t =>
      (account.email && t.userEmail?.toLowerCase() === account.email.toLowerCase()) ||
      t.userWa === account.wa
  );

  const handleCopyTicket = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    onNotify('info', `Kode tiket ${code} berhasil disalin.`, copy.copyLink);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleStartJoinPayment = (evt: MatchdayEvent) => {
    if (isEventCompletelyFull(evt)) {
      onNotify('error', 'Kuota event ini sudah penuh, tidak bisa bergabung.', 'Kuota Penuh');
      return;
    }
    const avail = getAvailablePositions(evt);
    const chosen = avail.includes(selectedPosition) ? selectedPosition : avail[0] || account.position || 'FORWARD';
    setPendingJoinPayment({
      event: evt,
      position: chosen,
      isWaitlist: false,
    });
  };

  const handleOpenDetail = (evt: MatchdayEvent) => {
    if (onSelectEvent) onSelectEvent(evt);
    if (onOpenEventDetail) {
      onOpenEventDetail(evt.id);
    } else if (onOpenLivePreview) {
      onOpenLivePreview();
    }
  };

  return (
    <div className="pb-12 space-y-8">
      {/* 1. OBSIDIAN MEMBER SCOREBOARD HEADER */}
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

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-8 h-1.5 bg-[var(--pobo-accent)] pobo-slash-bar inline-block" />
                <span className="w-2.5 h-1.5 bg-[#4b4b52] pobo-slash-bar inline-block" />
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="pobo-mono text-[11px] uppercase tracking-[0.25em] text-[#b4b4bc]">
                  MEMBER PASS · POBO ARENA
                </span>
                {account.authProvider === 'google' && (
                  <span className="pobo-mono text-[10px] uppercase tracking-[0.18em] px-2 py-0.5 border border-[#1d4d3d] bg-[#0e241d] text-[#34d399]">
                    GOOGLE VERIFIED
                  </span>
                )}
              </div>
              <h1 className="pobo-display pobo-scoreboard-code font-bold uppercase text-white">
                {account.name}
                <span className="text-[var(--pobo-accent)]">.</span>
              </h1>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="border border-[#262830] bg-[#16171b] px-4 py-2.5 text-center">
                <span className="pobo-mono text-[10px] uppercase tracking-[0.2em] text-[#8e909c] block">
                  {lang === 'en' ? 'ACTIVE PASSES' : 'TIKET AKTIF'}
                </span>
                <span className="pobo-display text-2xl font-bold text-white">
                  {joinedEvents.length}
                </span>
              </div>
              <div className="border border-[#262830] bg-[#16171b] px-4 py-2.5 text-center">
                <span className="pobo-mono text-[10px] uppercase tracking-[0.2em] text-[#8e909c] block">
                  {lang === 'en' ? 'ORDERS' : 'TRANSAKSI'}
                </span>
                <span className="pobo-display text-2xl font-bold text-[var(--pobo-accent)]">
                  {userTransactions.length}
                </span>
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#262830] divide-y lg:divide-y-0 lg:divide-x divide-[#262830]">
            <div className="py-3.5 pr-4">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                EMAIL
              </dt>
              <dd className="text-xs font-bold text-white mt-0.5 truncate">
                {account.email || '-'}
              </dd>
            </div>
            <div className="py-3.5 lg:px-5">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                WHATSAPP
              </dt>
              <dd className="text-xs font-bold text-white pobo-mono mt-0.5">{account.wa}</dd>
            </div>
            <div className="py-3.5 lg:px-5">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                POSISI
              </dt>
              <dd className="text-xs font-bold text-white pobo-mono mt-0.5">{account.position}</dd>
            </div>
            <div className="py-3.5 lg:pl-5">
              <dt className="pobo-mono text-[10px] uppercase tracking-[0.22em] text-[#8e909c]">
                DOMISILI
              </dt>
              <dd className="text-xs font-bold text-white mt-0.5 truncate">{account.address}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-10">
        {/* 2. POBO E-TICKET BOARDING PASSES */}
        <div className="space-y-4">
          <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex items-baseline justify-between gap-2">
            <h2 className="pobo-display text-2xl font-bold uppercase tracking-tight text-[var(--pobo-ink)]">
              {lang === 'en' ? 'My E-Tickets & Squads' : 'E-Ticket & Skuad Saya'} ({joinedEvents.length})
            </h2>
            {onOpenArchive && (
              <button
                type="button"
                onClick={onOpenArchive}
                className="pobo-mono text-xs font-bold uppercase tracking-wider text-[var(--pobo-accent-ink)] hover:underline underline-offset-4 cursor-pointer"
              >
                {copy.viewAllArchive}
              </button>
            )}
          </div>

          {pendingOrders.length > 0 && (
            <p className="pobo-subsurface p-3 text-xs text-[var(--pobo-warning)] border border-[var(--pobo-warning-border)]">
              {lang === 'en'
                ? `Payment pending: ${pendingOrders.join(', ')}. Your QR ticket appears here once paid.`
                : `Pembayaran menunggu: ${pendingOrders.join(', ')}. Tiket QR muncul di sini setelah lunas.`}
            </p>
          )}

          {joinedEvents.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {joinedEvents.map(evt => {
                const evtConfirmed = evt.confirmed ?? confirmed;
                const evtWaiting = evt.waiting ?? waiting;
                const evtTeams = evt.teams ?? teams;
                const isFootball =
                  !evt.category || evt.category === 'football' || evt.category === 'tournament';

                const ticket = memberTickets.find(t => t.eventId === evt.id && t.status !== 'cancelled');
                const isMe = (p: Player) =>
                  (ticket && p.id === `reg-${ticket.registrationId}`) ||
                  Boolean(account.email && p.email?.toLowerCase() === account.email.toLowerCase());
                const confirmedPlayer = evtConfirmed.find(isMe);
                const waitingIndex = evtWaiting.findIndex(isMe);
                const myTeam: Team | null = confirmedPlayer
                  ? (Object.values(evtTeams).find(
                      t =>
                        t.gk?.id === confirmedPlayer.id ||
                        t.outfield.some(p => p.id === confirmedPlayer.id)
                    ) ?? null)
                  : null;

                const ticketCode = ticket?.ticketCode || '';

                return (
                  <ScrollReveal key={evt.id} delay={0.04} className="h-full">
                    <div className="h-full pobo-card flex flex-col justify-between">
                      <div className="p-5 flex items-start justify-between gap-4">
                        <div className="space-y-2.5 min-w-0">
                          <span
                            className={`pobo-mono text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-0.5 inline-block border ${
                              evt.status === 'completed'
                                ? 'bg-[var(--pobo-surface)] text-[var(--pobo-ink-muted)] border-[var(--pobo-border)]'
                                : 'bg-[var(--pobo-success-soft)] text-[var(--pobo-success)] border-[var(--pobo-success-border)]'
                            }`}
                          >
                            {evt.status === 'completed'
                              ? copy.completedArchive
                              : lang === 'en'
                                ? 'Confirmed E-Ticket'
                                : 'E-Ticket Terkonfirmasi'}
                          </span>

                          <h3 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)] leading-snug">
                            {evt.title}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--pobo-ink-muted)] pobo-mono text-[11px]">
                            <span className="flex items-center gap-1.5">
                              <Calendar
                                className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]"
                                strokeWidth={1.75}
                              />
                              {evt.date}
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Clock
                                className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]"
                                strokeWidth={1.75}
                              />
                              {evt.time}
                            </span>
                            <span className="flex items-center gap-1.5">
                              <MapPin
                                className="w-3.5 h-3.5 text-[var(--pobo-accent)]"
                                strokeWidth={1.75}
                              />
                              <a
                                href={buildGoogleMapsUrl(evt)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-[var(--pobo-accent)] underline decoration-dotted"
                              >
                                {evt.venue}
                              </a>
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-center gap-1.5 shrink-0">
                          {ticket && (
                            <TicketQr
                              code={ticketCode}
                              memberName={account.name}
                              memberPhone={account.wa}
                              eventTitle={evt.title}
                              eventDate={evt.date}
                              eventTime={evt.time}
                              venue={evt.venue}
                              positionLabel={confirmedPlayer?.position || account.position}
                              checkedInAt={ticket.checkedInAt}
                              expired={evt.status === 'completed' || evt.status === 'closed'}
                              showDownloadButton
                              onDownloaded={() => onNotify('success', 'Tiket QR berhasil diunduh untuk akses offline.', 'Download QR')}
                            />
                          )}
                          {ticket && <button
                            type="button"
                            onClick={() => handleCopyTicket(ticketCode)}
                            className="bg-[var(--pobo-surface)] hover:border-[var(--pobo-border-strong)] border border-[var(--pobo-border)] px-2 py-1 pobo-mono text-[10px] font-bold text-[var(--pobo-ink)] flex items-center gap-1 cursor-pointer"
                            title={copy.copyLink}
                          >
                            <span>{ticketCode}</span>
                            {copiedCode === ticketCode ? (
                              <Check className="w-3 h-3 text-[var(--pobo-ink)]" strokeWidth={1.75} />
                            ) : (
                              <Copy
                                className="w-3 h-3 text-[var(--pobo-ink-muted)]"
                                strokeWidth={1.75}
                              />
                            )}
                          </button>}
                        </div>
                      </div>

                      {isFootball && (
                        <div className="mx-5 mb-4 pobo-subsurface p-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <span className="pobo-mono text-[10px] uppercase tracking-[0.15em] text-[var(--pobo-ink-muted)] block">
                              {lang === 'en' ? 'YOUR TEAM' : 'TIM KAMU'}
                            </span>
                            <span className="font-bold text-[var(--pobo-ink)]">
                              {myTeam
                                ? myTeam.name
                                : lang === 'en'
                                  ? 'Pending squad draw'
                                  : 'Menunggu pembagian tim'}
                            </span>
                          </div>
                          {myTeam && (
                            <div className="text-right">
                              <span className="pobo-mono text-[10px] uppercase tracking-[0.15em] text-[var(--pobo-ink-muted)] block">
                                {lang === 'en' ? 'CAPTAIN' : 'KAPTEN'}
                              </span>
                              <span className="text-[var(--pobo-ink)] font-semibold">
                                {myTeam.captain}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Dashed Tear-Line Ticket Footer */}
                      <div className="pobo-tear-line px-5 py-3.5 bg-[var(--pobo-surface)] flex items-center justify-between gap-2">
                        <span className="pobo-mono text-[11px] text-[var(--pobo-ink-muted)] font-semibold uppercase">
                          {lang === 'en' ? 'POS' : 'POSISI'}:{' '}
                          {confirmedPlayer?.position || account.position}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleOpenDetail(evt)}
                          className="bg-[#0d0d0f] hover:bg-[#23252d] text-white font-bold px-3.5 py-2 text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{copy.ctaEventDetailShort}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#b4b4bc]" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          ) : (
            <div className="pobo-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="pobo-display text-base font-bold uppercase text-[var(--pobo-ink)]">
                  {lang === 'en' ? 'Your member account is active' : 'Akun member kamu sudah aktif'}
                </p>
                <p className="text-xs text-[var(--pobo-ink-muted)]">
                  {lang === 'en'
                    ? 'You have no active event tickets yet. Choose an upcoming event below to reserve your spot.'
                    : 'Kamu belum memiliki tiket event aktif. Pilih salah satu event di bawah atau kembali ke halaman utama untuk mendaftar.'}
                </p>
              </div>
              {onOpenHome && (
                <button
                  type="button"
                  onClick={onOpenHome}
                  className="bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold px-4 py-2.5 text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer"
                >
                  {copy.breadcrumbEvent}
                </button>
              )}
            </div>
          )}
        </div>

        {/* 3. EVENT TERSEDIA LAINNYA */}
        {openEvents.length > 0 && (
          <div className="space-y-4">
            <div className="border-t-[3px] border-[var(--pobo-border-strong)] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="pobo-display text-2xl font-bold uppercase tracking-tight text-[var(--pobo-ink)]">
                  {lang === 'en' ? 'Available Events' : 'Event Tersedia'} ({openEvents.length})
                </h2>
                <p className="text-xs text-[var(--pobo-ink-muted)]">
                  {lang === 'en'
                    ? 'Instant checkout with your saved profile.'
                    : 'Daftar langsung dengan akun kamu tanpa perlu mengisi ulang profil.'}
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label className="pobo-mono text-[11px] uppercase text-[var(--pobo-ink-muted)] font-semibold">
                  {lang === 'en' ? 'POSITION:' : 'POSISI:'}
                </label>
                <select
                  value={selectedPosition}
                  onChange={e => setSelectedPosition(e.target.value as Position)}
                  className="pobo-input px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <option value="FORWARD">Forward</option>
                  <option value="MIDFIELD">Midfielder</option>
                  <option value="BACK">Defender</option>
                  <option value="GK">GK</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {openEvents.map(evt => {
                const evtQuota = getTotalCapacity(evt);
                const evtJoined = (evt.confirmed || []).length;
                const isWorkshop = evt.category === 'workshop' || evt.category === 'community';

                return (
                  <ScrollReveal key={evt.id} delay={0.04} className="h-full">
                    <div className="h-full pobo-card flex flex-col justify-between">
                      <div className="p-5 space-y-2.5">
                        <div className="flex items-center justify-between pobo-mono text-[11px]">
                          <span className="font-bold text-[var(--pobo-ink-muted)] uppercase tracking-wider">
                            {isWorkshop ? 'Workshop' : 'Matchday'}
                          </span>
                          <span className="font-bold text-[var(--pobo-accent-ink)]">
                            {formatEventPrice(evt.price, evt.country || activeCountry)}
                          </span>
                        </div>
                        <h3 className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)] leading-snug">
                          {evt.title}
                        </h3>
                        <div className="text-xs text-[var(--pobo-ink-muted)] space-y-1 pobo-mono text-[11px]">
                          <div>
                            {evt.date} · {evt.time}
                          </div>
                          <div className="truncate">{evt.venue}</div>
                        </div>
                      </div>

                      <div className="pobo-tear-line px-5 py-3.5 bg-[var(--pobo-surface)] flex items-center justify-between gap-2">
                        <span className="pobo-mono text-[11px] font-semibold text-[var(--pobo-ink-muted)]">
                          {evtJoined}/{evtQuota}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(evt)}
                            className="bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] border border-[var(--pobo-border)] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            {copy.ctaEventDetailShort}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartJoinPayment(evt)}
                            className="bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold px-3.5 py-1.5 text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5 text-white" strokeWidth={1.75} />
                            <span>{copy.buyTicket}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. RIWAYAT TRANSAKSI (MANIFEST TABLE) */}
        {userTransactions.length > 0 && (
          <ScrollReveal>
            <div className="pobo-card">
              <div className="px-5 py-4 border-b border-[var(--pobo-border)] flex items-baseline justify-between">
                <h2 className="pobo-display text-xl font-bold uppercase text-[var(--pobo-ink)]">
                  {lang === 'en' ? 'Payment Receipts' : 'Riwayat Pembayaran'}
                </h2>
                <span className="pobo-mono text-xs text-[var(--pobo-accent-ink)]">
                  {userTransactions.length} ITEM
                </span>
              </div>
              <div className="divide-y divide-[var(--pobo-border)]">
                {userTransactions.map(tx => (
                  <div
                    key={tx.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-[var(--pobo-surface)] transition"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--pobo-ink)] truncate">
                        {tx.eventTitle}
                      </div>
                      <div className="pobo-mono text-[11px] text-[var(--pobo-ink-muted)] mt-0.5">
                        {tx.orderId} · {tx.method} · {tx.createdAt}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <div className="pobo-mono font-bold text-[var(--pobo-ink)]">
                        {formatEventPrice(tx.amount, tx.country || activeCountry)}
                      </div>
                      <span className="pobo-mono text-[10px] font-bold uppercase px-2 py-0.5 bg-[var(--pobo-success-soft)] text-[var(--pobo-success)] border border-[var(--pobo-success-border)] inline-block">
                        {tx.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        )}
      </div>

      {pendingJoinPayment && (
        <MidtransModal
          player={{
            name: account.name,
            email: account.email,
            year: account.year,
            position: pendingJoinPayment.position,
            wa: account.wa,
            address: account.address,
            paidAmount: pendingJoinPayment.event.price || 50000,
          }}
          amount={pendingJoinPayment.event.price || 50000}
          eventId={pendingJoinPayment.event.id}
          eventTitle={pendingJoinPayment.event.title}
          event={pendingJoinPayment.event}
          isWaitlist={false}
          country={pendingJoinPayment.event.country || activeCountry}
          lang={lang}
          initialPosition={pendingJoinPayment.position}
          allowPositionSelect={true}
          isNonFootball={
            pendingJoinPayment.event.category === 'workshop' ||
            pendingJoinPayment.event.category === 'community'
          }
          onSuccess={({ orderId, paidAmount, method, position, isWaitlist }) => {
            if (onJoinEvent) {
              onJoinEvent(pendingJoinPayment.event, {
                orderId,
                paidAmount,
                method,
                position: position || pendingJoinPayment.position,
                isWaitlist,
              });
            }
            setPendingJoinPayment(null);
          }}
          onClose={() => setPendingJoinPayment(null)}
        />
      )}
    </div>
  );
};
