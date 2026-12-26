/** Member IDs look like POBO-NF123: the name's initials plus digits. Assigned once, never changed. */
export const MEMBER_CODE_PREFIX = 'POBO-';

/** Up to 3 initials (A–Z) from the name; "PB" when the name has no Latin letters. */
export function memberInitials(name: string): string {
  const letters = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean)
    .map(w => w[0])
    .slice(0, 3)
    .join('');
  return letters || 'PB';
}

/** Initials + random digits; more digits on later attempts so retries after a collision get more room. */
export function suggestMemberCode(name: string, attempt = 0, rand: () => number = Math.random): string {
  const digits = attempt < 4 ? 3 : attempt < 8 ? 4 : 5;
  const min = 10 ** (digits - 1);
  return `${MEMBER_CODE_PREFIX}${memberInitials(name)}${min + Math.floor(rand() * 9 * min)}`;
}

/** A member ID inside scanned QR text, or ''. Ticket codes start with "PB-", so they never match. */
export function extractMemberCode(raw: string): string {
  const m = String(raw || '').match(/(?:^|[^A-Z0-9])(POBO-[A-Z0-9]{3,10})(?![A-Z0-9])/i);
  return m ? m[1].toUpperCase() : '';
}
