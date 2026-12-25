import type { CountryCode, LocaleLang, MatchdayEvent } from '../types';

export const SUPPORTED_COUNTRIES: CountryCode[] = ['id', 'sg', 'my'];

export function isValidCountry(val: string | undefined | null): val is CountryCode {
  return val === 'id' || val === 'sg' || val === 'my';
}

export interface CountryConfig {
  code: CountryCode;
  shortLabel: string;
  name: Record<LocaleLang, string>;
  currency: 'IDR' | 'SGD' | 'MYR';
  currencySymbol: string;
  defaultLang: LocaleLang;
  timezone: string;
  phonePlaceholder: string;
  cityPlaceholder: string;
  heroTitle: Record<LocaleLang, string>;
  heroSubtitle: Record<LocaleLang, string>;
  heroImage: string;
}

export const COUNTRY_CONFIGS: Record<CountryCode, CountryConfig> = {
  id: {
    code: 'id',
    shortLabel: 'ID',
    name: {
      id: 'Indonesia',
      en: 'Indonesia',
    },
    currency: 'IDR',
    currencySymbol: 'Rp',
    defaultLang: 'id',
    timezone: 'WIB',
    phonePlaceholder: '08123456789',
    cityPlaceholder: 'Batam Center',
    heroTitle: {
      id: 'POBO ARENA INDONESIA',
      en: 'POBO ARENA INDONESIA',
    },
    heroSubtitle: {
      id: 'Hub resmi matchday mini soccer, turnamen, dan sesi komunitas di Indonesia dengan kuota real-time, pengundian tim otomatis, dan arsip dokumentasi.',
      en: 'Official mini-soccer matchday, tournament, and community hub across Indonesia with live quota tracking, automated team draw, and match archives.',
    },
    heroImage: '/images/events/hero-stadium-night.webp',
  },
  sg: {
    code: 'sg',
    shortLabel: 'SG',
    name: {
      id: 'Singapura',
      en: 'Singapore',
    },
    currency: 'SGD',
    currencySymbol: 'S$',
    defaultLang: 'en',
    timezone: 'SGT',
    phonePlaceholder: '81234567',
    cityPlaceholder: 'Kallang, Singapore',
    heroTitle: {
      id: 'POBO ARENA SINGAPURA',
      en: 'POBO ARENA SINGAPORE',
    },
    heroSubtitle: {
      id: 'Sesi matchday 7v7, turnamen floodlight, dan workshop komunitas POBO ARENA di Singapura dengan pembagian tim otomatis dan tiket digital.',
      en: '7v7 matchday sessions, floodlight tournaments, and community workshops across Singapore with instant team balancing and digital passes.',
    },
    heroImage: '/images/events/singapore-pitch.webp',
  },
  my: {
    code: 'my',
    shortLabel: 'MY',
    name: {
      id: 'Malaysia',
      en: 'Malaysia',
    },
    currency: 'MYR',
    currencySymbol: 'RM',
    defaultLang: 'en',
    timezone: 'MYT',
    phonePlaceholder: '0123456789',
    cityPlaceholder: 'Johor Bahru',
    heroTitle: {
      id: 'POBO ARENA MALAYSIA',
      en: 'POBO ARENA MALAYSIA',
    },
    heroSubtitle: {
      id: 'Komunitas mini soccer dan event olahraga lintas kota di Malaysia dengan klasemen langsung dan arsip foto setiap matchday.',
      en: 'Mini-soccer community sessions and sports events across Malaysia with live standings and full matchday photo archives.',
    },
    heroImage: '/images/events/matchday-turf.webp',
  },
};

export function formatEventPrice(amount: number, country: CountryCode = 'id'): string {
  const safeCountry: CountryCode = isValidCountry(country) ? country : 'id';
  if (safeCountry === 'sg') {
    return `S$ ${amount.toLocaleString('en-SG')}`;
  }
  if (safeCountry === 'my') {
    return `RM ${amount.toLocaleString('en-MY')}`;
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export function getCategoryLabel(
  category: MatchdayEvent['category'] | undefined,
  title: string = '',
  lang: LocaleLang = 'id'
): string {
  const cat = category || 'football';
  const lower = title.toLowerCase();
  if (cat === 'coaching' || lower.includes('coaching') || lower.includes('clinic')) {
    return 'Coaching Clinic';
  }
  if (cat === 'workshop' || lower.includes('workshop') || lower.includes('digital')) {
    return 'Workshop';
  }
  if (cat === 'community' || lower.includes('community') || lower.includes('networking') || lower.includes('meetup')) {
    return lang === 'en' ? 'Community' : 'Komunitas';
  }
  if (cat === 'tournament' || lower.includes('championship') || lower.includes('cup') || lower.includes('tournament')) {
    return lang === 'en' ? 'Tournament' : 'Turnamen';
  }
  return 'Matchday';
}

export const TRANSLATIONS = {
  id: {
    navEvents: 'Event',
    communityPick: 'Pilih grup WhatsApp komunitas sesuai negaramu.',
    navArchive: 'Arsip',
    navMyAccount: 'Akun Saya',
    navAdmin: 'Admin',
    btnSignIn: 'Masuk',
    btnSignUp: 'Buat Akun',
    btnSignOut: 'Keluar',
    btnExitAdmin: 'Keluar Admin',
    activeSessions: 'Event Aktif',
    openRegistration: 'Pendaftaran Dibuka',
    liveNow: 'Sedang Berlangsung',
    fullWaitlist: 'Kuota Penuh',
    closedReg: 'Pendaftaran Ditutup',
    completedArchive: 'Selesai · Arsip',
    registeredLabel: 'Pendaftar',
    spotsLeft: 'kursi tersisa',
    waitlistPlayers: 'pemain di daftar tunggu',
    outfieldLabel: 'Outfield',
    gkLabel: 'Kiper',
    perPlayer: '/ pemain',
    perTeam: '/ tim',
    perParticipant: '/ peserta',
    registerTeamCta: 'Daftarkan Tim',
    joinByInviteCta: 'Gabung via Invite',
    teamsRegisteredLabel: 'Tim Terdaftar',
    formatFunMatch: 'Fun Match · Acak Tim',
    formatSeminar: 'Seminar / Workshop · Absensi QR',
    formatTeamTournament: 'Turnamen · Daftar Per Tim',
    catCoaching: 'Coaching',
    ctaRegister: 'Daftar Ikut Event',
    ctaQuickJoin: 'Klik untuk Daftar',
    ctaWaitlist: 'Daftar Waiting List',
    ctaWaitlistShort: 'Waiting List',
    ctaJoinShort: 'Daftar',
    ctaMyTicket: 'Lihat Tiket Saya',
    ctaViewSquad: 'Lihat Skuad',
    ctaEventDetail: 'Lihat Detail Event',
    ctaEventDetailShort: 'Detail Event',
    carouselBadge: 'Event Aktif Unggulan',
    carouselTitle: 'Sorotan Event Berjalan',
    carouselSubtitle: 'Banner bergeser otomatis. Klik salah satu banner untuk membuka pop-up pendaftaran cepat atau langsung ke detail event.',
    upcomingTitle: 'Jadwal Event Aktif',
    upcomingSubtitle: 'Klik kartu event mana saja untuk membuka form pendaftaran pop-up atau lihat detail jadwal, tim, dan klasemen.',
    noActiveEventsTitle: 'Belum ada event dengan slot tersedia',
    noActiveEventsDesc: 'Semua slot event sedang penuh atau belum ada jadwal baru. Pantau terus untuk penambahan slot berikutnya.',
    archiveSectionTitle: 'Arsip & Dokumentasi Matchday',
    archiveSectionSubtitle: 'Lihat rekap pemain, pembagian tim, pencetak gol, hasil skor, serta galeri foto sesi sebelumnya.',
    viewAllArchive: 'Lihat Semua Arsip',
    viewRecapGallery: 'Lihat Rekap & Galeri',
    championPrefix: 'Juara',
    photosCountLabel: 'Foto',
    playersCountLabel: 'Pemain',
    alreadyJoinedBadge: 'Terdaftar',
    archivePageTitle: 'Arsip & Dokumentasi Event',
    archivePageSubtitle: 'Riwayat sesi POBO ARENA lengkap dengan daftar pemain, pembagian tim, skor, dan galeri foto.',
    filterCompleted: 'Selesai',
    filterAll: 'Semua Event',
    noArchiveEmpty: 'Belum ada event yang berstatus selesai di arsip untuk wilayah ini.',
    archiveCardCta: 'Lihat Skor, Skuad & Foto',
    backToList: 'Kembali ke Daftar Event',
    backToArchive: 'Kembali ke Arsip',
    copyLink: 'Salin Link',
    linkCopied: 'Link Tersalin',
    filledQuotaOf: 'Terisi',
    fromQuota: 'dari',
    quotaUnit: 'kuota',
    tabSchedule: 'Jadwal & Klasemen',
    tabSquads: 'Pembagian Tim',
    tabPlayers: 'Pemain & Top Skor',
    tabGallery: 'Galeri Foto',
    tabParticipants: 'Daftar Peserta',
    quickPopupTitle: 'Pendaftaran Cepat Event',
    quickPopupGoDetail: 'Buka Halaman Detail Event (Jadwal, Tim & Skor)',
    quickPopupContinuePay: 'Lanjut ke Pembayaran Tiket',
    quickPopupNeedAuth: 'Isi data akun di bawah untuk daftar event ini, verifikasi OTP Gmail, lalu lanjut pembayaran.',
    quickPopupLoggedInAs: 'Masuk sebagai',
    quickPopupPositionLabel: 'Pilih Posisi Bermain',
    quickPopupJoinedBanner: 'Kamu sudah terdaftar di event ini.',
    orUseEmail: 'atau gunakan email',
    continueWithGoogle: 'Lanjutkan dengan Google (OTP Gmail)',
    loginTab: 'Masuk',
    signupTab: 'Buat Akun',
    min8Chars: 'Min. 8 karakter',
    upperCase: 'Huruf besar (A-Z)',
    lowerCase: 'Huruf kecil (a-z)',
    numberChar: 'Angka (0-9)',
    specialChar: 'Simbol spesial (@#$)',
    searchPlaceholder: 'Cari event seru, venue, atau matchday...',
    catAll: 'Semua Kategori',
    catFootball: 'Mini Soccer & Matchday',
    catTournament: 'Turnamen',
    catWorkshop: 'Workshop & Creator',
    catCommunity: 'Komunitas',
    startsFrom: 'Harga Tiket',
    buyTicket: 'Beli Tiket',
    selectTicketTier: 'Pilih Kategori Tiket',
    outfieldTier: 'Outfield Pass',
    gkTier: 'Goalkeeper (GK) Pass',
    generalTier: 'General Session Pass',
    hostedBy: 'Diselenggarakan oleh',
    verifiedCommunity: 'Komunitas Terverifikasi',
    instantETicket: 'E-Ticket instan · QRIS · Virtual Account · Midtrans Snap',
    almostFull: 'Hampir Penuh',
    availableStatus: 'Tiket Tersedia',
    searchEmptyTitle: 'Tidak ada event yang sesuai pencarian',
    resetFilter: 'Reset Filter',
    footerTagline: 'Platform ticketing matchday, turnamen olahraga, dan komunitas creator di Asia Tenggara.',
    footerExplore: 'Jelajah Platform',
    footerRegions: 'Wilayah Aktif',
    footerPayments: 'Metode Pembayaran',
    footerHelp: 'Bantuan',
    breadcrumbEvent: 'Jelajah Event',
  },
  en: {
    navEvents: 'Events',
    communityPick: 'Choose the community WhatsApp group for your country.',
    navArchive: 'Archive',
    navMyAccount: 'My Account',
    navAdmin: 'Admin',
    btnSignIn: 'Sign In',
    btnSignUp: 'Sign Up',
    btnSignOut: 'Sign Out',
    btnExitAdmin: 'Exit Admin',
    activeSessions: 'Active Events',
    openRegistration: 'Registration Open',
    liveNow: 'Live Now',
    fullWaitlist: 'Quota Full',
    closedReg: 'Registration Closed',
    completedArchive: 'Completed · Archive',
    registeredLabel: 'Registered',
    spotsLeft: 'spots left',
    waitlistPlayers: 'players on waiting list',
    outfieldLabel: 'Outfield',
    gkLabel: 'GK',
    perPlayer: '/ player',
    perTeam: '/ team',
    perParticipant: '/ participant',
    registerTeamCta: 'Register Team',
    joinByInviteCta: 'Join via Invite',
    teamsRegisteredLabel: 'Teams Registered',
    formatFunMatch: 'Fun Match · Random Draw',
    formatSeminar: 'Seminar / Workshop · QR Check-in',
    formatTeamTournament: 'Tournament · Team Entry',
    catCoaching: 'Coaching',
    ctaRegister: 'Register Event',
    ctaQuickJoin: 'Click to Register',
    ctaWaitlist: 'Join Waiting List',
    ctaWaitlistShort: 'Waiting List',
    ctaJoinShort: 'Register',
    ctaMyTicket: 'View My Ticket',
    ctaViewSquad: 'View Squad',
    ctaEventDetail: 'View Event Details',
    ctaEventDetailShort: 'Details',
    carouselBadge: 'Featured Active Events',
    carouselTitle: 'Active Event Highlights',
    carouselSubtitle: 'Auto-sliding showcase. Click any banner to open the quick registration pop-up or jump straight to full details.',
    upcomingTitle: 'Active Event Schedule',
    upcomingSubtitle: 'Click any event card to open the quick registration pop-up or view full fixtures, squads, and standings.',
    noActiveEventsTitle: 'No open events available right now',
    noActiveEventsDesc: 'All current event slots are full or no new matchday is open yet. Check back soon for additional slots.',
    archiveSectionTitle: 'Archive & Matchday Gallery',
    archiveSectionSubtitle: 'Browse past squads, team allocations, goalscorers, final scores, and event photo galleries.',
    viewAllArchive: 'View All Archive',
    viewRecapGallery: 'View Recap & Gallery',
    championPrefix: 'Winner',
    photosCountLabel: 'Photos',
    playersCountLabel: 'Players',
    alreadyJoinedBadge: 'Joined',
    archivePageTitle: 'Event Archive & Documentation',
    archivePageSubtitle: 'Past POBO ARENA sessions complete with player rosters, team lineups, match scores, and photo galleries.',
    filterCompleted: 'Completed',
    filterAll: 'All Events',
    noArchiveEmpty: 'No completed events in archive for this region yet.',
    archiveCardCta: 'View Scores, Squads & Photos',
    backToList: 'Back to Events',
    backToArchive: 'Back to Archive',
    copyLink: 'Copy Link',
    linkCopied: 'Link Copied',
    filledQuotaOf: 'Filled',
    fromQuota: 'of',
    quotaUnit: 'slots',
    tabSchedule: 'Schedule & Standings',
    tabSquads: 'Team Squads',
    tabPlayers: 'Players & Top Scorers',
    tabGallery: 'Photo Gallery',
    tabParticipants: 'Participants List',
    quickPopupTitle: 'Quick Event Registration',
    quickPopupGoDetail: 'Go to Full Event Detail (Fixtures, Teams & Scores)',
    quickPopupContinuePay: 'Continue to Ticket Payment',
    quickPopupNeedAuth: 'Complete your member details below, verify Gmail OTP, and proceed directly to payment.',
    quickPopupLoggedInAs: 'Signed in as',
    quickPopupPositionLabel: 'Select Playing Position',
    quickPopupJoinedBanner: 'You are already registered for this event.',
    orUseEmail: 'or use email',
    continueWithGoogle: 'Continue with Google (Gmail OTP)',
    loginTab: 'Sign In',
    signupTab: 'Create Account',
    min8Chars: 'Min. 8 characters',
    upperCase: 'Uppercase (A-Z)',
    lowerCase: 'Lowercase (a-z)',
    numberChar: 'Number (0-9)',
    specialChar: 'Special symbol (@#$)',
    searchPlaceholder: 'Search events, venues, or matchdays...',
    catAll: 'All Categories',
    catFootball: 'Mini Soccer & Matchday',
    catTournament: 'Tournaments',
    catWorkshop: 'Workshops & Creator',
    catCommunity: 'Community',
    startsFrom: 'Ticket Price',
    buyTicket: 'Buy Ticket',
    selectTicketTier: 'Select Ticket Category',
    outfieldTier: 'Outfield Pass',
    gkTier: 'Goalkeeper (GK) Pass',
    generalTier: 'General Session Pass',
    hostedBy: 'Hosted by',
    verifiedCommunity: 'Verified Community',
    instantETicket: 'Instant E-Ticket · QRIS · Bank Transfer · Cards',
    almostFull: 'Almost Full',
    availableStatus: 'Available',
    searchEmptyTitle: 'No events match your current filter',
    resetFilter: 'Reset Filter',
    footerTagline: 'Matchday ticketing, sports tournaments, and creator community hub across Southeast Asia.',
    footerExplore: 'Explore',
    footerRegions: 'Active Regions',
    footerPayments: 'Payment Methods',
    footerHelp: 'Help',
    breadcrumbEvent: 'Explore Events',
  },
} as const;

export type AppCopy = (typeof TRANSLATIONS)['id'];

type Copy = (typeof TRANSLATIONS)[LocaleLang];
let copyOverrides: Partial<Record<LocaleLang, Record<string, string>>> = {};
const mergedCopy = new Map<LocaleLang, Copy>();

/** Admin-edited texts from the CMS; replaces any built-in string with the same key. */
export function setCopyOverrides(next: Partial<Record<LocaleLang, Record<string, string>>>) {
  if (next === copyOverrides) return;
  copyOverrides = next;
  mergedCopy.clear();
}

export function getCopy(lang: LocaleLang): Copy {
  const l: LocaleLang = TRANSLATIONS[lang] ? lang : 'id';
  let copy = mergedCopy.get(l);
  if (!copy) {
    copy = { ...TRANSLATIONS[l], ...copyOverrides[l] } as Copy;
    mergedCopy.set(l, copy);
  }
  return copy;
}
