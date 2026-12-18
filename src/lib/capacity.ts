import type { EventFormat, MatchdayEvent, Player, Position } from '../types';

export const POSITIONS: Position[] = ['GK', 'BACK', 'MIDFIELD', 'FORWARD'];
export const POSITION_LABEL: Record<Position, string> = {
  GK: 'GK',
  BACK: 'Belakang',
  MIDFIELD: 'Tengah',
  FORWARD: 'Depan',
};

/** Resolves the operational registration mode for an event, falling back to category defaults.
 *  Both Matchday and Tournament events use individual registration + balanced team draw (Acak Tim). */
export function getEventFormat(evt: Pick<MatchdayEvent, 'eventFormat' | 'category'>): EventFormat {
  if (evt.eventFormat === 'seminar') return 'seminar';
  if (evt.eventFormat === 'fun_match' || evt.eventFormat === 'team_tournament') return 'fun_match';
  if (evt.category === 'workshop' || evt.category === 'community' || evt.category === 'coaching') return 'seminar';
  return 'fun_match';
}

export function isSeminarEvent(evt: Pick<MatchdayEvent, 'eventFormat' | 'category'>): boolean {
  return getEventFormat(evt) === 'seminar';
}

export function isTeamTournament(_evt: Pick<MatchdayEvent, 'eventFormat' | 'category'>): boolean {
  return false;
}

export function isFootballEvent(evt: Pick<MatchdayEvent, 'eventFormat' | 'category'>): boolean {
  return !isSeminarEvent(evt);
}

/** Counts confirmed players per position. */
export function getPositionCounts(players: Pick<Player, 'position'>[] = []): Record<Position, number> {
  const counts: Record<Position, number> = { GK: 0, BACK: 0, MIDFIELD: 0, FORWARD: 0 };
  for (const p of players) {
    if (p.position in counts) counts[p.position] += 1;
  }
  return counts;
}

/** Total slot capacity for an event. */
export function getTotalCapacity(evt: MatchdayEvent): number {
  const maxOutfield = evt.maxOutfield ?? 36;
  const maxGk = evt.maxGk ?? 4;
  if (isSeminarEvent(evt)) return evt.maxParticipants || maxOutfield + maxGk;
  if (evt.roleQuota) {
    return POSITIONS.reduce((sum, pos) => sum + Math.max(0, Number(evt.roleQuota?.[pos] ?? 0)), 0);
  }
  return maxOutfield + maxGk;
}

/** Remaining slots for a specific position. */
export function getRemainingForPosition(
  evt: MatchdayEvent,
  counts: Record<Position, number>,
  position: Position
): number {
  const total = POSITIONS.reduce((s, p) => s + (counts[p] || 0), 0);
  const maxOutfield = evt.maxOutfield ?? 36;
  const maxGk = evt.maxGk ?? 4;
  if (isSeminarEvent(evt)) {
    return Math.max(0, (evt.maxParticipants || maxOutfield + maxGk) - total);
  }
  if (evt.roleQuota) {
    const quota = Math.max(0, Number(evt.roleQuota[position] ?? 0));
    return Math.max(0, quota - (counts[position] || 0));
  }
  if (position === 'GK') {
    return maxGk > 0 ? Math.max(0, maxGk - (counts.GK || 0)) : 0;
  }
  const outfieldFilled = total - (counts.GK || 0);
  return Math.max(0, Math.min(maxOutfield - outfieldFilled, maxOutfield + maxGk - total));
}

/** True when a new registrant at `position` CANNOT join because that position / event quota is full. */
export function serverCapacity(evt: MatchdayEvent, counts: Record<Position, number>, position: Position): boolean {
  const total = POSITIONS.reduce((s, p) => s + (counts[p] || 0), 0);
  const maxOutfield = evt.maxOutfield ?? 36;
  const maxGk = evt.maxGk ?? 4;
  if (isSeminarEvent(evt)) return total >= (evt.maxParticipants || maxOutfield + maxGk);
  if (evt.roleQuota) return (counts[position] || 0) >= (evt.roleQuota[position] ?? 0);
  if (position === 'GK') return maxGk <= 0 || counts.GK >= maxGk;
  return total - counts.GK >= maxOutfield || total >= maxOutfield + maxGk;
}

/** Returns positions that still have open slots for this event. */
export function getAvailablePositions(
  evt: MatchdayEvent,
  counts?: Record<Position, number>
): Position[] {
  const c = counts ?? getPositionCounts(evt.confirmed || []);
  if (isSeminarEvent(evt)) {
    return serverCapacity(evt, c, 'FORWARD') ? [] : ['FORWARD'];
  }
  return POSITIONS.filter(pos => !serverCapacity(evt, c, pos));
}

/** True when EVERY position / slot of the event is completely full and no new member can join. */
export function isEventCompletelyFull(
  evt: MatchdayEvent,
  counts?: Record<Position, number>
): boolean {
  const c = counts ?? getPositionCounts(evt.confirmed || []);
  const total = POSITIONS.reduce((s, p) => s + (c[p] || 0), 0);
  if (isSeminarEvent(evt)) {
    return total >= getTotalCapacity(evt);
  }
  if (evt.roleQuota) {
    return POSITIONS.every(pos => (c[pos] || 0) >= Math.max(0, Number(evt.roleQuota?.[pos] ?? 0)));
  }
  const maxOutfield = evt.maxOutfield ?? 36;
  const maxGk = evt.maxGk ?? 4;
  const outfieldFull = total - (c.GK || 0) >= maxOutfield;
  const gkFull = maxGk <= 0 || (c.GK || 0) >= maxGk;
  return (outfieldFull && gkFull) || total >= maxOutfield + maxGk;
}

/** Extracts ticket code (e.g. PB-73V5B7CFSB) from plain or multiline QR text containing Nama + HP. */
export function extractTicketCode(raw: string): string {
  const text = String(raw || '').trim();
  if (!text) return '';
  const match = text.match(/PB-[A-Z0-9]{4,}/i);
  if (match) return match[0].toUpperCase();
  return text.split(/\r?\n/)[0].trim().toUpperCase();
}
