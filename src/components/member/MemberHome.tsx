'use client';

import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  MapPin,
  RefreshCw,
  ScanFace,
  Shield,
  Star,
  Ticket,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { FEATURES } from '@/lib/features';
import { useLeaderboard } from '@/lib/useLeaderboard';
import { getTotalCapacity, isEventCompletelyFull, isSeminarEvent, isTeamTournament, POSITION_LABEL } from '@/lib/capacity';
import { formatEventPrice } from '@/lib/i18n';
import { buildGoogleMapsUrl } from '@/lib/maps';
import { createEmptyTeams, getAutoEventBannerUrl } from '@/data/initialData';
import { matchMemberPhotos, type MatchedPhoto } from '@/lib/faceMatcher';
import { ALL_TEAM_KEYS, type MatchdayEvent, type TicketInfo } from '@/types';
import { AvatarWithLightbox } from '../AvatarLightbox';
import { TicketQr } from '../TicketQr';
import { AvatarPicker, ProfileEditor } from './ProfileEditor';
import { MemberIdCard } from './MemberIdCard';
import { TEAM_HEX } from '../admin/EventTeams';

// Hidden by default so AI face auto-sort & points/loyalty can be offered as premium upgrades later.
const ENABLE_AI_FACE_SORT = FEATURES.aiFaceSort;

type Tab = 'profile' | 'tickets' | 'events' | 'rank' | 'photos';
const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'profile', label: 'Profil', icon: User },
  { key: 'tickets', label: 'Tiket', icon: Ticket },
  { key: 'events', label: 'Event', icon: CalendarDays },
  { key: 'rank', label: 'Peringkat', icon: Trophy },
  { key: 'photos', label: 'Arsip', icon: ImageIcon },
];
const VISIBLE_TABS = TABS.filter(t => FEATURES.pointsSystem || t.key !== 'rank');

const card = 'bg-white border border-zinc-200 rounded-2xl';
const MEMBER_TAB_KEY = 'pobo_member_tab_v1';
const MEMBER_PHOTO_EVENT_KEY = 'pobo_member_photo_event_v1';
const VALID_MEMBER_TABS = new Set<Tab>(VISIBLE_TABS.map(t => t.key));
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function syncMemberUrl(nextTab: Tab, nextPhotoEvent: 'all' | string) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', nextTab);
    if (nextTab === 'photos' && nextPhotoEvent !== 'all') {
      url.searchParams.set('photoEvent', nextPhotoEvent);
    } else {
      url.searchParams.delete('photoEvent');
    }
    window.history.replaceState(null, '', url.toString());
  } catch {
    // ignore
  }
}

interface MemberPhotoItem {
  url: string;
  title: string;
  eventId: string;
  eventDate: string;
  venue: string;
  confidence?: number;
}

function teamOf(evt: MatchdayEvent | undefined, ticket: TicketInfo) {
  if (!evt?.teams) return null;
  const teams = { ...createEmptyTeams(), ...evt.teams };
  const pid = `reg-${ticket.registrationId}`;
  const key = ALL_TEAM_KEYS.find(k => teams[k].gk?.id === pid || teams[k].outfield.some(p => p.id === pid));
  return key ? teams[key] : null;
}

/** Member home, layout F: player card, tickets, events, ranking, and checked-in photo gallery. */
export const MemberHome: React.FC = () => {
  const { currentUserAccount: me, memberTickets, pendingOrders, memberStats, state, triggerEventJoin, openEventDetail, refreshMember, refreshEvents, applyMemberState, showToast } = usePoboApp();
  const { rows: board } = useLeaderboard(FEATURES.pointsSystem);
  const [tab, setTab] = useState<Tab>('profile');
  const [selectedPhotoEventId, setSelectedPhotoEventId] = useState<'all' | string>('all');
  const [photoFilter, setPhotoFilter] = useState<'all' | 'mine'>('all');
  const [aiMatching, setAiMatching] = useState(false);
  const [aiProgress, setAiProgress] = useState('');
  const [aiMatches, setAiMatches] = useState<MatchedPhoto[] | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [photoLightboxIndex, setPhotoLightboxIndex] = useState<number | null>(null);
  const [checkingPay, setCheckingPay] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  useIsomorphicLayoutEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const rawUrlTab = sp.get('tab');
      const fromUrl = (rawUrlTab === 'archive' ? 'photos' : rawUrlTab) as Tab | null;
      const fromStorage = sessionStorage.getItem(MEMBER_TAB_KEY) as Tab | null;
      const restoredTab =
        (fromUrl && VALID_MEMBER_TABS.has(fromUrl) ? fromUrl : null) ||
        (fromStorage && VALID_MEMBER_TABS.has(fromStorage) ? fromStorage : null);
      if (restoredTab) {
        setTab(restoredTab);
      }

      const photoUrl = sp.get('photoEvent');
      const photoStorage = sessionStorage.getItem(MEMBER_PHOTO_EVENT_KEY);
      const restoredPhotoEvent = photoUrl || photoStorage;
      if (restoredPhotoEvent) {
        setSelectedPhotoEventId(restoredPhotoEvent);
      }
    } catch {
      // ignore
    }
  }, []);

  const changeTab = (next: Tab) => {
    setTab(next);
    try {
      sessionStorage.setItem(MEMBER_TAB_KEY, next);
    } catch {
      // ignore
    }
    syncMemberUrl(next, selectedPhotoEventId);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
  };

  const changePhotoEvent = (next: 'all' | string) => {
    setSelectedPhotoEventId(next);
    setPhotoLightboxIndex(null);
    try {
      sessionStorage.setItem(MEMBER_PHOTO_EVENT_KEY, next);
    } catch {
      // ignore
    }
    syncMemberUrl(tab, next);
  };

  const events = useMemo(() => new Map(state.eventsList.map(e => [e.id, e])), [state.eventsList]);
  const tickets = useMemo(() => memberTickets.filter(t => t.status !== 'cancelled'), [memberTickets]);
  const checkedInTickets = useMemo(() => tickets.filter(t => Boolean(t.checkedInAt)), [tickets]);

  // Build deduplicated list of events where the member has already checked in at the venue.
  const checkedInPhotoEvents = useMemo(() => {
    const map = new Map<
      string,
      {
        eventId: string;
        title: string;
        date: string;
        venue: string;
        driveFolderUrl?: string;
        photos: MemberPhotoItem[];
      }
    >();
    for (const t of checkedInTickets) {
      if (map.has(t.eventId)) continue;
      const evt = events.get(t.eventId);
      const urls = Array.from(new Set(evt?.galleryUrls || []));
      map.set(t.eventId, {
        eventId: t.eventId,
        title: evt?.title || t.eventTitle,
        date: evt?.date || t.eventDate,
        venue: evt?.venue || t.venue,
        driveFolderUrl: evt?.driveFolderUrl,
        photos: urls.map(url => ({
          url,
          title: evt?.title || t.eventTitle,
          eventId: t.eventId,
          eventDate: evt?.date || t.eventDate,
          venue: evt?.venue || t.venue,
        })),
      });
    }
    return Array.from(map.values());
  }, [checkedInTickets, events]);

  const allCheckedInPhotos = useMemo(() => {
    const seen = new Set<string>();
    const list: MemberPhotoItem[] = [];
    for (const group of checkedInPhotoEvents) {
      for (const p of group.photos) {
        if (seen.has(p.url)) continue;
        seen.add(p.url);
        list.push(p);
      }
    }
    return list;
  }, [checkedInPhotoEvents]);

  const scopedPhotos = useMemo(() => {
    if (selectedPhotoEventId === 'all') return allCheckedInPhotos;
    return checkedInPhotoEvents.find(g => g.eventId === selectedPhotoEventId)?.photos || [];
  }, [selectedPhotoEventId, allCheckedInPhotos, checkedInPhotoEvents]);

  const displayedPhotos: MemberPhotoItem[] = useMemo(() => {
    if (ENABLE_AI_FACE_SORT && photoFilter === 'mine') {
      return (aiMatches || []).map(m => {
        const meta = scopedPhotos.find(sp => sp.url === m.url);
        return {
          url: m.url,
          title: meta?.title || m.title,
          eventId: meta?.eventId || '',
          eventDate: meta?.eventDate || '',
          venue: meta?.venue || '',
          confidence: m.confidence,
        };
      });
    }
    return scopedPhotos;
  }, [photoFilter, aiMatches, scopedPhotos]);

  const needsLiveRefresh =
    pendingOrders.length > 0 ||
    tickets.some(t => !t.checkedInAt && events.get(t.eventId)?.status !== 'completed' && events.get(t.eventId)?.status !== 'closed');

  // Auto-refresh member tickets/orders so QR expires dynamically after gate check-in and pending orders clear cleanly.
  useEffect(() => {
    if (!me || !needsLiveRefresh) return;
    const id = setInterval(() => {
      void refreshMember();
    }, 12000);
    return () => clearInterval(id);
  }, [me, needsLiveRefresh, refreshMember]);

  if (!me) return null;

  const upcoming = tickets.find(t => events.get(t.eventId)?.status !== 'completed');
  // Automatically hides events whose slots are completely full; reappears automatically when admin adds slots.
  const openEvents = state.eventsList.filter(
    e => e.status === 'open' && !tickets.some(t => t.eventId === e.id) && !isEventCompletelyFull(e)
  );
  const completedArchiveEvents = state.eventsList.filter(e => e.status === 'completed');
  const s = memberStats;
  const initials = me.name.split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');

  const driveLinks = (selectedPhotoEventId === 'all'
    ? checkedInPhotoEvents
    : checkedInPhotoEvents.filter(g => g.eventId === selectedPhotoEventId)
  ).filter(g => Boolean(g.driveFolderUrl));

  const runAiFaceSort = async () => {
    if (!ENABLE_AI_FACE_SORT) return;
    if (!me.avatarUrl) {
      showToast('warning', 'Upload foto profil wajah terlebih dahulu.', 'Foto Wajah Wajib');
      return;
    }
    if (scopedPhotos.length === 0) {
      showToast('info', 'Belum ada foto dokumentasi pada pilihan event ini.', 'Galeri Kosong');
      return;
    }
    setAiMatching(true);
    setAiError(null);
    setPhotoFilter('mine');
    try {
      const results = await matchMemberPhotos(me.avatarUrl, scopedPhotos, setAiProgress);
      setAiMatches(results);
      showToast(
        results.length > 0 ? 'success' : 'info',
        results.length > 0
          ? `Ditemukan ${results.length} foto yang cocok dengan wajahmu.`
          : 'Belum ada wajah yang cocok pada foto yang tersedia.',
        'Sortir Selesai'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menjalankan pencocokan wajah.';
      setAiError(msg);
      showToast('error', msg, 'Gagal');
    } finally {
      setAiMatching(false);
      setAiProgress('');
    }
  };

  const TicketCard = ({ t, compact = false }: { t: TicketInfo; compact?: boolean }) => {
    const evt = events.get(t.eventId);
    const team = teamOf(evt, t);
    const isSeminar = evt ? isSeminarEvent(evt) : false;
    const evtClosed = evt?.status === 'completed' || evt?.status === 'closed';
    const evtCountry = evt?.country || 'id';
    const mapHref = buildGoogleMapsUrl({
      venue: evt?.venue || t.venue,
      venueAddress: evt?.venueAddress,
      venueLat: evt?.venueLat,
      venueLng: evt?.venueLng,
      venueMapUrl: evt?.venueMapUrl || t.venueMapUrl,
    });
    const inviteUrl =
      t.teamInviteCode && typeof window !== 'undefined'
        ? `${window.location.origin}/${evtCountry}/events/${t.eventId}?invite=${t.teamInviteCode}`
        : null;

    return (
      <div className={`${card} p-4 flex ${compact ? 'gap-3.5 items-start' : 'flex-col sm:flex-row gap-4 items-center sm:items-start'}`}>
        <TicketQr
          code={t.ticketCode}
          memberName={me.name}
          memberPhone={me.wa}
          eventTitle={t.eventTitle}
          eventDate={t.eventDate}
          eventTime={t.eventTime}
          venue={t.venue}
          positionLabel={isSeminar ? 'Peserta' : POSITION_LABEL[t.position]}
          checkedInAt={t.checkedInAt}
          expired={evtClosed}
          size={compact ? 72 : 112}
          showDownloadButton={!compact}
          onDownloaded={() => showToast('success', 'QR tiket berhasil diunduh untuk dipakai saat offline.', 'Download QR')}
        />
        <div className="min-w-0 w-full flex-1 space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            {t.checkedInAt ? (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-[var(--pobo-accent-cta)]">QR Expired · Sudah Check-in</span>
            ) : evtClosed ? (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-200 text-zinc-700">QR Expired · Selesai</span>
            ) : (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">Tiket aktif</span>
            )}
            {t.isTeamCaptain && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-800">Captain</span>
            )}
          </div>
          <h3 className="font-bold text-zinc-900 leading-snug">{t.eventTitle}</h3>
          <div className="text-xs text-zinc-500 space-y-0.5">
            <div className="flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 shrink-0" /> {t.eventDate}</div>
            <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 shrink-0" /> {t.eventTime}</div>
            {!compact && (
              mapHref ? (
                <a
                  href={mapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-zinc-700 hover:text-[var(--pobo-accent)] underline decoration-dotted underline-offset-2"
                >
                  <MapPin className="w-3.5 h-3.5 text-[var(--pobo-accent)] shrink-0" />
                  <span>{t.venue}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ) : (
                <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 shrink-0" /> {t.venue}</div>
              )
            )}
          </div>
          {(t.teamName || team) && (
            <div className="text-xs flex items-center gap-1.5 pt-1">
              {team && <span className="w-2.5 h-2.5 rounded-full" style={{ background: TEAM_HEX[team.color] }} />}
              Tim <b>{t.teamName || team?.name}</b>
              {team?.captain && team.captain !== 'Not Assigned' ? <span className="text-zinc-500">· Kapten {team.captain}</span> : null}
            </div>
          )}
          {!compact && (
            <div className="font-mono text-[11px] text-zinc-400">
              {t.ticketCode} · {isSeminar ? 'Peserta · Absensi QR' : POSITION_LABEL[t.position]}
            </div>
          )}
          <div className="pt-1.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openEventDetail(t.eventId, evtCountry)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 border border-zinc-200 hover:border-zinc-400 text-zinc-800 rounded-lg cursor-pointer"
            >
              <span>Detail Event</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            {!compact && inviteUrl && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(inviteUrl);
                  showToast('success', 'Link invite tim berhasil disalin!', 'Invite Tim');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 bg-zinc-900 text-white rounded-lg cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Salin Link Invite ({t.teamInviteCode})
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const RankList = ({ limit }: { limit?: number }) => {
    if (!board) return <p className="text-sm text-zinc-500 p-4">Memuat…</p>;
    if (!board.length) return <p className="text-sm text-zinc-500 p-4">Peringkat muncul setelah event pertama selesai.</p>;
    const top = limit ? board.slice(0, limit) : board;
    const mine = board.find(r => `mem-${r.memberId}` === me.id);
    const rows = mine && !top.includes(mine) ? [...top, mine] : top;
    return (
      <ol className="divide-y divide-zinc-100">
        {rows.map(r => {
          const isMe = `mem-${r.memberId}` === me.id;
          return (
            <li key={r.memberId} className={`flex items-center gap-3 px-4 py-2.5 text-sm ${isMe ? 'bg-red-50' : ''}`}>
              <span className={`w-7 text-center font-bold ${r.rank <= 3 ? 'text-[var(--pobo-accent)]' : 'text-zinc-400'}`}>{r.rank}</span>
              <AvatarWithLightbox name={r.name} src={r.avatarUrl} size={28} />
              <span className="flex-1 truncate">{isMe ? <b>Kamu</b> : r.name} <span className="text-xs text-zinc-400">{POSITION_LABEL[r.position]}</span></span>
              <span className="text-xs text-zinc-500 hidden sm:inline">{r.goals} gol · {r.attended} hadir</span>
              <span className={`font-bold ${isMe ? 'text-[var(--pobo-accent)]' : 'text-zinc-900'}`}>{r.points}</span>
            </li>
          );
        })}
      </ol>
    );
  };

  const activePhotoModal = photoLightboxIndex !== null ? displayedPhotos[photoLightboxIndex] : null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-28 space-y-5">
      {/* Desktop tabs */}
      <nav className="hidden sm:flex gap-1 bg-zinc-100 p-1 rounded-xl" aria-label="Menu member">
        {VISIBLE_TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => changeTab(key)}
            aria-current={tab === key ? 'page' : undefined}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm cursor-pointer ${tab === key ? 'bg-white shadow-sm font-semibold text-zinc-900' : 'text-zinc-600'}`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </nav>

      {tab === 'profile' && (
        <>
          <section className="rounded-2xl overflow-hidden text-white p-5 sm:p-6 relative" style={{ background: 'linear-gradient(155deg,#09090b 55%,#7f1d1d)' }}>
            <div className="flex justify-between items-start">
              <span className="font-extrabold tracking-tight">POBO<span className="text-[var(--pobo-accent)]">.</span></span>
              {FEATURES.pointsSystem && s && <span className="text-xs font-bold px-3 py-1 rounded-full bg-[var(--pobo-accent)]">#{s.rank} Peringkat</span>}
            </div>
            <div className="flex items-center gap-4 mt-5">
              <AvatarPicker key={me.avatarUrl || 'none'} me={me} initials={initials} />
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-extrabold truncate">{me.name}</h1>
                {me.memberCode && (
                  <p className="pobo-mono text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    {me.memberCode}
                    {me.verifiedAt && <BadgeCheck className="w-3.5 h-3.5 text-emerald-400" aria-label="Terverifikasi" />}
                  </p>
                )}
                <p className="text-sm text-zinc-400">
                  {POSITION_LABEL[me.position]} · {me.address || '—'} {me.shirtSize ? `· Size ${me.shirtSize}` : ''} · {s?.events ?? tickets.length} event
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Ketuk foto profil untuk memperbesar · Ikon kamera untuk mengganti</p>
              </div>
            </div>
            <dl className="grid grid-cols-4 gap-2 mt-6 text-center">
              {(FEATURES.pointsSystem
                ? [
                    ['Poin', s?.points ?? 0],
                    ['Gol', s?.goals ?? 0],
                    ['Assist', s?.assists ?? 0],
                    [me.position === 'GK' ? 'Clean sh.' : 'Menang', me.position === 'GK' ? s?.cleanSheets ?? 0 : s?.wins ?? 0],
                  ]
                : [
                    ['Event', tickets.length],
                    ['Hadir', checkedInTickets.length],
                    ['Gol', s?.goals ?? 0],
                    ['Assist', s?.assists ?? 0],
                  ]
              ).map(([label, value]) => (
                <div key={String(label)}>
                  <dd className="text-2xl sm:text-3xl font-extrabold">{value}</dd>
                  <dt className="text-[11px] text-zinc-400 uppercase tracking-wider">{label}</dt>
                </div>
              ))}
            </dl>
            {FEATURES.pointsSystem && (
              <div className="flex flex-wrap gap-2 mt-5">
                {(s?.mvps ?? 0) > 0 && <Badge icon={Star}>MVP ×{s!.mvps}</Badge>}
                {(s?.streak ?? 0) >= 3 && <Badge icon={Award}>{s!.streak}× hadir beruntun</Badge>}
                {(s?.cleanSheets ?? 0) >= 3 && <Badge icon={Shield}>Tembok ({s!.cleanSheets} clean sheet)</Badge>}
                {(s?.attended ?? 0) >= 10 && <Badge icon={Trophy}>Veteran 10+ event</Badge>}
                {!s?.mvps && (s?.streak ?? 0) < 3 && <span className="text-xs text-zinc-400">Hadir 3× berturut-turut untuk lencana pertamamu.</span>}
              </div>
            )}
          </section>

          <MemberIdCard me={me} />

          <ProfileEditor key={me.id} me={me} />

          {pendingOrders.length > 0 && (
            <div className="text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 space-y-3">
              <div className="space-y-1">
                <p className="font-semibold">Pembayaran menunggu konfirmasi ({pendingOrders.length})</p>
                <p className="text-xs text-amber-800">
                  Tiket otomatis aktif setelah pembayaran lunas di Midtrans. Tekan tombol di bawah untuk mengecek status terbaru atau batalkan order yang tidak dilanjutkan.
                </p>
              </div>
              <ul className="space-y-1.5">
                {pendingOrders.map(orderId => (
                  <li key={orderId} className="flex flex-wrap items-center justify-between gap-2 bg-white/80 border border-amber-200/80 rounded-lg px-3 py-2 text-xs">
                    <span className="font-mono font-bold text-amber-950 break-all">{orderId}</span>
                    <button
                      type="button"
                      disabled={cancellingOrderId === orderId || checkingPay}
                      onClick={async () => {
                        setCancellingOrderId(orderId);
                        try {
                          const res = await fetch('/api/payments/confirm', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'cancel', orderId }),
                          });
                          const data = await res.json().catch(() => null);
                          if (!res.ok || !data?.ok) {
                            showToast('error', data?.error || 'Gagal membatalkan order.', 'Pembayaran');
                            return;
                          }
                          if (data.member) applyMemberState(data.member);
                          showToast('info', `Order ${orderId} dibatalkan.`, 'Order Dibatalkan');
                        } catch {
                          showToast('error', 'Gagal menghubungi server.', 'Pembayaran');
                        } finally {
                          setCancellingOrderId(null);
                        }
                      }}
                      className="text-[11px] font-semibold text-amber-900 hover:text-red-700 underline disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {cancellingOrderId === orderId ? 'Membatalkan…' : 'Batalkan'}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={checkingPay}
                onClick={async () => {
                  setCheckingPay(true);
                  try {
                    const res = await fetch('/api/payments/confirm', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ orderIds: pendingOrders }),
                    });
                    const data = await res.json().catch(() => null);
                    if (!res.ok || !data?.ok) {
                      showToast('error', data?.error || 'Gagal memeriksa status ke Midtrans.', 'Cek Pembayaran');
                      return;
                    }
                    if (data.member) applyMemberState(data.member);
                    await refreshEvents(true);
                    const results = (data.results || []) as { orderId: string; status: string }[];
                    const paidCount = results.filter(r => r.status === 'PAID').length;
                    const failedCount = results.filter(r => r.status === 'FAILED').length;
                    if (paidCount > 0) {
                      showToast('success', `${paidCount} pembayaran berhasil terkonfirmasi lunas! Tiket QR kamu sudah aktif.`, 'Pembayaran Lunas');
                    } else if (failedCount > 0) {
                      showToast('info', `${failedCount} order kadaluarsa/gagal telah dibersihkan.`, 'Status Diperbarui');
                    } else {
                      showToast('info', 'Pembayaran masih berstatus menunggu di Midtrans. Jika tidak jadi bayar, kamu bisa klik "Batalkan".', 'Masih Menunggu');
                    }
                  } catch {
                    showToast('error', 'Koneksi gagal saat memeriksa status pembayaran.', 'Cek Pembayaran');
                  } finally {
                    setCheckingPay(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 bg-amber-900 hover:bg-amber-950 disabled:opacity-60 text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingPay ? 'animate-spin' : ''}`} />
                {checkingPay ? 'Memeriksa Midtrans…' : 'Cek Status Bayar'}
              </button>
            </div>
          )}

          <section>
            <h2 className="font-bold text-zinc-900 mb-2">Tiket berikutnya</h2>
            {upcoming ? <TicketCard t={upcoming} compact /> : (
              <div className={`${card} p-4 text-sm text-zinc-500 flex justify-between items-center`}>
                Belum ada tiket.
                <button type="button" onClick={() => changeTab('events')} className="text-[var(--pobo-accent)] font-semibold cursor-pointer">Cari event →</button>
              </div>
            )}
          </section>

          {FEATURES.pointsSystem && (
            <section className={card}>
              <div className="flex justify-between items-center px-4 pt-4 pb-2">
                <h2 className="font-bold text-zinc-900">Leaderboard</h2>
                <button type="button" onClick={() => changeTab('rank')} className="text-sm text-[var(--pobo-accent)] font-semibold cursor-pointer">Lihat semua</button>
              </div>
              <RankList limit={3} />
            </section>
          )}
        </>
      )}

      {tab === 'tickets' && (
        <section className="space-y-3">
          <h1 className="text-xl font-bold">Tiket saya ({tickets.length})</h1>
          <p className="text-sm text-zinc-500">Ketuk QR untuk memperbesar atau klik &quot;Download QR&quot; untuk menyimpan tiket offline. QR otomatis expired setelah scan.</p>
          {tickets.length === 0 ? <p className={`${card} p-4 text-sm text-zinc-500`}>Belum ada tiket.</p> : tickets.map(t => <TicketCard key={t.registrationId} t={t} />)}
        </section>
      )}

      {tab === 'events' && (
        <section className="space-y-3">
          <h1 className="text-xl font-bold">Event dibuka</h1>
          {openEvents.length === 0 && <p className={`${card} p-4 text-sm text-zinc-500`}>Belum ada event baru dengan slot tersedia. Jika panitia menambah slot, event akan otomatis muncul di sini!</p>}
          {openEvents.map(e => {
            const isTournament = isTeamTournament(e);
            const filled = isTournament ? (e.registeredTeams || []).length : (e.confirmed || []).length;
            const cap = isTournament ? (e.maxTeams || 4) : getTotalCapacity(e);
            const gmaps = buildGoogleMapsUrl(e);
            return (
              <div key={e.id} className={`${card} p-4 flex flex-wrap gap-3 items-center`}>
                <div className="flex-1 min-w-[200px]">
                  <h3 className="font-bold text-zinc-900">{e.title}</h3>
                  <p className="text-xs text-zinc-500">{e.date} · {e.time}</p>
                  {gmaps ? (
                    <a
                      href={gmaps}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:text-[var(--pobo-accent)] underline decoration-dotted mt-0.5"
                    >
                      <MapPin className="w-3 h-3 text-[var(--pobo-accent)]" /> {e.venue} <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <p className="text-xs text-zinc-500">{e.venue}</p>
                  )}
                  <div className="mt-2 h-1.5 bg-zinc-100 rounded-full overflow-hidden max-w-xs"><div className="h-full bg-[var(--pobo-accent)]" style={{ width: `${cap ? Math.min(100, (filled / cap) * 100) : 0}%` }} /></div>
                  <p className="text-xs text-zinc-500 mt-1">
                    {filled}/{cap} {isTournament ? 'tim' : 'slot'} · {formatEventPrice(e.price, e.country || 'id')} {isTournament ? '/ tim' : ''}
                  </p>
                </div>
                <button type="button" onClick={() => triggerEventJoin(e)} className="min-h-[44px] px-5 rounded-xl bg-[var(--pobo-accent)] hover:bg-[var(--pobo-accent-cta)] text-white font-semibold text-sm cursor-pointer">
                  {isTournament ? 'Daftarkan / Gabung Tim' : 'Daftar'}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {FEATURES.pointsSystem && tab === 'rank' && (
        <section className={card}>
          <h1 className="text-xl font-bold px-4 pt-4 pb-2">Peringkat pemain</h1>
          <RankList />
        </section>
      )}

      {tab === 'photos' && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold">Arsip &amp; Dokumentasi Foto ({displayedPhotos.length})</h1>
              <p className="text-xs text-zinc-500">
                Arsip foto dari event yang sudah kamu ikuti &amp; check-in di lokasi, serta riwayat event selesai. Klik foto untuk lihat detail &amp; unduh.
              </p>
            </div>
            {ENABLE_AI_FACE_SORT && (
              <button
                type="button"
                onClick={() => void runAiFaceSort()}
                disabled={aiMatching || scopedPhotos.length === 0}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--pobo-accent)] hover:bg-[var(--pobo-accent-cta)] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <ScanFace className="w-4 h-4" />
                {aiMatching ? aiProgress || 'Memindai wajah…' : 'Cari Foto Wajah Saya'}
              </button>
            )}
          </div>

          {checkedInPhotoEvents.length === 0 ? (
            <div className={`${card} p-6 text-center space-y-2`}>
              <Lock className="w-7 h-7 text-zinc-400 mx-auto" strokeWidth={1.75} />
              <h2 className="font-bold text-zinc-900 text-sm">Galeri Foto Terkunci</h2>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                {tickets.length > 0
                  ? 'Foto dokumentasi event baru terbuka setelah tiket QR kamu berhasil discan check-in oleh panitia di lokasi acara.'
                  : 'Daftar event dan lakukan check-in QR di lokasi acara untuk melihat & mengunduh dokumentasi foto event.'}
              </p>
            </div>
          ) : (
            <>
              {/* Filter Pilihan: All Foto (Semua Event Checked-In) vs Pilih Per Event */}
              <div className={`${card} p-3 space-y-2.5`}>
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Filter Galeri Event (Sudah Check-in)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => changePhotoEvent('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      selectedPhotoEventId === 'all'
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                    }`}
                  >
                    All Foto ({allCheckedInPhotos.length})
                  </button>
                  {checkedInPhotoEvents.map(g => (
                    <button
                      key={g.eventId}
                      type="button"
                      onClick={() => changePhotoEvent(g.eventId)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        selectedPhotoEventId === g.eventId
                          ? 'bg-[var(--pobo-accent)] text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      {g.title} ({g.photos.length})
                    </button>
                  ))}
                </div>
              </div>

              {driveLinks.length > 0 && (
                <div className={`${card} p-3 flex flex-wrap items-center justify-between gap-2 text-xs`}>
                  <span className="text-zinc-600 font-medium">Folder Google Drive dokumentasi asli:</span>
                  <div className="flex flex-wrap gap-2">
                    {driveLinks.map(ev => (
                      <a
                        key={ev.eventId}
                        href={ev.driveFolderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[var(--pobo-accent)] hover:underline"
                      >
                        {ev.title} <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {ENABLE_AI_FACE_SORT && (
                <div className="flex gap-1 bg-zinc-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPhotoFilter('all')}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      photoFilter === 'all' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-600'
                    }`}
                  >
                    Semua Foto ({scopedPhotos.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoFilter('mine')}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      photoFilter === 'mine' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-600'
                    }`}
                  >
                    Foto Saya ({aiMatches ? aiMatches.length : '—'})
                  </button>
                </div>
              )}

              {aiError && ENABLE_AI_FACE_SORT && (
                <div className="text-xs bg-red-50 border border-red-200 text-red-700 rounded-xl p-3">{aiError}</div>
              )}

              {ENABLE_AI_FACE_SORT && photoFilter === 'mine' && !aiMatches ? (
                <div className={`${card} p-6 text-center space-y-3`}>
                  <ScanFace className="w-8 h-8 text-zinc-400 mx-auto" strokeWidth={1.75} />
                  <p className="text-sm text-zinc-600">
                    {aiMatching ? aiProgress || 'Sedang memindai foto…' : 'Tekan tombol untuk mencari foto wajahmu.'}
                  </p>
                </div>
              ) : displayedPhotos.length === 0 ? (
                <p className={`${card} p-4 text-sm text-zinc-500`}>
                  Belum ada foto dokumentasi pada event yang dipilih.
                </p>
              ) : (
                <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {displayedPhotos.map((p, idx) => (
                    <li key={`${p.eventId}-${p.url}-${idx}`} className="relative aspect-square rounded-xl overflow-hidden bg-zinc-100 group border border-zinc-200">
                      <button
                        type="button"
                        onClick={() => setPhotoLightboxIndex(idx)}
                        aria-label={`Lihat detail foto ${p.title}`}
                        className="w-full h-full cursor-zoom-in block"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt={`Foto ${p.title}`} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition" />
                      </button>
                      <span className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5 truncate text-[10px] font-semibold px-2 py-0.5 rounded bg-black/70 text-white">
                        {p.confidence ? `Cocok ${p.confidence}% · ${p.title}` : p.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {/* Arsip Event Selesai (dipindah dari navbar utama ke dalam Akun Saya) */}
          {completedArchiveEvents.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-zinc-200">
              <div>
                <h2 className="text-base font-bold text-zinc-900">
                  Arsip Event Selesai ({completedArchiveEvents.length})
                </h2>
                <p className="text-xs text-zinc-500">
                  Rekap pertandingan, pembagian tim, dan dokumentasi sesi sebelumnya.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {completedArchiveEvents.map(evt => {
                  const coverUrl = evt.imageUrl || getAutoEventBannerUrl(evt);
                  const photoCount = evt.galleryUrls?.length || 1;
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => openEventDetail(evt.id, evt.country || 'id')}
                      className={`${card} overflow-hidden text-left hover:border-zinc-400 transition cursor-pointer flex flex-col`}
                    >
                      <div className="relative h-32 w-full bg-zinc-900 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={coverUrl} alt={evt.title} className="w-full h-full object-cover" loading="lazy" />
                        <span className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded bg-black/75 text-white">
                          {photoCount} Foto
                        </span>
                        {evt.championTeamName && (
                          <span className="absolute bottom-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                            Juara: {evt.championTeamName}
                          </span>
                        )}
                      </div>
                      <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="font-bold text-sm text-zinc-900 line-clamp-1">{evt.title}</div>
                          <div className="text-xs text-zinc-500">{evt.date} · {evt.venue}</div>
                        </div>
                        <div className="pt-2 text-xs font-semibold text-[var(--pobo-accent)] inline-flex items-center gap-1">
                          <span>Lihat Rekap &amp; Galeri</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {activePhotoModal && photoLightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPhotoLightboxIndex(null)}
          className="fixed inset-0 z-[95] bg-black/92 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-4"
        >
          <button
            type="button"
            onClick={() => setPhotoLightboxIndex(null)}
            aria-label="Tutup foto"
            className="absolute top-4 right-4 w-10 h-10 bg-[#16171b] border border-[#30333d] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {displayedPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setPhotoLightboxIndex((photoLightboxIndex - 1 + displayedPhotos.length) % displayedPhotos.length);
                }}
                aria-label="Foto sebelumnya"
                className="absolute left-3 sm:left-5 bg-[#16171b] border border-[#30333d] text-white p-2.5 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setPhotoLightboxIndex((photoLightboxIndex + 1) % displayedPhotos.length);
                }}
                aria-label="Foto berikutnya"
                className="absolute right-3 sm:right-5 bg-[#16171b] border border-[#30333d] text-white p-2.5 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activePhotoModal.url}
            alt={activePhotoModal.title}
            onClick={e => e.stopPropagation()}
            className="max-h-[72vh] max-w-[92vw] object-contain border border-[#30333d] bg-[#0d0d0f]"
          />

          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-xl bg-[#16171b] border border-[#30333d] text-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="font-bold text-sm truncate">{activePhotoModal.title}</div>
              <div className="text-[#b4b4bc]">
                {activePhotoModal.eventDate} · {activePhotoModal.venue} · Foto #{photoLightboxIndex + 1}/{displayedPhotos.length}
              </div>
            </div>
            <a
              href={activePhotoModal.url}
              download={`pobo-foto-${photoLightboxIndex + 1}.jpg`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold uppercase tracking-wider shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> Unduh Foto
            </a>
          </div>
        </div>
      )}

      {/* Mobile bottom tabs */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 flex pb-[env(safe-area-inset-bottom)]" aria-label="Menu member">
        {VISIBLE_TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => changeTab(key)}
            aria-current={tab === key ? 'page' : undefined}
            className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[11px] cursor-pointer ${tab === key ? 'text-[var(--pobo-accent)] font-semibold' : 'text-zinc-500'}`}
          >
            <Icon className="w-5 h-5" /> {label}
          </button>
        ))}
      </nav>
    </div>
  );
};

const Badge: React.FC<{ icon: React.ElementType; children: React.ReactNode }> = ({ icon: Icon, children }) => (
  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-white/10 ring-1 ring-white/15">
    <Icon className="w-3.5 h-3.5 text-white" strokeWidth={1.75} /> {children}
  </span>
);
