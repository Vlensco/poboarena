import type { EventFormat, MatchdayEvent, Position } from '../types';

export const POSITIONS: Position[] = ['GK', 'BACK', 'MIDFIELD', 'FORWARD'];
export const POSITION_LABEL: Record<Position, string> = { GK: 'GK', BACK: 'Belakang', MIDFIELD: 'Tengah', FORWARD: 'Depan' };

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

/** True when a new registrant at `position` must go to the waiting list. `counts` = confirmed per position. */
export function serverCapacity(evt: MatchdayEvent, counts: Record<Position, number>, position: Position): boolean {
  const total = POSITIONS.reduce((s, p) => s + (counts[p] || 0), 0);
  const maxOutfield = evt.maxOutfield ?? 36;
  const maxGk = evt.maxGk ?? 4;
  if (isSeminarEvent(evt)) return total >= (evt.maxParticipants || maxOutfield + maxGk);
  if (evt.roleQuota) return (counts[position] || 0) >= (evt.roleQuota[position] ?? 0);
  if (position === 'GK' && maxGk > 0) return counts.GK >= maxGk;
  return total - counts.GK >= maxOutfield || total >= maxOutfield + maxGk;
}
