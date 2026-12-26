export type Position = 'FORWARD' | 'MIDFIELD' | 'BACK' | 'GK';
export type CountryCode = 'id' | 'sg' | 'my';
export type LocaleLang = 'id' | 'en';
export type AdminRole = 'superadmin' | 'admin';

export interface AdminProfile {
  id: number;
  username: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt?: string;
}
export const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'] as const;
export type ShirtSize = (typeof SHIRT_SIZES)[number];

export interface Player {
  id: string;
  name: string;
  email?: string;
  password?: string;
  year: number;
  position: Position;
  wa: string;
  address: string;
  avatarUrl?: string;
  shirtSize?: string;
  registeredAt: string;
  paidAmount: number;
  orderId: string;
  jerseyNumber?: number;
  goals?: number;
  assists?: number;
}

export type TeamKey = 'green' | 'orange' | 'red' | 'blue' | 'purple' | 'yellow' | 'cyan' | 'pink';

export const ALL_TEAM_KEYS: TeamKey[] = ['green', 'orange', 'red', 'blue', 'purple', 'yellow', 'cyan', 'pink'];

export interface Team {
  key: TeamKey;
  name: string;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  captain: string;
  secondCaptain?: string;
  gk: Player | null;
  outfield: Player[];
}

export interface Match {
  id: number;
  time: string;
  teamA: TeamKey;
  teamB: TeamKey;
  scoreA: number | null;
  scoreB: number | null;
  status: 'upcoming' | 'live' | 'finished';
}

export type EventCategory = 'football' | 'coaching' | 'workshop' | 'tournament' | 'community';
export type EventFormat = 'fun_match' | 'seminar' | 'team_tournament';

export interface EventTeamInfo {
  id: number;
  eventId: string;
  teamKey: TeamKey;
  name: string;
  captainMemberId: number;
  captainName: string;
  inviteCode?: string;
  playerCount: number;
  gkCount: number;
  outfieldCount: number;
  maxPlayers: number;
  maxGk: number;
  status: 'pending' | 'paid' | 'cancelled';
}

export interface MatchdayEvent {
  id: string;
  title: string;
  country?: CountryCode;
  currency?: 'IDR' | 'SGD' | 'MYR';
  category?: EventCategory;
  eventFormat?: EventFormat;
  date: string;
  time: string;
  venue: string;
  venueAddress?: string;
  venueLat?: number;
  venueLng?: number;
  venueMapUrl?: string;
  price: number; // e.g. 50000
  description: string;
  imageUrl: string;
  maxOutfield: number; // 36
  maxGk: number; // 4
  maxTeams?: number; // 2 to 8
  maxPlayersPerTeam?: number; // e.g. 9 outfield per team
  maxGkPerTeam?: number; // e.g. 1 gk per team
  captainMode?: 'auto' | 'manual';
  maxParticipants?: number;
  roleQuota?: Record<Position, number>; // per-position slots (football)
  mvpPlayerId?: string; // player id (reg-<id>) chosen as MVP
  status: 'draft' | 'open' | 'closed' | 'live' | 'completed';
  galleryUrls?: string[];
  driveFolderUrl?: string;
  championTeamName?: string;
  confirmed?: Player[];
  waiting?: Player[];
  teams?: Record<TeamKey, Team>;
  registeredTeams?: EventTeamInfo[];
  matches?: Match[];
}

export interface UserAccount {
  id: string;
  name: string;
  email?: string;
  password?: string;
  authProvider?: 'manual' | 'google';
  wa: string;
  year: number;
  birthDate?: string;
  position: Position;
  shirtSize?: string;
  address: string;
  avatarUrl?: string;
  /** POBO-NF123: shown on the member card, scanned at the venue for check-in. */
  memberCode?: string;
  /** Set the first time an admin scanned this member in person. */
  verifiedAt?: string;
  registeredAt: string;
  ticketId?: string;
  joinedEventIds?: string[];
}

export interface TransactionRecord {
  id: string;
  orderId: string;
  userName: string;
  userEmail?: string;
  userWa: string;
  amount: number;
  currency?: 'IDR' | 'SGD' | 'MYR';
  country?: CountryCode;
  method: string;
  status: 'PAID' | 'PENDING' | 'FAILED';
  createdAt: string;
  eventTitle: string;
  eventId?: string;
}

export interface UserActivityLog {
  id: string;
  timestamp: string;
  userName: string;
  userWa: string;
  userEmail?: string;
  action: string;
  category: 'auth' | 'register' | 'payment' | 'profile';
  details: string;
}

export interface AppState {
  currentEvent: MatchdayEvent;
  eventsList: MatchdayEvent[];
  confirmed: Player[];
  waiting: Player[];
  teams: Record<TeamKey, Team>;
  matches: Match[];
  userAccounts: UserAccount[];
  transactions: TransactionRecord[];
  activityLogs: UserActivityLog[];
}

export interface TicketInfo {
  registrationId: number;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  venue: string;
  venueMapUrl?: string;
  position: Position;
  status: 'confirmed' | 'waiting' | 'cancelled';
  ticketCode: string;
  orderId: string | null;
  checkedInAt: string | null;
  teamId?: number | null;
  teamName?: string | null;
  teamInviteCode?: string | null;
  isTeamCaptain?: boolean;
}

export interface MemberState {
  account: UserAccount;
  tickets: TicketInfo[];
  pendingOrders: string[];
  stats?: LeaderboardRow | null;
}

export interface PointsConfig {
  attend: number;
  win: number;
  draw: number;
  goal: number;
  assist: number;
  cleanSheet: number;
  mvp: number;
}

export interface PlayerStats {
  memberId: number;
  points: number;
  events: number;
  attended: number;
  wins: number;
  draws: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  mvps: number;
  streak: number;
}

export interface LeaderboardRow extends PlayerStats {
  rank: number;
  name: string;
  position: Position;
  avatarUrl?: string;
}
