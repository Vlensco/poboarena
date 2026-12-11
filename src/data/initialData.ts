import { ALL_TEAM_KEYS, AppState, Match, MatchdayEvent, Player, Team, TeamKey } from '../types';

export function createEmptyTeams(): Record<TeamKey, Team> {
  return {
    green: {
      key: 'green',
      name: 'Green Machine',
      color: 'emerald',
      bgClass: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
      borderClass: 'border-emerald-500',
      textClass: 'text-emerald-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    },
    orange: {
      key: 'orange',
      name: 'Orange Force',
      color: 'amber',
      bgClass: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
      borderClass: 'border-amber-500',
      textClass: 'text-amber-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    },
    red: {
      key: 'red',
      name: 'Red Panthers',
      color: 'rose',
      bgClass: 'bg-rose-500/10 border-rose-500/30 text-rose-400',
      borderClass: 'border-rose-500',
      textClass: 'text-rose-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    },
    blue: {
      key: 'blue',
      name: 'Blue Titans',
      color: 'sky',
      bgClass: 'bg-sky-500/10 border-sky-500/30 text-sky-400',
      borderClass: 'border-sky-500',
      textClass: 'text-sky-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    },
    purple: {
      key: 'purple',
      name: 'Purple Royals',
      color: 'purple',
      bgClass: 'bg-purple-500/10 border-purple-500/30 text-purple-400',
      borderClass: 'border-purple-500',
      textClass: 'text-purple-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    },
    yellow: {
      key: 'yellow',
      name: 'Yellow Sparks',
      color: 'yellow',
      bgClass: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400',
      borderClass: 'border-yellow-500',
      textClass: 'text-yellow-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    },
    cyan: {
      key: 'cyan',
      name: 'Cyan Falcons',
      color: 'cyan',
      bgClass: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400',
      borderClass: 'border-cyan-500',
      textClass: 'text-cyan-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    },
    pink: {
      key: 'pink',
      name: 'Pink Strikers',
      color: 'pink',
      bgClass: 'bg-pink-500/10 border-pink-500/30 text-pink-400',
      borderClass: 'border-pink-500',
      textClass: 'text-pink-400',
      captain: 'Not Assigned',
      secondCaptain: 'Not Assigned',
      gk: null,
      outfield: []
    }
  };
}

export function createDefaultMatches(startHour: number = 16): Match[] {
  const h1 = String(startHour).padStart(2, '0');
  const h2 = String(startHour + 1).padStart(2, '0');
  const h3 = String(startHour + 2).padStart(2, '0');
  return [
    { id: 1, time: `${h1}:00 - ${h1}:25`, teamA: 'green', teamB: 'orange', scoreA: null, scoreB: null, status: 'upcoming' },
    { id: 2, time: `${h1}:30 - ${h1}:55`, teamA: 'red', teamB: 'blue', scoreA: null, scoreB: null, status: 'upcoming' },
    { id: 3, time: `${h2}:00 - ${h2}:25`, teamA: 'green', teamB: 'red', scoreA: null, scoreB: null, status: 'upcoming' },
    { id: 4, time: `${h2}:30 - ${h2}:55`, teamA: 'orange', teamB: 'blue', scoreA: null, scoreB: null, status: 'upcoming' },
    { id: 5, time: `${h3}:00 - ${h3}:25`, teamA: 'green', teamB: 'blue', scoreA: null, scoreB: null, status: 'upcoming' },
    { id: 6, time: `${h3}:30 - ${h3}:55`, teamA: 'orange', teamB: 'red', scoreA: null, scoreB: null, status: 'upcoming' }
  ];
}

export function allocateTeamsFromPlayers(
  players: Player[],
  maxTeams: number = 4,
  maxPlayersPerTeam: number = 9,
  maxGkPerTeam: number = 1
): Record<TeamKey, Team> {
  const teams = createEmptyTeams();
  const gks = players.filter(p => p.position === 'GK');
  const outfielders = players.filter(p => p.position !== 'GK');
  const activeCount = Math.max(2, Math.min(8, maxTeams));
  const teamKeys = ALL_TEAM_KEYS.slice(0, activeCount);

  if (maxGkPerTeam > 0) {
    teamKeys.forEach((key, idx) => {
      if (gks[idx]) {
        teams[key].gk = gks[idx];
      }
    });
  }

  outfielders.forEach((p, idx) => {
    const targetTeam = teamKeys[idx % teamKeys.length];
    if (teams[targetTeam].outfield.length < maxPlayersPerTeam) {
      teams[targetTeam].outfield.push(p);
    }
  });

  // Automatically pick 1st Captain and 2nd Captain for each active team
  teamKeys.forEach(key => {
    const roster = [
      ...(teams[key].gk ? [teams[key].gk!] : []),
      ...teams[key].outfield
    ];
    teams[key].captain = roster[0]?.name || 'Not Assigned';
    teams[key].secondCaptain = roster[1]?.name || 'Not Assigned';
  });

  return teams;
}

export const INITIAL_TEAMS = createEmptyTeams();

export const INITIAL_MATCHES: Match[] = [
  { id: 1, time: '16:00 - 16:25', teamA: 'green', teamB: 'orange', scoreA: 2, scoreB: 1, status: 'finished' },
  { id: 2, time: '16:30 - 16:55', teamA: 'red', teamB: 'blue', scoreA: 0, scoreB: 0, status: 'finished' },
  { id: 3, time: '17:00 - 17:25', teamA: 'green', teamB: 'red', scoreA: 1, scoreB: 2, status: 'finished' },
  { id: 4, time: '17:30 - 17:55', teamA: 'orange', teamB: 'blue', scoreA: 3, scoreB: 1, status: 'finished' },
  { id: 5, time: '18:00 - 18:25', teamA: 'green', teamB: 'blue', scoreA: null, scoreB: null, status: 'live' },
  { id: 6, time: '18:30 - 18:55', teamA: 'orange', teamB: 'red', scoreA: null, scoreB: null, status: 'upcoming' }
];

export const GALLERY_PHOTO_PRESETS: string[] = [
  '/images/events/hero-stadium-night.webp',
  '/images/events/matchday-turf.webp',
  '/images/events/singapore-pitch.webp',
  '/images/events/championship-cup.webp',
  '/images/events/digital-workshop.webp',
  '/images/events/community-networking.webp',
];

export function generateSeedPlayers(outfieldCount: number = 34, gkCount: number = 3, prefix: string = 'ply'): Player[] {
  const outfieldNames = [
    'Nuri Prayoga', 'Andi Pratama', 'Budi Santoso', 'Rian Hidayat', 'Fajar Ramadhan',
    'Dedi Kurnia', 'Bayu Nugroho', 'Ahmad Dani', 'Rizky Billar', 'Hendra Gunawan',
    'Taufik Hidayat', 'Ilham Akbar', 'Riko Simanjuntak', 'Egy Maulana', 'Witan Sulaeman',
    'Marselino Ferdinan', 'Asnawi Mangkualam', 'Pratama Arhan', 'Rizky Ridho', 'Marc Klok',
    'Ricky Kambuaya', 'Yance Sayuri', 'Yakob Sayuri', 'Saddil Ramdani', 'Dimas Drajad',
    'Ramadhan Sananta', 'Hokky Caraka', 'Dendy Sulistyawan', 'Ivar Jenner', 'Justin Hubner',
    'Jay Idzes', 'Sandy Walsh', 'Shayne Pattynama', 'Nathan Tjoe-A-On', 'Thom Haye',
    'Ragnar Oratmangoen'
  ];

  const gkNames = [
    'Ernando Ari (GK)', 'Nadeo Argawinata (GK)', 'M. Riyandi (GK)', 'Adi Satryo (GK)'
  ];

  const players: Player[] = [];
  const baseTime = new Date('2026-10-17T15:00:00');

  const actualOutfield = Math.min(outfieldCount, 36);
  for (let i = 0; i < actualOutfield; i++) {
    const pos = i % 3 === 0 ? 'FORWARD' : i % 3 === 1 ? 'MIDFIELD' : 'BACK';
    const regTime = new Date(baseTime.getTime() + i * 4 * 60000);
    const pName = outfieldNames[i] || `Player ${i + 1}`;
    players.push({
      id: `${prefix}-outfield-${i + 1}`,
      name: pName,
      email: `${pName.toLowerCase().replace(/[^a-z0-9]/g, '.').replace(/\.+/g, '.').replace(/^\.|\.$/g, '')}@gmail.com`,
      year: 1990 + (i % 15),
      position: pos,
      wa: `0812${String(1000000 + i * 237).slice(-8)}`,
      address: i % 2 === 0 ? 'Batam Center' : 'Nagoya',
      registeredAt: `${String(regTime.getHours()).padStart(2, '0')}:${String(regTime.getMinutes()).padStart(2, '0')}`,
      paidAmount: 50000,
      orderId: `MID-${prefix.toUpperCase()}-${1000 + i}`,
      goals: i < 5 ? (5 - i) : 0,
      assists: i < 6 ? Math.floor((6 - i) / 2) : 0
    });
  }

  const actualGk = Math.min(gkCount, 4);
  for (let i = 0; i < actualGk; i++) {
    const regTime = new Date(baseTime.getTime() + (i + 1) * 7 * 60000);
    const pName = gkNames[i] || `Keeper ${i + 1}`;
    players.push({
      id: `${prefix}-gk-${i + 1}`,
      name: pName,
      email: `${pName.toLowerCase().replace(/[^a-z0-9]/g, '.').replace(/\.+/g, '.').replace(/^\.|\.$/g, '')}@gmail.com`,
      year: 1992 + i,
      position: 'GK',
      wa: `0813${String(2000000 + i * 543).slice(-8)}`,
      address: 'Batam Kota',
      registeredAt: `${String(regTime.getHours()).padStart(2, '0')}:${String(regTime.getMinutes()).padStart(2, '0')}`,
      paidAmount: 50000,
      orderId: `MID-${prefix.toUpperCase()}-GK${100 + i}`,
      goals: 0,
      assists: 0
    });
  }

  return players;
}

export const INITIAL_EVENT: MatchdayEvent = {
  id: 'evt-fyp-01',
  country: 'id',
  currency: 'IDR',
  title: 'Sunday Super Matchday 4-Team Clash',
  category: 'football',
  eventFormat: 'fun_match',
  date: 'Sunday, 18 October 2026',
  time: '16:00 - 18:00 WIB',
  venue: 'POBO Mini Soccer Arena, Batam',
  price: 50000,
  description: 'Fun match mingguan acak tim (4 tim). Maksimal 36 pemain outfield + 4 kiper (1 GK per tim). Absensi check-in menggunakan QR Code.',
  imageUrl: '/images/events/hero-stadium-night.webp',
  galleryUrls: GALLERY_PHOTO_PRESETS,
  maxOutfield: 36,
  maxGk: 4,
  maxTeams: 4,
  maxPlayersPerTeam: 9,
  maxGkPerTeam: 1,
  roleQuota: { GK: 4, BACK: 12, MIDFIELD: 12, FORWARD: 12 },
  status: 'open',
  confirmed: [],
  waiting: [],
  teams: createEmptyTeams(),
  matches: createDefaultMatches(16),
};

export const INITIAL_EVENTS_LIST: MatchdayEvent[] = [
  INITIAL_EVENT,
  {
    id: 'evt-fyp-02',
    country: 'id',
    currency: 'IDR',
    title: 'Batam Digital Workshop: AI & Creative Branding',
    category: 'workshop',
    eventFormat: 'seminar',
    date: 'Wednesday, 21 October 2026',
    time: '19:00 - 21:30 WIB',
    venue: 'POBO Creative Hub & Co-Working, Nagoya',
    price: 75000,
    description: 'Sesi seminar & workshop interaktif membahas AI workflow, personal branding, serta sesi Q&A langsung. Absensi masuk venue menggunakan QR Code.',
    imageUrl: '/images/events/digital-workshop.webp',
    galleryUrls: [
      '/images/events/digital-workshop.webp',
      '/images/events/community-networking.webp',
    ],
    maxOutfield: 50,
    maxGk: 0,
    maxParticipants: 50,
    status: 'open',
    confirmed: [],
    waiting: [],
  },
  {
    id: 'evt-fyp-03',
    country: 'id',
    currency: 'IDR',
    title: 'Friday Night Turf 4-Team Championship',
    category: 'tournament',
    eventFormat: 'team_tournament',
    date: 'Friday, 23 October 2026',
    time: '20:00 - 22:00 WIB',
    venue: 'POBO Mini Soccer Arena Pitch B, Batam',
    price: 440000,
    description: 'Turnamen sistem daftar per tim (4 tim). Captain mendaftar & membayar biaya tim, lalu membagikan link invite agar anggota tim (wajib punya akun) bergabung.',
    imageUrl: '/images/events/matchday-turf.webp',
    galleryUrls: GALLERY_PHOTO_PRESETS,
    maxOutfield: 28,
    maxGk: 4,
    maxTeams: 4,
    maxPlayersPerTeam: 7,
    maxGkPerTeam: 1,
    status: 'open',
    confirmed: [],
    waiting: [],
    teams: createEmptyTeams(),
    matches: [],
  },
];

export const EVENT_IMAGE_PRESETS = [
  { name: 'Night Arena Floodlights (WebP)', url: '/images/events/hero-stadium-night.webp' },
  { name: 'Mini Soccer Turf Sunset (WebP)', url: '/images/events/matchday-turf.webp' },
  { name: 'Digital Tech Workshop (WebP)', url: '/images/events/digital-workshop.webp' },
  { name: 'Community Lounge Meetup (WebP)', url: '/images/events/community-networking.webp' },
  { name: 'Championship Stadium Save (WebP)', url: '/images/events/championship-cup.webp' },
  { name: 'Singapore Rooftop Turf (WebP)', url: '/images/events/singapore-pitch.webp' }
];

/**
 * Automatically selects the best banner image URL based on event category, title, time, and venue
 */
export function getAutoEventBannerUrl(details: {
  category?: MatchdayEvent['category'];
  title?: string;
  time?: string;
  venue?: string;
}): string {
  const cat = details.category || 'football';
  const combinedText = `${details.title || ''} ${details.time || ''} ${details.venue || ''}`.toLowerCase();

  if (cat === 'workshop' || combinedText.includes('workshop') || combinedText.includes('digital') || combinedText.includes('ai ') || combinedText.includes('tech')) {
    return '/images/events/digital-workshop.webp';
  }
  if (cat === 'coaching' || combinedText.includes('coaching') || combinedText.includes('clinic')) {
    return '/images/events/matchday-turf.webp';
  }
  if (cat === 'community' || combinedText.includes('community') || combinedText.includes('networking') || combinedText.includes('meetup') || combinedText.includes('lounge') || combinedText.includes('founders')) {
    return '/images/events/community-networking.webp';
  }
  if (combinedText.includes('singapore') || combinedText.includes('kallang') || combinedText.includes('marina') || combinedText.includes('rooftop')) {
    return '/images/events/singapore-pitch.webp';
  }
  if (cat === 'tournament' || combinedText.includes('championship') || combinedText.includes('cup') || combinedText.includes('tournament') || combinedText.includes('trophy')) {
    return '/images/events/championship-cup.webp';
  }
  if (combinedText.includes('night') || combinedText.includes('friday') || combinedText.includes('19:') || combinedText.includes('20:') || combinedText.includes('21:')) {
    return '/images/events/matchday-turf.webp';
  }
  return '/images/events/hero-stadium-night.webp';
}

/**
 * Automatically returns banner theme classes & labels following the event's details
 */
export function getAutoEventBannerTheme(details: {
  category?: MatchdayEvent['category'];
  title?: string;
  time?: string;
  venue?: string;
}) {
  const cat = details.category || 'football';
  const combinedText = `${details.title || ''} ${details.time || ''} ${details.venue || ''}`.toLowerCase();

  let themeLabel = 'Matchday';
  if (cat === 'workshop' || combinedText.includes('workshop') || combinedText.includes('digital')) {
    themeLabel = 'Workshop';
  } else if (cat === 'coaching' || combinedText.includes('coaching') || combinedText.includes('clinic')) {
    themeLabel = 'Coaching';
  } else if (cat === 'community' || combinedText.includes('community') || combinedText.includes('networking') || combinedText.includes('meetup')) {
    themeLabel = 'Komunitas';
  } else if (cat === 'tournament' || combinedText.includes('championship') || combinedText.includes('cup') || combinedText.includes('tournament')) {
    themeLabel = 'Turnamen';
  }

  return {
    themeLabel,
    badgeBg: 'bg-slate-950/85 text-slate-200 border border-slate-700/80 backdrop-blur-sm',
    priceBadge: 'text-white bg-slate-950/85 border-slate-700/80',
    overlayGradient: 'from-slate-950 via-slate-950/85 to-slate-950/25',
    borderClass: 'border-slate-800',
    iconColor: 'text-slate-400',
    ctaBg: 'bg-red-600 hover:bg-red-500 text-white'
  };
}

export function loadSavedAppState(): AppState | null {
  if (typeof window === 'undefined') return null;

  const saved = localStorage.getItem('fyp_pobo_app_data_v10');

  if (!saved) return null;

  try {
    const parsed = JSON.parse(saved);
    if (parsed && Array.isArray(parsed.eventsList) && parsed.currentEvent) {
      const empty = createEmptyTeams();
      parsed.teams = { ...empty, ...(parsed.teams || {}) };
      parsed.currentEvent.teams = { ...empty, ...(parsed.currentEvent.teams || {}) };
      parsed.eventsList = parsed.eventsList.map((e: MatchdayEvent) => ({
        ...e,
        teams: e.teams ? { ...empty, ...e.teams } : undefined
      }));
      return parsed;
    }
  } catch {
    // fallback to seed state
  }

  return null;
}

export function getSeedState(): AppState {
  return {
    currentEvent: INITIAL_EVENT,
    eventsList: INITIAL_EVENTS_LIST,
    confirmed: INITIAL_EVENT.confirmed || [],
    waiting: INITIAL_EVENT.waiting || [],
    teams: INITIAL_EVENT.teams || createEmptyTeams(),
    matches: INITIAL_EVENT.matches || [],
    userAccounts: [],
    transactions: [],
    activityLogs: [],
  };
}

export function getInitialState(): AppState {
  return loadSavedAppState() ?? getSeedState();
}
