'use client';

import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ALL_TEAM_KEYS,
  AdminProfile,
  AppState,
  CountryCode,
  LeaderboardRow,
  LocaleLang,
  MatchdayEvent,
  MemberState,
  Player,
  Position,
  Team,
  TeamKey,
  TicketInfo,
  TransactionRecord,
  UserAccount,
  UserActivityLog,
} from '@/types';
import {
  getSeedState,
  loadSavedAppState,
  createEmptyTeams,
  createDefaultMatches,
  INITIAL_EVENT,
} from '@/data/initialData';
import { COUNTRY_CONFIGS, isValidCountry } from '@/lib/i18n';
import {
  getAvailablePositions,
  getPositionCounts,
  isEventCompletelyFull,
  isSeminarEvent,
  isTeamTournament,
  POSITION_LABEL,
  serverCapacity,
} from '@/lib/capacity';
import { drawBalancedTeams, roundRobinMatches } from '@/lib/teamDraw';
import { LoginModal, type RegistrationOrGooglePayload } from '@/components/LoginModal';
import type { OtpLoginResult } from '@/components/MemberOtpAuth';
import { EventQuickModal } from '@/components/EventQuickModal';
import { MidtransModal } from '@/components/MidtransModal';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ToastContainer, ToastMessage } from '@/components/Toast';
import { ScrollProgressBar } from '@/components/ScrollAnimations';
import { CustomReloadOverlay } from '@/components/CustomReloadOverlay';
import { SiteFooter } from '@/components/SiteFooter';
import { MandatoryAvatarGate } from '@/components/MandatoryAvatarGate';
import { resizeImage } from '@/components/admin/EventPhotos';
import { useCms } from '@/components/CmsProvider';

export type PageRoute = 'home' | 'archive' | 'user' | 'admin' | 'live-preview';

interface ConfirmRequestConfig {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
}

interface PoboContextValue {
  state: AppState;
  isHydrated: boolean;
  isSessionReady: boolean;
  isEventsLoaded: boolean;
  isCustomReloading: boolean;
  triggerCustomReload: () => Promise<void>;
  country: CountryCode;
  lang: LocaleLang;
  setLang: (lang: LocaleLang) => void;
  contentTheme: 'light' | 'dark';
  toggleContentTheme: () => void;
  switchCountry: (nextCountry: CountryCode) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isAdminLoggedIn: boolean;
  adminProfile: AdminProfile | null;
  setAdminProfile: (profile: AdminProfile | null) => void;
  completeAdminSession: (profile: AdminProfile) => Promise<void>;
  currentUserAccount: UserAccount | null;
  activeUserAccount: UserAccount;
  isLoginModalOpen: boolean;
  isRegisterModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
  setIsRegisterModalOpen: (open: boolean) => void;
  setCurrentUserAccount: (acc: UserAccount | null) => void;
  navigateToPage: (page: PageRoute) => void;
  openEventDetail: (eventId: string, eventCountry?: CountryCode) => void;
  quickModalEvent: MatchdayEvent | null;
  quickModalInviteCode: string | null;
  openEventPopup: (evt: MatchdayEvent, inviteCode?: string | null) => void;
  closeEventPopup: () => void;
  openAuthModal: (opts?: { mode?: 'login' | 'signup'; targetEvent?: MatchdayEvent | null }) => void;
  triggerEventJoin: (evt: MatchdayEvent, preferredPosition?: Position, opts?: { teamName?: string }) => void;
  showToast: (
    type: 'success' | 'error' | 'info' | 'warning',
    message: string,
    title?: string
  ) => void;
  requestConfirm: (config: ConfirmRequestConfig) => void;
  handleSelectEvent: (evt: MatchdayEvent) => void;
  handleAddConfirmed: (player: Player) => void;
  handleAddWaiting: (player: Player) => void;
  handleRemoveConfirmed: (id: string) => void;
  handleRemoveWaiting: (id: string) => void;
  handlePromoteWaiting: (id: string) => boolean;
  handleUpdateEvent: (updatedEvent: MatchdayEvent) => void;
  handlePostNewEvent: (newEvent: MatchdayEvent) => void;
  handleDeleteEvent: (
    eventId: string,
    force?: boolean
  ) => Promise<{ ok: boolean; hasActiveRegistrations?: boolean; activeCount?: number; error?: string }>;
  handleResetEvent: () => void;
  handleGenerateTeams: (overrideConfig?: {
    maxTeams?: number;
    maxPlayersPerTeam?: number;
    maxGkPerTeam?: number;
    captainMode?: 'auto' | 'manual';
  }) => void;
  handleSetTeamCaptains: (teamKey: TeamKey, captain: string, secondCaptain: string) => void;
  handleAutoChooseCaptains: () => void;
  handleUpdateScore: (
    matchId: number,
    scoreA: number | null,
    scoreB: number | null,
    status: 'upcoming' | 'live' | 'finished'
  ) => void;
  handleSetConfirmed: (newConfirmed: Player[]) => void;
  handleUpdatePlayerStats: (playerId: string, goals: number, assists: number) => void;
  handleAdminLogin: (username: string, pass: string) => Promise<boolean>;
  handleAdminLogout: () => void;
  handleEmailLogin: (email: string, preferredPosition?: Position) => Promise<OtpLoginResult>;
  handleUserLogin: (phoneOrAccount: UserAccount | string, password?: string) => Promise<boolean>;
  memberTickets: TicketInfo[];
  pendingOrders: string[];
  memberStats: LeaderboardRow | null;
  applyMemberState: (member: MemberState | null) => void;
  refreshMember: () => Promise<void>;
  refreshEvents: (full?: boolean) => Promise<void>;
  adminRecap: AdminRecap | null;
  loadAdminRecap: () => Promise<void>;
  handleUserLogout: () => void;
  handleResetAll: () => void;
  handleResetMatchesOnly: () => void;
  handleResetTeamsOnly: () => void;
  handleUserJoinEvent: (
    eventToJoin: MatchdayEvent,
    paymentDetails?: {
      orderId: string;
      paidAmount: number;
      method: string;
      position?: Position;
      isWaitlist?: boolean;
    }
  ) => void;
}

export interface AdminRecap {
  summary: {
    id: string; title: string; date: string; currency: string; price: number; status: string; createdAt?: string; capacity: number;
    confirmed: number; waiting: number; checkedIn: number; revenue: number; paidPayments?: number; pendingPayments: number; failedPayments?: number;
  }[];
  registrations: {
    id: number; memberId?: number; eventId: string; eventTitle: string; name: string; email: string; wa: string; year: number; address: string;
    birthDate?: string | null; shirtSize?: string | null; avatarUrl?: string | null;
    position: string; status: string; ticketCode: string; orderId: string | null; checkedInAt: string | null;
    checkedInBy: string | null; registeredAt: string; amount: number | null; currency: string | null; method: string | null;
    paymentStatus: string | null; teamName?: string | null;
  }[];
  payments: {
    orderId: string; memberId?: number; eventId: string; eventTitle: string | null; name: string; email: string; wa: string; amount: number;
    currency: string; status: 'PAID' | 'PENDING' | 'FAILED'; method: string | null; midtransStatus: string | null;
    createdAt: string; paidAt: string | null;
  }[];
  members: UserAccount[];
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

const PoboContext = createContext<PoboContextValue | null>(null);

const SESSION_ADMIN_KEY = 'pobo_admin_logged_in_v1';
const SESSION_USER_KEY = 'pobo_current_user_v1';
const SESSION_EVENT_ID_KEY = 'pobo_selected_event_id_v1';
const SESSION_EVENTS_CACHE_KEY = 'pobo_events_cache_v1';
const SESSION_MEMBER_CACHE_KEY = 'pobo_member_state_cache_v1';
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function getPreferredEventIdFromClient(fallbackId?: string): string | null {
  if (typeof window === 'undefined') return fallbackId ?? null;
  try {
    const urlEvent = new URLSearchParams(window.location.search).get('event');
    if (urlEvent) return urlEvent;
  } catch {
    // ignore
  }
  try {
    const savedId = sessionStorage.getItem(SESSION_EVENT_ID_KEY);
    if (savedId) return savedId;
  } catch {
    // ignore
  }
  return fallbackId ?? null;
}

export function usePoboApp(): PoboContextValue {
  const ctx = useContext(PoboContext);
  if (!ctx) {
    throw new Error('usePoboApp must be used inside PoboAppProvider');
  }
  return ctx;
}

export const PoboAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Re-render the app (and every getCopy() caller under it) when CMS content changes, e.g. in the live preview.
  useCms();
  const router = useRouter();
  const pathname = usePathname();

  const urlCountrySegment = pathname?.split('/').filter(Boolean)[0]?.toLowerCase();
  const [country, setCountry] = useState<CountryCode>(
    isValidCountry(urlCountrySegment) ? urlCountrySegment : 'id'
  );
  const [lang, setLang] = useState<LocaleLang>(
    COUNTRY_CONFIGS[isValidCountry(urlCountrySegment) ? urlCountrySegment : 'id'].defaultLang
  );

  useEffect(() => {
    if (isValidCountry(urlCountrySegment)) {
      setCountry(prev => {
        if (prev !== urlCountrySegment) {
          setLang(COUNTRY_CONFIGS[urlCountrySegment].defaultLang);
        }
        return urlCountrySegment;
      });
    }
  }, [urlCountrySegment]);

  const [state, setState] = useState<AppState>(getSeedState);
  const [contentTheme, setContentTheme] = useState<'light' | 'dark'>('light');
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [isEventsLoaded, setIsEventsLoaded] = useState(false);
  const [isCustomReloading, setIsCustomReloading] = useState(false);
  const reloadingRef = useRef(false);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [currentUserAccount, setCurrentUserAccount] = useState<UserAccount | null>(null);
  const [memberTickets, setMemberTickets] = useState<TicketInfo[]>([]);
  const [pendingOrders, setPendingOrders] = useState<string[]>([]);
  const [memberStats, setMemberStats] = useState<LeaderboardRow | null>(null);
  const [adminRecap, setAdminRecap] = useState<AdminRecap | null>(null);
  // Server copy of each event (JSON) so admin edits can be diffed and saved to MySQL.
  const syncedEventsRef = useRef<Map<string, string> | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToastRef = useRef<(type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void>(() => { });

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [pendingEventForAuth, setPendingEventForAuth] = useState<MatchdayEvent | null>(null);
  const [pendingPositionForAuth, setPendingPositionForAuth] = useState<Position | undefined>(undefined);
  const [quickModalEvent, setQuickModalEvent] = useState<MatchdayEvent | null>(null);
  const [quickModalInviteCode, setQuickModalInviteCode] = useState<string | null>(null);
  const [checkoutModalEvent, setCheckoutModalEvent] = useState<{
    event: MatchdayEvent;
    isWaitlist: boolean;
    initialPosition?: Position;
    teamName?: string;
  } | null>(null);

  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => { },
  });

  // Synchronously restore client session & cached events before first paint to prevent login/seed flashes on refresh.
  useIsomorphicLayoutEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_ADMIN_KEY) === 'true') {
        setIsAdminLoggedIn(true);
      }
      const savedMemberRaw = sessionStorage.getItem(SESSION_MEMBER_CACHE_KEY);
      if (savedMemberRaw) {
        const parsedMember = JSON.parse(savedMemberRaw) as MemberState | null;
        if (parsedMember?.account) {
          setCurrentUserAccount(parsedMember.account);
          setMemberTickets(parsedMember.tickets ?? []);
          setPendingOrders(parsedMember.pendingOrders ?? []);
          setMemberStats(parsedMember.stats ?? null);
        }
      } else {
        const savedUserRaw = sessionStorage.getItem(SESSION_USER_KEY);
        if (savedUserRaw) {
          const parsedUser = JSON.parse(savedUserRaw) as UserAccount | null;
          if (parsedUser?.id) {
            setCurrentUserAccount(parsedUser);
          }
        }
      }
      const cachedEventsRaw = sessionStorage.getItem(SESSION_EVENTS_CACHE_KEY);
      if (cachedEventsRaw) {
        const cachedEvents = JSON.parse(cachedEventsRaw) as MatchdayEvent[] | null;
        if (Array.isArray(cachedEvents) && cachedEvents.length > 0) {
          const prefId = getPreferredEventIdFromClient();
          const active = (prefId && cachedEvents.find(e => e.id === prefId)) || cachedEvents[0];
          setState(prev => ({
            ...prev,
            eventsList: cachedEvents,
            currentEvent: active,
            confirmed: active.confirmed || [],
            waiting: active.waiting || [],
            teams: { ...createEmptyTeams(), ...(active.teams || {}) },
            matches: active.matches || createDefaultMatches(),
          }));
        }
      }
    } catch {
      // ignore sessionStorage errors
    }

    const savedState = loadSavedAppState();
    if (savedState) {
      setState(prev => {
        // Keep sessionStorage's fresher server event cache if already restored
        try {
          if (sessionStorage.getItem(SESSION_EVENTS_CACHE_KEY)) return prev;
        } catch {
          // ignore
        }
        return savedState;
      });
    }
    try {
      const savedTheme = localStorage.getItem('pobo_arena_theme');
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setContentTheme(savedTheme);
      }
    } catch {
      // ignore storage errors
    }
    setIsHydrated(true);
  }, []);

  const applyMemberState = useCallback((member: MemberState | null) => {
    setCurrentUserAccount(member?.account ?? null);
    setMemberTickets(member?.tickets ?? []);
    setPendingOrders(member?.pendingOrders ?? []);
    setMemberStats(member?.stats ?? null);
    try {
      if (member?.account) {
        sessionStorage.setItem(SESSION_MEMBER_CACHE_KEY, JSON.stringify(member));
      } else {
        sessionStorage.removeItem(SESSION_MEMBER_CACHE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshMember = useCallback(async () => {
    const res = await fetch('/api/members', { cache: 'no-store' }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (data?.ok) applyMemberState(data.member);
  }, [applyMemberState]);

  /** full=true replaces every event; full=false only refreshes player lists (keeps admin's unsaved edits). */
  const refreshEvents = useCallback(async (full = true) => {
    try {
      if (syncTimerRef.current) return; // admin edits still waiting to be saved
      const res = await fetch('/api/events', { cache: 'no-store' }).catch(() => null);
      const data = res ? await res.json().catch(() => null) : null;
      if (!data?.ok || !Array.isArray(data.events) || syncTimerRef.current) return;
      const events = data.events as MatchdayEvent[];
      setState(prev => {
        const list = full
          ? events
          : prev.eventsList.map(e => {
            const s = events.find(x => x.id === e.id);
            return s ? { ...e, confirmed: s.confirmed, waiting: s.waiting } : e;
          });
        syncedEventsRef.current = new Map(list.map(e => [e.id, JSON.stringify(e)]));
        if (!list.length) {
          try {
            sessionStorage.removeItem(SESSION_EVENTS_CACHE_KEY);
          } catch {
            // ignore
          }
          return { ...prev, eventsList: [] }; // keep currentEvent as a placeholder; screens check eventsList
        }
        const prefId = getPreferredEventIdFromClient(prev.currentEvent.id);
        const cur =
          (prefId && list.find(e => e.id === prefId)) ||
          list.find(e => e.id === prev.currentEvent.id) ||
          list[0];
        try {
          sessionStorage.setItem(SESSION_EVENTS_CACHE_KEY, JSON.stringify(list));
        } catch {
          // ignore quota errors
        }
        return {
          ...prev,
          eventsList: list,
          currentEvent: cur,
          confirmed: cur.confirmed || [],
          waiting: cur.waiting || [],
          teams: { ...createEmptyTeams(), ...(cur.teams || {}) },
          matches: cur.matches || createDefaultMatches(),
          userAccounts: full ? [] : prev.userAccounts,
          transactions: full ? [] : prev.transactions,
        };
      });
    } finally {
      setIsEventsLoaded(true);
    }
  }, []);

  const loadAdminRecap = useCallback(async () => {
    const res = await fetch('/api/admin/recap', { cache: 'no-store' }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (!data?.ok) return;
    setAdminRecap(data as AdminRecap);
    const recap = data as AdminRecap;
    setState(prev => ({
      ...prev,
      userAccounts: recap.members,
      transactions: recap.payments.map(p => ({
        id: p.orderId,
        orderId: p.orderId,
        userName: p.name,
        userEmail: p.email,
        userWa: p.wa,
        amount: p.amount,
        currency: p.currency as TransactionRecord['currency'],
        method: p.method || 'Midtrans',
        status: p.status,
        createdAt: p.createdAt,
        eventTitle: p.eventTitle || p.eventId,
        eventId: p.eventId,
      })),
    }));
  }, []);

  const triggerCustomReload = useCallback(async () => {
    if (reloadingRef.current) return;
    reloadingRef.current = true;
    setIsCustomReloading(true);
    try {
      await Promise.allSettled([
        refreshEvents(true),
        refreshMember(),
        isAdminLoggedIn ? loadAdminRecap() : Promise.resolve(),
        new Promise<void>(resolve => setTimeout(resolve, 480)),
      ]);
      router.refresh();
    } finally {
      setIsCustomReloading(false);
      reloadingRef.current = false;
    }
  }, [refreshEvents, refreshMember, isAdminLoggedIn, loadAdminRecap, router]);

  // Initial load from the server: admin session, member session, events.
  useEffect(() => {
    if (!isHydrated) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/admin/session', { cache: 'no-store' }).catch(() => null);
        const sessData = res ? await res.json().catch(() => null) : null;
        const admin = Boolean(sessData?.admin);
        if (cancelled) return;
        setIsAdminLoggedIn(admin);
        setAdminProfile(admin && sessData?.profile ? (sessData.profile as AdminProfile) : null);
        if (!admin) {
          try {
            sessionStorage.setItem(SESSION_ADMIN_KEY, 'false');
          } catch {
            // ignore
          }
        }
        await Promise.allSettled([refreshMember(), refreshEvents(true)]);
        if (admin && !cancelled) await loadAdminRecap();
      } finally {
        if (!cancelled) setIsSessionReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isHydrated, refreshMember, refreshEvents, loadAdminRecap]);

  // Keep everyone's view fresh (registrations, scores, newly added slots) without a reload.
  useEffect(() => {
    if (!isHydrated) return;
    const t = setInterval(() => void refreshEvents(!isAdminLoggedIn), 15000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshEvents(!isAdminLoggedIn);
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [isHydrated, isAdminLoggedIn, refreshEvents]);

  // Admin: save every changed event to MySQL (debounced). Deletions are handled directly in handleDeleteEvent.
  useEffect(() => {
    const synced = syncedEventsRef.current;
    if (!isHydrated || !isAdminLoggedIn || !synced) return;
    const changed = state.eventsList.filter(e => synced.get(e.id) !== JSON.stringify(e));
    if (!changed.length) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    const handle = setTimeout(async () => {
      for (const e of changed) {
        const res = await fetch('/api/admin/events', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ event: e }) });
        if (res.ok) synced.set(e.id, JSON.stringify(e));
        else showToastRef.current('error', `Gagal menyimpan "${e.title}" ke database.`, 'Sinkron Gagal');
      }
      if (syncTimerRef.current === handle) syncTimerRef.current = null;
    }, 250);
    syncTimerRef.current = handle;
  }, [state.eventsList, isAdminLoggedIn, isHydrated]);

  useEffect(() => {
    if (!isHydrated || isAdminLoggedIn) return; // don't cache admin-only contact data in the browser
    try {
      localStorage.setItem('fyp_pobo_app_data_v10', JSON.stringify(state));
    } catch (e) {
      console.error('Failed to save to localStorage', e);
    }
  }, [state, isHydrated, isAdminLoggedIn]);

  useEffect(() => {
    if (!isHydrated || !isEventsLoaded || !state.eventsList.length) return;
    try {
      sessionStorage.setItem(SESSION_EVENTS_CACHE_KEY, JSON.stringify(state.eventsList));
      if (state.currentEvent?.id) {
        sessionStorage.setItem(SESSION_EVENT_ID_KEY, state.currentEvent.id);
      }
    } catch {
      // ignore quota errors
    }
  }, [state.eventsList, state.currentEvent?.id, isHydrated, isEventsLoaded]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      sessionStorage.setItem(SESSION_ADMIN_KEY, isAdminLoggedIn ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [isAdminLoggedIn, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      if (currentUserAccount) {
        sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(currentUserAccount));
      } else {
        sessionStorage.removeItem(SESSION_USER_KEY);
      }
    } catch {
      // ignore
    }
  }, [currentUserAccount, isHydrated]);

  const switchCountry = useCallback(
    (nextCountry: CountryCode) => {
      setCountry(nextCountry);
      setLang(COUNTRY_CONFIGS[nextCountry].defaultLang);
      const currentPath = pathname || '/';
      if (currentPath.includes('/archive')) {
        router.push(`/${nextCountry}/archive`);
      } else if (currentPath.includes('/user')) {
        router.push(`/${nextCountry}/user`);
      } else {
        router.push(`/${nextCountry}`);
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [pathname, router]
  );

  const navigateToPage = useCallback(
    (page: PageRoute) => {
      const targetPath =
        page === 'home'
          ? `/id`
          : page === 'archive'
            ? `/id/user?tab=photos`
            : page === 'user'
              ? `/id/user`
              : page === 'admin'
                ? '/admin'
                : `/id/live`;
      router.push(targetPath);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [router]
  );

  const openEventDetail = useCallback(
    (eventId: string, eventCountry?: CountryCode) => {
      const targetEvt = state.eventsList.find(e => e.id === eventId);
      const destCountry = eventCountry || targetEvt?.country || country;
      router.push(`/${destCountry}/events/${eventId}`);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [country, router, state.eventsList]
  );

  const openEventPopup = useCallback(
    (evt: MatchdayEvent, inviteCode?: string | null) => {
      const latest = state.eventsList.find(e => e.id === evt.id) || evt;
      setQuickModalInviteCode(inviteCode ? inviteCode.trim().toUpperCase() : null);
      setQuickModalEvent(latest);
    },
    [state.eventsList]
  );

  const closeEventPopup = useCallback(() => {
    setQuickModalEvent(null);
    setQuickModalInviteCode(null);
  }, []);

  const showToast = useCallback(
    (
      type: 'success' | 'error' | 'info' | 'warning',
      message: string,
      title?: string
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      setToasts(prev => {
        if (prev.some(t => t.message === message && t.type === type)) {
          return prev;
        }
        const trimmed = prev.slice(-1);
        return [...trimmed, { id, type, message, title }];
      });

      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 3000);
    },
    []
  );

  showToastRef.current = showToast;

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const requestConfirm = useCallback((config: ConfirmRequestConfig) => {
    setConfirmModalConfig({
      isOpen: true,
      ...config,
    });
  }, []);

  const openAuthModal = useCallback(
    (opts?: { mode?: 'login' | 'signup'; targetEvent?: MatchdayEvent | null }) => {
      setAuthModalMode(opts?.mode || 'login');
      setPendingEventForAuth(opts?.targetEvent ?? null);
      setIsLoginModalOpen(true);
    },
    []
  );

  const isUserJoinedEvent = (user: UserAccount, evt: MatchdayEvent): boolean => {
    if ((user.joinedEventIds || []).includes(evt.id)) return true;
    const evtConfirmed = evt.confirmed || [];
    const evtWaiting = evt.waiting || [];
    return (
      evtConfirmed.some(
        p =>
          (user.email && p.email?.toLowerCase() === user.email.toLowerCase()) ||
          p.wa === user.wa
      ) ||
      evtWaiting.some(
        p =>
          (user.email && p.email?.toLowerCase() === user.email.toLowerCase()) ||
          p.wa === user.wa
      )
    );
  };

  const triggerEventJoin = useCallback(
    (evt: MatchdayEvent, preferredPosition?: Position, opts?: { teamName?: string }) => {
      const latestEvt = state.eventsList.find(e => e.id === evt.id) || evt;
      const seminar = isSeminarEvent(latestEvt);
      const posCounts = getPositionCounts(latestEvt.confirmed || []);
      const completelyFull = isEventCompletelyFull(latestEvt, posCounts);

      if (currentUserAccount) {
        if (isUserJoinedEvent(currentUserAccount, latestEvt)) {
          showToast(
            'info',
            lang === 'en'
              ? `You are already registered for "${latestEvt.title}".`
              : `Kamu sudah terdaftar di "${latestEvt.title}".`,
            lang === 'en' ? 'Already Registered' : 'Sudah Terdaftar'
          );
          openEventDetail(latestEvt.id, latestEvt.country);
          return;
        }
        if (latestEvt.status !== 'open' || completelyFull) {
          showToast(
            'error',
            lang === 'en'
              ? `"${latestEvt.title}" is already full and cannot accept new registrations.`
              : `Kuota "${latestEvt.title}" sudah penuh, tidak bisa bergabung.`,
            lang === 'en' ? 'Quota Full' : 'Kuota Penuh'
          );
          return;
        }
        const avail = getAvailablePositions(latestEvt, posCounts);
        const requestedPos = seminar ? 'FORWARD' : preferredPosition || currentUserAccount.position;
        if (!seminar && preferredPosition && serverCapacity(latestEvt, posCounts, preferredPosition)) {
          showToast(
            'error',
            lang === 'en'
              ? `${POSITION_LABEL[preferredPosition]} quota is full. Please choose another available position.`
              : `Kuota posisi ${POSITION_LABEL[preferredPosition]} sudah habis. Silakan pilih posisi lain yang masih tersedia.`,
            lang === 'en' ? 'Position Full' : 'Kuota Posisi Habis'
          );
          return;
        }
        const safePos = seminar
          ? 'FORWARD'
          : avail.includes(requestedPos)
            ? requestedPos
            : avail[0] || requestedPos;
        if (isTeamTournament(latestEvt) && !opts?.teamName?.trim()) {
          setQuickModalInviteCode(null);
          setQuickModalEvent(latestEvt);
          return;
        }
        setCheckoutModalEvent({
          event: latestEvt,
          isWaitlist: false,
          initialPosition: safePos,
          teamName: opts?.teamName?.trim(),
        });
        return;
      }

      if (latestEvt.status !== 'open' || completelyFull) {
        showToast(
          'error',
          lang === 'en'
            ? `"${latestEvt.title}" is already full and cannot accept new registrations.`
            : `Kuota "${latestEvt.title}" sudah penuh, tidak bisa bergabung.`,
          lang === 'en' ? 'Quota Full' : 'Kuota Penuh'
        );
        return;
      }

      if (isTeamTournament(latestEvt)) {
        setQuickModalInviteCode(null);
        setQuickModalEvent(latestEvt);
        return;
      }

      setPendingPositionForAuth(preferredPosition);
      openAuthModal({ mode: 'signup', targetEvent: latestEvt });
    },
    [state.eventsList, currentUserAccount, lang, openAuthModal, openEventDetail, showToast]
  );

  const updateCurrentEventData = (
    prev: AppState,
    updater: (evt: MatchdayEvent) => MatchdayEvent
  ): AppState => {
    const baseEvt: MatchdayEvent = {
      ...prev.currentEvent,
      confirmed: prev.currentEvent.confirmed ?? prev.confirmed,
      waiting: prev.currentEvent.waiting ?? prev.waiting,
      teams: prev.currentEvent.teams ?? prev.teams,
      matches: prev.currentEvent.matches ?? prev.matches,
    };
    const updatedEvt = updater(baseEvt);
    const updatedList = prev.eventsList.map(e => (e.id === updatedEvt.id ? updatedEvt : e));
    return {
      ...prev,
      currentEvent: updatedEvt,
      eventsList: updatedList,
      confirmed: updatedEvt.confirmed || [],
      waiting: updatedEvt.waiting || [],
      teams: updatedEvt.teams || createEmptyTeams(),
      matches: updatedEvt.matches || createDefaultMatches(),
    };
  };

  const handleSelectEvent = (evt: MatchdayEvent) => {
    try {
      sessionStorage.setItem(SESSION_EVENT_ID_KEY, evt.id);
    } catch {
      // ignore
    }
    setState(prev => {
      const target = prev.eventsList.find(e => e.id === evt.id) || evt;
      const confirmed = target.confirmed || [];
      const waiting = target.waiting || [];
      const teams = target.teams || createEmptyTeams();
      const matches = target.matches || createDefaultMatches();
      const hydratedTarget: MatchdayEvent = {
        ...target,
        confirmed,
        waiting,
        teams,
        matches,
      };
      return {
        ...prev,
        currentEvent: hydratedTarget,
        eventsList: prev.eventsList.map(e => (e.id === hydratedTarget.id ? hydratedTarget : e)),
        confirmed,
        waiting,
        teams,
        matches,
      };
    });
  };

  const gkCount = state.confirmed.filter(p => p.position === 'GK').length;
  const outfieldCount = state.confirmed.filter(p => p.position !== 'GK').length;

  const logActivity = (
    userName: string,
    userWa: string,
    action: string,
    category: UserActivityLog['category'],
    details: string,
    userEmail?: string
  ) => {
    const newLog: UserActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      userName,
      userWa,
      userEmail,
      action,
      category,
      details,
    };
    setState(prev => ({
      ...prev,
      activityLogs: [newLog, ...prev.activityLogs],
    }));
  };

  const handleAddConfirmed = (player: Player) => {
    const existingAcc = state.userAccounts.find(
      a => a.wa === player.wa || (player.email && a.email?.toLowerCase() === player.email.toLowerCase())
    );
    const prevJoined = existingAcc?.joinedEventIds || [];
    const updatedJoined = Array.from(new Set([...prevJoined, state.currentEvent.id]));

    const newAccount: UserAccount = {
      id: existingAcc?.id || `acc-${player.id}`,
      name: player.name,
      email: player.email || existingAcc?.email,
      password: player.password || existingAcc?.password,
      authProvider: existingAcc?.authProvider || 'manual',
      wa: player.wa,
      year: player.year,
      position: player.position,
      address: player.address,
      registeredAt: player.registeredAt,
      ticketId: existingAcc?.ticketId || `FYP-TKT-${Date.now().toString().slice(-4)}`,
      joinedEventIds: updatedJoined,
    };

    const newTransaction: TransactionRecord = {
      id: `tx-${player.orderId}`,
      orderId: player.orderId,
      userName: player.name,
      userEmail: player.email,
      userWa: player.wa,
      amount: player.paidAmount,
      method: 'Midtrans Snap Payment',
      status: 'PAID',
      createdAt: `Today ${player.registeredAt}`,
      eventTitle: state.currentEvent.title,
      eventId: state.currentEvent.id,
    };

    const newLog: UserActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: player.registeredAt,
      userName: player.name,
      userWa: player.wa,
      userEmail: player.email,
      action: 'Signed Up & Paid',
      category: 'payment',
      details: `Verified OTP & paid Rp ${player.paidAmount.toLocaleString('id-ID')} for "${state.currentEvent.title}". Confirmed spot #${state.confirmed.length + 1}`,
    };

    setState(prev => {
      const next = updateCurrentEventData(prev, evt => ({
        ...evt,
        confirmed: [...(evt.confirmed || []), player],
      }));
      return {
        ...next,
        userAccounts: [newAccount, ...prev.userAccounts.filter(a => a.wa !== player.wa)],
        transactions: [newTransaction, ...prev.transactions],
        activityLogs: [newLog, ...prev.activityLogs],
      };
    });

    setCurrentUserAccount(newAccount);
    navigateToPage('user');
    showToast(
      'success',
      `Selamat datang ${player.name}! Tiket event kamu sudah aktif.`,
      'Pendaftaran Berhasil'
    );
  };

  const handleAddWaiting = (player: Player) => {
    const existingAcc = state.userAccounts.find(
      a => a.wa === player.wa || (player.email && a.email?.toLowerCase() === player.email.toLowerCase())
    );
    const prevJoined = existingAcc?.joinedEventIds || [];
    const updatedJoined = Array.from(new Set([...prevJoined, state.currentEvent.id]));

    const newAccount: UserAccount = {
      id: existingAcc?.id || `acc-${player.id}`,
      name: player.name,
      email: player.email || existingAcc?.email,
      password: player.password || existingAcc?.password,
      authProvider: existingAcc?.authProvider || 'manual',
      wa: player.wa,
      year: player.year,
      position: player.position,
      address: player.address,
      registeredAt: player.registeredAt,
      ticketId: existingAcc?.ticketId || `FYP-WAIT-${Date.now().toString().slice(-4)}`,
      joinedEventIds: updatedJoined,
    };

    const newLog: UserActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: player.registeredAt,
      userName: player.name,
      userWa: player.wa,
      userEmail: player.email,
      action: 'Joined Waiting List',
      category: 'register',
      details: `Verified OTP & joined priority queue position #${state.waiting.length + 1} (${state.currentEvent.title})`,
    };

    setState(prev => {
      const next = updateCurrentEventData(prev, evt => ({
        ...evt,
        waiting: [...(evt.waiting || []), player],
      }));
      return {
        ...next,
        userAccounts: [newAccount, ...prev.userAccounts.filter(a => a.wa !== player.wa)],
        activityLogs: [newLog, ...prev.activityLogs],
      };
    });

    setCurrentUserAccount(newAccount);
    navigateToPage('user');
    showToast(
      'info',
      `Masuk antrean Waiting List #${state.waiting.length + 1}.`,
      'Waiting List Aktif'
    );
  };

  const cancelRegistration = (body: { playerId?: string; eventId?: string }) => {
    void fetch('/api/admin/players', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }).then(res => {
      if (!res.ok) showToast('error', 'Gagal membatalkan pendaftaran di database.', 'Sinkron Gagal');
    });
  };

  const handleRemoveConfirmed = (id: string) => {
    cancelRegistration({ playerId: id });
    setState(prev => {
      const removed = prev.confirmed.find(p => p.id === id);
      const updatedConfirmed = prev.confirmed.filter(p => p.id !== id);

      const updatedTeams = { ...prev.teams };
      (Object.keys(updatedTeams) as TeamKey[]).forEach(k => {
        if (updatedTeams[k].gk?.id === id) {
          updatedTeams[k] = { ...updatedTeams[k], gk: null };
        }
        updatedTeams[k] = {
          ...updatedTeams[k],
          outfield: updatedTeams[k].outfield.filter(p => p.id !== id),
        };
      });

      const logs = removed
        ? [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            userName: removed.name,
            userWa: removed.wa,
            userEmail: removed.email,
            action: 'Removed by Admin',
            category: 'register' as const,
            details: `Slot reopened in "${prev.currentEvent.title}"`,
          },
          ...prev.activityLogs,
        ]
        : prev.activityLogs;

      const next = updateCurrentEventData(prev, evt => ({
        ...evt,
        confirmed: updatedConfirmed,
        teams: updatedTeams,
      }));

      return {
        ...next,
        activityLogs: logs,
      };
    });
  };

  const handleRemoveWaiting = (id: string) => {
    cancelRegistration({ playerId: id });
    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        waiting: (evt.waiting || []).filter(p => p.id !== id),
      }))
    );
  };

  const handlePromoteWaiting = (id: string): boolean => {
    const player = state.waiting.find(p => p.id === id);
    if (!player) return false;

    const maxOutfield = state.currentEvent.maxOutfield || 36;
    const maxGk = state.currentEvent.maxGk ?? 4;
    const maxTotal = maxOutfield + maxGk;

    const isGk = player.position === 'GK';
    if (maxGk > 0 && isGk && gkCount >= maxGk) return false;
    if (!isGk && outfieldCount >= maxOutfield) return false;
    if (state.confirmed.length >= maxTotal) return false;

    const newLog: UserActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      userName: player.name,
      userWa: player.wa,
      userEmail: player.email,
      action: 'Promoted to Squad',
      category: 'register',
      details: `Moved from waiting queue into active ${player.position} spot (${state.currentEvent.title})`,
    };

    setState(prev => {
      const next = updateCurrentEventData(prev, evt => ({
        ...evt,
        waiting: (evt.waiting || []).filter(p => p.id !== id),
        confirmed: [...(evt.confirmed || []), player],
      }));
      return {
        ...next,
        activityLogs: [newLog, ...prev.activityLogs],
      };
    });

    return true;
  };

  const handleUpdateEvent = (updatedEvent: MatchdayEvent) => {
    setState(prev => {
      const existing = prev.eventsList.find(e => e.id === updatedEvent.id);
      const isSwitchingEvent = prev.currentEvent.id !== updatedEvent.id;

      const confirmed =
        updatedEvent.confirmed ?? existing?.confirmed ?? (isSwitchingEvent ? [] : prev.confirmed);
      const waiting =
        updatedEvent.waiting ?? existing?.waiting ?? (isSwitchingEvent ? [] : prev.waiting);
      const teams =
        updatedEvent.teams ??
        existing?.teams ??
        (isSwitchingEvent ? createEmptyTeams() : prev.teams);
      const matches =
        updatedEvent.matches ??
        existing?.matches ??
        (isSwitchingEvent ? createDefaultMatches() : prev.matches);

      const mergedEvent: MatchdayEvent = {
        ...(existing || {}),
        ...updatedEvent,
        confirmed,
        waiting,
        teams,
        matches,
      };

      const exists = prev.eventsList.some(e => e.id === mergedEvent.id);
      const updatedList = exists
        ? prev.eventsList.map(e => (e.id === mergedEvent.id ? mergedEvent : e))
        : [mergedEvent, ...prev.eventsList];

      const totalQ = (mergedEvent.maxOutfield || 36) + (mergedEvent.maxGk ?? 0);
      const newLog: UserActivityLog = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        userName: 'Admin',
        userWa: 'admin',
        action: isSwitchingEvent ? 'Switched Active Event' : 'Event Updated & Synced',
        category: 'auth',
        details: `Event "${mergedEvent.title}" (Quota: ${totalQ}) active`,
      };

      return {
        ...prev,
        currentEvent: mergedEvent,
        eventsList: updatedList,
        confirmed,
        waiting,
        teams,
        matches,
        activityLogs: [newLog, ...prev.activityLogs],
      };
    });
  };

  const handlePostNewEvent = (newEvent: MatchdayEvent) => {
    const isSeminar = isSeminarEvent(newEvent);
    const isTournament = isTeamTournament(newEvent);
    const totalQ = isSeminar
      ? newEvent.maxParticipants || newEvent.maxOutfield || 50
      : (newEvent.maxOutfield || 36) + (newEvent.maxGk ?? 0);

    const initializedNewEvent: MatchdayEvent = {
      ...newEvent,
      confirmed: newEvent.confirmed || [],
      waiting: newEvent.waiting || [],
      teams: isSeminar ? undefined : newEvent.teams || createEmptyTeams(),
      matches: isSeminar ? undefined : newEvent.matches ?? (isTournament ? [] : createDefaultMatches()),
    };

    const newLog: UserActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      userName: 'Admin',
      userWa: 'admin',
      action: 'Created New Event',
      category: 'auth',
      details: `Published "${initializedNewEvent.title}" (${initializedNewEvent.date}) with quota of ${totalQ} participants`,
    };

    setState(prev => ({
      ...prev,
      currentEvent: initializedNewEvent,
      eventsList: [
        initializedNewEvent,
        ...prev.eventsList.filter(e => e.id !== initializedNewEvent.id),
      ],
      confirmed: initializedNewEvent.confirmed || [],
      waiting: initializedNewEvent.waiting || [],
      teams: initializedNewEvent.teams || createEmptyTeams(),
      matches: initializedNewEvent.matches || createDefaultMatches(),
      activityLogs: [newLog, ...prev.activityLogs],
    }));
  };

  const handleResetEvent = () => {
    setState(prev => ({
      ...prev,
      currentEvent: INITIAL_EVENT,
      confirmed: INITIAL_EVENT.confirmed || [],
      waiting: INITIAL_EVENT.waiting || [],
      teams: INITIAL_EVENT.teams || createEmptyTeams(),
      matches: INITIAL_EVENT.matches || createDefaultMatches(),
    }));
  };

  const handleDeleteEvent = async (
    eventId: string,
    force = false
  ): Promise<{ ok: boolean; hasActiveRegistrations?: boolean; activeCount?: number; error?: string }> => {
    const targetEvent = state.eventsList.find(e => e.id === eventId);
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    const res = await fetch(
      `/api/admin/events?id=${encodeURIComponent(eventId)}${force ? '&force=true' : ''}`,
      { method: 'DELETE' }
    ).catch(() => null);
    const data = (res ? await res.json().catch(() => null) : null) as {
      ok?: boolean;
      hasActiveRegistrations?: boolean;
      activeCount?: number;
      error?: string;
    } | null;

    if (!res?.ok || !data?.ok) {
      if (!data?.hasActiveRegistrations) {
        showToast('error', data?.error || 'Gagal menghapus event dari database.', 'Hapus Gagal');
      }
      return {
        ok: false,
        hasActiveRegistrations: Boolean(data?.hasActiveRegistrations),
        activeCount: data?.activeCount,
        error: data?.error || 'Gagal menghapus event.',
      };
    }

    syncedEventsRef.current?.delete(eventId);
    const remainingEvents = state.eventsList.filter(e => e.id !== eventId);
    const nextEvent = remainingEvents[0];

    try {
      sessionStorage.setItem(SESSION_EVENTS_CACHE_KEY, JSON.stringify(remainingEvents));
      if (nextEvent) sessionStorage.setItem(SESSION_EVENT_ID_KEY, nextEvent.id);
      else sessionStorage.removeItem(SESSION_EVENTS_CACHE_KEY);
    } catch {
      // ignore
    }

    const newLog: UserActivityLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      userName: adminProfile?.username || 'Admin',
      userWa: 'admin',
      action: 'Deleted Event',
      category: 'auth',
      details: `Removed event "${targetEvent?.title || eventId}".${nextEvent ? ` Active event switched to "${nextEvent.title}".` : ''}`,
    };

    setState(prev =>
      nextEvent
        ? {
            ...prev,
            currentEvent: nextEvent,
            eventsList: remainingEvents,
            confirmed: nextEvent.confirmed || [],
            waiting: nextEvent.waiting || [],
            teams: { ...createEmptyTeams(), ...(nextEvent.teams || {}) },
            matches: nextEvent.matches || createDefaultMatches(),
            activityLogs: [newLog, ...prev.activityLogs],
          }
        : { ...prev, eventsList: [], activityLogs: [newLog, ...prev.activityLogs] }
    );

    void loadAdminRecap();
    showToast('success', `Event "${targetEvent?.title || 'Event'}" berhasil dihapus permanen.`, 'Event Dihapus');
    return { ok: true };
  };

  const handleGenerateTeams = (overrideConfig?: {
    maxTeams?: number;
    maxPlayersPerTeam?: number;
    maxGkPerTeam?: number;
    captainMode?: 'auto' | 'manual';
  }) => {
    if (state.confirmed.length === 0) {
      showToast(
        'warning',
        `Belum ada pemain terkonfirmasi di "${state.currentEvent.title}".`,
        'Skuad Kosong'
      );
      return;
    }

    const maxTeams = Math.min(8, Math.max(2, overrideConfig?.maxTeams ?? state.currentEvent.maxTeams ?? 4));
    const maxPlayersPerTeam = Math.max(
      1,
      overrideConfig?.maxPlayersPerTeam ?? state.currentEvent.maxPlayersPerTeam ?? 9
    );
    const maxGkPerTeam = Math.max(0, overrideConfig?.maxGkPerTeam ?? state.currentEvent.maxGkPerTeam ?? 1);
    const captainMode = overrideConfig?.captainMode ?? state.currentEvent.captainMode ?? 'auto';

    const activeTeamKeys = ALL_TEAM_KEYS.slice(0, maxTeams);
    const { teams: newTeams, leftover } = drawBalancedTeams(
      state.confirmed,
      createEmptyTeams(),
      activeTeamKeys,
      maxPlayersPerTeam,
      maxGkPerTeam
    );
    if (leftover.length) {
      showToast('warning', `${leftover.length} pemain tidak kebagian tim (kapasitas per tim penuh).`, 'Kapasitas Tim');
    }
    // New schedule when team count changed or no score has been entered yet.
    const currentMatches = state.currentEvent.matches || state.matches;
    const teamsInSchedule = new Set(currentMatches.flatMap(m => [m.teamA, m.teamB]));
    const needsSchedule =
      teamsInSchedule.size !== activeTeamKeys.length || currentMatches.every(m => m.scoreA === null && m.scoreB === null);

    activeTeamKeys.forEach(key => {
      const squadMembers: Player[] = [
        ...(newTeams[key].gk ? [newTeams[key].gk!] : []),
        ...newTeams[key].outfield,
      ];
      if (captainMode === 'auto') {
        const shuffledMembers = [...squadMembers].sort(() => Math.random() - 0.5);
        newTeams[key].captain = shuffledMembers[0]?.name || 'Not Assigned';
        newTeams[key].secondCaptain = shuffledMembers[1]?.name || 'Not Assigned';
      } else {
        const prevCapt = state.teams[key]?.captain;
        const prevSecond = state.teams[key]?.secondCaptain;
        const namesInSquad = new Set(squadMembers.map(m => m.name));
        newTeams[key].captain =
          prevCapt && namesInSquad.has(prevCapt) ? prevCapt : squadMembers[0]?.name || 'Not Assigned';
        newTeams[key].secondCaptain =
          prevSecond && namesInSquad.has(prevSecond)
            ? prevSecond
            : squadMembers[1]?.name || 'Not Assigned';
      }
    });

    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        maxTeams,
        maxPlayersPerTeam,
        maxGkPerTeam,
        captainMode,
        teams: newTeams,
        matches: needsSchedule ? roundRobinMatches(activeTeamKeys) : evt.matches,
      }))
    );

    showToast(
      'success',
      `${maxTeams} tim berhasil diundi untuk "${state.currentEvent.title}".`,
      'Pembagian Tim Selesai'
    );
  };

  const handleSetTeamCaptains = (teamKey: TeamKey, captain: string, secondCaptain: string) => {
    setState(prev => {
      const currentTeams = { ...createEmptyTeams(), ...prev.teams };
      const updatedTeams: Record<TeamKey, Team> = {
        ...currentTeams,
        [teamKey]: {
          ...currentTeams[teamKey],
          captain,
          secondCaptain,
        },
      };
      return updateCurrentEventData(prev, evt => ({
        ...evt,
        teams: updatedTeams,
      }));
    });
    showToast('success', `Kapten Tim ${teamKey.toUpperCase()} diperbarui.`, 'Kapten Diperbarui');
  };

  const handleAutoChooseCaptains = () => {
    const maxTeams = Math.min(8, Math.max(2, state.currentEvent.maxTeams ?? 4));
    const activeTeamKeys = ALL_TEAM_KEYS.slice(0, maxTeams);

    const hasAnyPlayers = activeTeamKeys.some(
      k => state.teams[k]?.gk !== null || (state.teams[k]?.outfield.length || 0) > 0
    );

    if (!hasAnyPlayers) {
      showToast('warning', 'Bagikan tim terlebih dahulu sebelum memilih kapten.', 'Belum Ada Tim');
      return;
    }

    const updatedTeams: Record<TeamKey, Team> = { ...createEmptyTeams(), ...state.teams };
    activeTeamKeys.forEach(key => {
      const team = updatedTeams[key];
      const squadMembers: Player[] = [...(team.gk ? [team.gk] : []), ...team.outfield];
      if (squadMembers.length > 0) {
        const shuffled = [...squadMembers].sort(() => Math.random() - 0.5);
        updatedTeams[key] = {
          ...team,
          captain: shuffled[0]?.name || 'Not Assigned',
          secondCaptain: shuffled[1]?.name || 'Not Assigned',
        };
      }
    });

    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        teams: updatedTeams,
      }))
    );

    showToast('success', 'Kapten 1 & 2 dipilih otomatis untuk setiap tim.', 'Kapten Dipilih');
  };

  const handleUpdateScore = (
    matchId: number,
    scoreA: number | null,
    scoreB: number | null,
    status: 'upcoming' | 'live' | 'finished'
  ) => {
    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        matches: (evt.matches || prev.matches).map(m =>
          m.id === matchId ? { ...m, scoreA, scoreB, status } : m
        ),
      }))
    );
  };

  const handleSetConfirmed = (newConfirmed: Player[]) => {
    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        confirmed: newConfirmed,
      }))
    );
  };

  const handleUpdatePlayerStats = (playerId: string, goals: number, assists: number) => {
    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        confirmed: (evt.confirmed || prev.confirmed).map(p =>
          p.id === playerId ? { ...p, goals, assists } : p
        ),
      }))
    );
  };

  const completeAdminSession = useCallback(
    async (profile: AdminProfile) => {
      setIsAdminLoggedIn(true);
      setAdminProfile(profile);
      syncedEventsRef.current = null;
      await refreshEvents(true);
      await loadAdminRecap();
      navigateToPage('admin');
      showToast('success', `Masuk sebagai ${profile.role === 'superadmin' ? 'Superadmin' : 'Admin'} (${profile.username}).`, 'Admin Aktif');
    },
    [refreshEvents, loadAdminRecap, navigateToPage, showToast]
  );

  const handleAdminLogin = async (username: string, pass: string): Promise<boolean> => {
    const res = await fetch('/api/admin/session', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ action: 'login', identifier: username, password: pass }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (res?.ok && data?.admin && data?.profile) {
      await completeAdminSession(data.profile as AdminProfile);
      return true;
    }
    return false;
  };

  const handleAdminLogout = () => {
    void fetch('/api/admin/session', { method: 'DELETE' }).then(() => refreshEvents(true));
    try {
      sessionStorage.setItem(SESSION_ADMIN_KEY, 'false');
      sessionStorage.removeItem(SESSION_EVENTS_CACHE_KEY);
    } catch {
      // ignore
    }
    setAdminRecap(null);
    setAdminProfile(null);
    setIsAdminLoggedIn(false);
    navigateToPage('home');
    showToast('info', 'Keluar dari sesi Admin.', 'Logout');
  };

  const afterAuthenticatedRedirect = (
    account: UserAccount,
    isNewAccount: boolean,
    explicitTargetEvent?: MatchdayEvent | null,
    preferredPosition?: Position,
    skipRedirect?: boolean
  ) => {
    const target = explicitTargetEvent ?? pendingEventForAuth;
    const chosenPos = preferredPosition ?? pendingPositionForAuth;
    setIsLoginModalOpen(false);
    setPendingEventForAuth(null);
    setPendingPositionForAuth(undefined);

    if (skipRedirect) {
      showToast(
        'success',
        isNewAccount
          ? lang === 'en'
            ? `Account ${account.name} created! Continue in the pop-up.`
            : `Akun ${account.name} berhasil dibuat! Lanjutkan di pop-up.`
          : lang === 'en'
            ? `Signed in as ${account.name}.`
            : `Masuk sebagai ${account.name}.`,
        lang === 'en' ? 'Account Ready' : 'Akun Siap'
      );
      return;
    }

    if (target) {
      const latestEvt = state.eventsList.find(e => e.id === target.id) || target;
      if (isUserJoinedEvent(account, latestEvt)) {
        showToast(
          'info',
          lang === 'en'
            ? `You are already registered for "${latestEvt.title}".`
            : `Kamu sudah terdaftar di "${latestEvt.title}".`,
          lang === 'en' ? 'Already Registered' : 'Sudah Terdaftar'
        );
        openEventDetail(latestEvt.id, latestEvt.country);
        return;
      }
      if (latestEvt.status !== 'open' || isEventCompletelyFull(latestEvt)) {
        showToast(
          'error',
          lang === 'en'
            ? `Account ready, but "${latestEvt.title}" is already full.`
            : `Akun siap, namun kuota "${latestEvt.title}" sudah penuh dan tidak dapat mendaftar.`,
          lang === 'en' ? 'Quota Full' : 'Kuota Penuh'
        );
        navigateToPage('user');
        return;
      }
      const avail = getAvailablePositions(latestEvt);
      const desired = chosenPos || account.position;
      const safePos = isSeminarEvent(latestEvt) ? 'FORWARD' : avail.includes(desired) ? desired : avail[0] || desired;
      showToast(
        'success',
        isNewAccount
          ? lang === 'en'
            ? 'Account verified! Please continue to ticket payment.'
            : 'Akun aktif! Silakan lanjutkan pembayaran tiket event.'
          : lang === 'en'
            ? `Welcome back, ${account.name}! Continue to ticket payment.`
            : `Selamat datang kembali, ${account.name}! Lanjutkan pembayaran tiket.`,
        lang === 'en' ? 'Continue to Payment' : 'Lanjut Pembayaran'
      );
      setCheckoutModalEvent({
        event: latestEvt,
        isWaitlist: false,
        initialPosition: safePos,
      });
      return;
    }

    showToast(
      'success',
      isNewAccount
        ? lang === 'en'
          ? `Member account ${account.name} created and active.`
          : `Akun member ${account.name} berhasil dibuat dan aktif.`
        : lang === 'en'
          ? `Welcome back, ${account.name}!`
          : `Selamat datang kembali, ${account.name}!`,
      isNewAccount ? (lang === 'en' ? 'Account Active' : 'Akun Aktif') : lang === 'en' ? 'Signed In' : 'Berhasil Masuk'
    );
    navigateToPage('user');
  };

  // Email-only Member Login (checked by the server)
  /** Passwordless login: call after the email OTP was verified. 'new' = no account yet, show the profile form. */
  const handleEmailLogin = async (
    email: string,
    preferredPosition?: Position,
    explicitTargetEvent?: MatchdayEvent | null,
    opts?: { skipRedirect?: boolean }
  ): Promise<OtpLoginResult> => {
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ action: 'login', email: email.trim().toLowerCase() }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (data?.needProfile) return 'new';
    if (!data?.ok || !data.member) {
      if (data?.error) {
        showToast('error', data.error, 'Login Ditolak');
      }
      return 'error';
    }
    const member = data.member as MemberState;
    applyMemberState(member);
    logActivity(member.account.name, member.account.wa, 'User Login (Email OTP)', 'auth', `Signed in via email ${member.account.email}`, member.account.email);
    afterAuthenticatedRedirect(member.account, false, explicitTargetEvent, preferredPosition, opts?.skipRedirect);
    return 'ok';
  };

  // Backward-compatible wrapper
  const handleUserLogin = async (phoneOrAccount: UserAccount | string, password?: string): Promise<boolean> => {
    if (typeof phoneOrAccount === 'object') {
      setCurrentUserAccount(phoneOrAccount);
      afterAuthenticatedRedirect(phoneOrAccount, false);
      return true;
    }
    return (await handleEmailLogin(phoneOrAccount)) === 'ok';
  };

  // Registration / Google-OTP login: the server only accepts an email that just passed OTP.
  const handleCompleteRegistrationOrGoogleAuth = async (
    payload: RegistrationOrGooglePayload,
    preferredPosition?: Position,
    explicitTargetEvent?: MatchdayEvent | null,
    opts?: { skipRedirect?: boolean }
  ) => {
    const { avatarFile, ...accountPayload } = payload;
    const res = await fetch('/api/members', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ action: 'register', ...accountPayload, position: preferredPosition || accountPayload.position }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (!data?.ok || !data.member) {
      showToast('error', data?.error || 'Gagal menyimpan akun ke server.', 'Pendaftaran Gagal');
      return;
    }
    let member = data.member as MemberState;

    if (avatarFile) {
      try {
        const form = new FormData();
        const blob = await resizeImage(avatarFile, 512);
        form.append('file', new File([blob], blob.type === 'image/webp' ? 'avatar.webp' : 'avatar.jpg', { type: blob.type || 'image/webp' }));
        const avRes = await fetch('/api/members/avatar', { method: 'POST', body: form });
        const avData = await avRes.json().catch(() => null);
        if (avRes.ok && avData?.ok && avData.member) {
          member = avData.member as MemberState;
        }
      } catch {
        // Fallback: MandatoryAvatarGate will prompt if avatar upload failed
      }
    }

    applyMemberState(member);
    logActivity(
      member.account.name,
      member.account.wa,
      payload.authProvider === 'google' ? 'Google OTP Login' : 'Created Member Account',
      'auth',
      `Verified email OTP (${member.account.email})`,
      member.account.email
    );
    afterAuthenticatedRedirect(member.account, member.tickets.length === 0, explicitTargetEvent, preferredPosition, opts?.skipRedirect);
  };

  const handleUserLogout = () => {
    void fetch('/api/members', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ action: 'logout' }) });
    applyMemberState(null);
    navigateToPage('home');
    showToast('info', 'Berhasil keluar dari akun member.', 'Keluar');
  };

  const handleResetAll = () => {
    cancelRegistration({ eventId: state.currentEvent.id });
    const emptyTeams = createEmptyTeams();
    const resetMatches = createDefaultMatches();

    setState(prev => {
      const next = updateCurrentEventData(prev, evt => ({
        ...evt,
        confirmed: [],
        waiting: [],
        teams: emptyTeams,
        matches: resetMatches,
      }));
      return {
        ...next,
        activityLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            userName: 'Admin',
            userWa: 'admin',
            action: 'Event Data Reset',
            category: 'auth',
            details: `Cleared all participants, squads & matches for "${prev.currentEvent.title}"`,
          },
          ...prev.activityLogs,
        ],
      };
    });
  };

  const handleResetMatchesOnly = () => {
    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        matches: (evt.matches || prev.matches).map(m => ({
          ...m,
          scoreA: null,
          scoreB: null,
          status: 'upcoming' as const,
        })),
      }))
    );
  };

  const handleResetTeamsOnly = () => {
    setState(prev =>
      updateCurrentEventData(prev, evt => ({
        ...evt,
        teams: createEmptyTeams(),
      }))
    );
  };

  const activeUserAccount: UserAccount = currentUserAccount ||
    state.userAccounts[0] || {
    id: 'acc-default',
    name: 'Nuri Prayoga',
    email: 'nuri.prayoga@gmail.com',
    wa: '08121000000',
    year: 1996,
    position: 'FORWARD',
    address: 'Sukajadi, Batam',
    registeredAt: '15:10 WIB',
    ticketId: 'FYP-TKT-1000',
    joinedEventIds: ['evt-fyp-01'],
  };

  // Called after MidtransModal finished: the server has already recorded payment + registration.
  const handleUserJoinEvent = (
    eventToJoin: MatchdayEvent,
    paymentDetails?: {
      orderId: string;
      paidAmount: number;
      method: string;
      position?: Position;
      isWaitlist?: boolean;
    }
  ) => {
    void refreshEvents(!isAdminLoggedIn);
    showToast(
      'success',
      paymentDetails?.isWaitlist
        ? `Pembayaran berhasil, kamu masuk Waiting List "${eventToJoin.title}".`
        : `Pembayaran berhasil! Tiket QR "${eventToJoin.title}" ada di Dashboard kamu.`,
      'Tiket Aktif'
    );
  };

  return (
    <PoboContext.Provider
      value={{
        state,
        isHydrated,
        isSessionReady,
        isEventsLoaded,
        isCustomReloading,
        triggerCustomReload,
        country,
        lang,
        setLang,
        contentTheme,
        toggleContentTheme: () => {
          setContentTheme(prev => {
            const next = prev === 'light' ? 'dark' : 'light';
            try {
              localStorage.setItem('pobo_arena_theme', next);
            } catch {
              // ignore
            }
            return next;
          });
        },
        switchCountry,
        searchQuery,
        setSearchQuery,
        isAdminLoggedIn,
        adminProfile,
        setAdminProfile,
        completeAdminSession,
        currentUserAccount,
        activeUserAccount,
        isLoginModalOpen,
        isRegisterModalOpen,
        setIsLoginModalOpen,
        setIsRegisterModalOpen,
        setCurrentUserAccount,
        navigateToPage,
        openEventDetail,
        quickModalEvent,
        quickModalInviteCode,
        openEventPopup,
        closeEventPopup,
        openAuthModal,
        triggerEventJoin,
        showToast,
        requestConfirm,
        handleSelectEvent,
        handleAddConfirmed,
        handleAddWaiting,
        handleRemoveConfirmed,
        handleRemoveWaiting,
        handlePromoteWaiting,
        handleUpdateEvent,
        handlePostNewEvent,
        handleDeleteEvent,
        handleResetEvent,
        handleGenerateTeams,
        handleSetTeamCaptains,
        handleAutoChooseCaptains,
        handleUpdateScore,
        handleSetConfirmed,
        handleUpdatePlayerStats,
        handleAdminLogin,
        handleAdminLogout,
        handleEmailLogin,
        handleUserLogin,
        handleUserLogout,
        handleResetAll,
        handleResetMatchesOnly,
        handleResetTeamsOnly,
        handleUserJoinEvent,
        memberTickets,
        pendingOrders,
        memberStats,
        applyMemberState,
        refreshMember,
        refreshEvents,
        adminRecap,
        loadAdminRecap,
      }}
    >
      <div
        data-pobo-theme={contentTheme}
        className="pobo-root min-h-screen flex flex-col font-sans selection:bg-[var(--pobo-accent)] selection:text-white"
      >
        <ScrollProgressBar />
        <CustomReloadOverlay isReloading={isCustomReloading} onTriggerReload={triggerCustomReload} />
        <div className="flex-1 flex flex-col">{children}</div>

        <SiteFooter />

        {/* Unified Member Auth / Google / Sign-Up / Admin Modal */}
        <LoginModal
          isOpen={isLoginModalOpen}
          initialMode={authModalMode}
          targetEvent={pendingEventForAuth}
          country={pendingEventForAuth?.country || country}
          lang={lang}
          userAccounts={state.userAccounts}
          onClose={() => {
            setIsLoginModalOpen(false);
            setPendingEventForAuth(null);
            setPendingPositionForAuth(undefined);
          }}
          onAdminLogin={handleAdminLogin}
          onEmailLogin={email => handleEmailLogin(email)}
          onCompleteRegistrationOrGoogleAuth={payload => handleCompleteRegistrationOrGoogleAuth(payload)}
          onNotify={showToast}
        />

        {/* Smooth Pop-Up Quick Event Form & Direct-to-Detail Modal */}
        <EventQuickModal
          event={quickModalEvent}
          initialInviteCode={quickModalInviteCode}
          lang={lang}
          currentUser={currentUserAccount}
          userAccounts={state.userAccounts}
          onClose={closeEventPopup}
          onOpenEventDetail={openEventDetail}
          onProceedToPayment={(evt, pos, opts) => triggerEventJoin(evt, pos, opts)}
          onEmailLogin={(email, pos, opts) => handleEmailLogin(email, pos, quickModalEvent, opts)}
          onCompleteRegistrationOrGoogleAuth={(payload, pos, opts) =>
            handleCompleteRegistrationOrGoogleAuth(payload, pos, quickModalEvent, opts)
          }
          onJoinTeamSuccess={() => {
            void refreshEvents(!isAdminLoggedIn);
            navigateToPage('user');
          }}
          onNotify={showToast}
        />

        {/* Global Midtrans / Regional Checkout Modal when joining an Event */}
        {checkoutModalEvent && currentUserAccount && (
          <MidtransModal
            player={{
              name: currentUserAccount.name,
              email: currentUserAccount.email,
              year: currentUserAccount.year,
              position: checkoutModalEvent.initialPosition || currentUserAccount.position,
              wa: currentUserAccount.wa,
              address: currentUserAccount.address,
              paidAmount: checkoutModalEvent.event.price || 50000,
            }}
            amount={checkoutModalEvent.event.price || 50000}
            eventId={checkoutModalEvent.event.id}
            eventTitle={checkoutModalEvent.event.title}
            event={checkoutModalEvent.event}
            isWaitlist={false}
            country={checkoutModalEvent.event.country || country}
            lang={lang}
            initialPosition={checkoutModalEvent.initialPosition || currentUserAccount.position}
            allowPositionSelect={!isSeminarEvent(checkoutModalEvent.event)}
            isNonFootball={isSeminarEvent(checkoutModalEvent.event)}
            isTeamTournament={isTeamTournament(checkoutModalEvent.event)}
            teamName={checkoutModalEvent.teamName}
            onSuccess={({ orderId, paidAmount, method, position, isWaitlist }) => {
              handleUserJoinEvent(checkoutModalEvent.event, {
                orderId,
                paidAmount,
                method,
                position: position || currentUserAccount.position,
                isWaitlist,
              });
              setCheckoutModalEvent(null);
              navigateToPage('user');
            }}
            onClose={() => setCheckoutModalEvent(null)}
          />
        )}

        {/* In-App Confirmation Modal */}
        <ConfirmModal
          isOpen={confirmModalConfig.isOpen}
          title={confirmModalConfig.title}
          message={confirmModalConfig.message}
          confirmLabel={confirmModalConfig.confirmLabel}
          cancelLabel={confirmModalConfig.cancelLabel}
          isDestructive={confirmModalConfig.isDestructive}
          onConfirm={confirmModalConfig.onConfirm}
          onClose={() => setConfirmModalConfig(prev => ({ ...prev, isOpen: false }))}
        />

        {/* Mandatory Face Avatar Gate for logged-in members without profile photo */}
        {isSessionReady && currentUserAccount && !currentUserAccount.avatarUrl && pathname !== '/admin' && <MandatoryAvatarGate />}

        {/* In-App Toast Container */}
        <ToastContainer toasts={toasts} onDismiss={removeToast} />
      </div>
    </PoboContext.Provider>
  );
};
