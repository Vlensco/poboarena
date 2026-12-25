import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { readSession } from '@/lib/session';
import { isIP } from 'net';

/**
 * Activity log: one readable line per event in the PM2 log (with WIB time) and a row in
 * `activity_log`, which superadmins browse in the admin panel (menu Log).
 * Never log OTP codes, tokens or passwords: request bodies go through SAFE_FIELDS.
 */

export { LOG_CATEGORIES, type LogCategory } from '@/lib/logCategories';
import type { LogCategory } from '@/lib/logCategories';
export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  category: LogCategory;
  level: LogLevel;
  message: string;
  actor?: string | null;
  ip?: string | null;
  path?: string | null;
  status?: number | null;
  detail?: Record<string, unknown> | null;
}

const RETENTION_DAYS = 180;

/** "2026-12-25 09:45:01" in WIB (UTC+7), independent of the server's timezone. */
export function wibTimestamp(d = new Date()): string {
  return new Date(d.getTime() + 7 * 3600_000).toISOString().replace('T', ' ').slice(0, 19);
}

// Visitor-typed text must not forge extra log lines or terminal escapes.
const clean = (s: string | null | undefined, max: number): string | null =>
  s ? s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').slice(0, max) : null;

/**
 * Cloudflare's client IP (cf-connecting-ip can be faked by anyone who reaches the server directly),
 * plus the peer nginx actually saw (last X-Forwarded-For hop), so a forged value is visible.
 */
function requestIps(req: Request): { ip: string | null; peer: string | null } {
  const valid = (v: string | null | undefined) => (v && isIP(v.trim()) ? v.trim() : null);
  const hops = (req.headers.get('x-forwarded-for') || '').split(',').map(h => h.trim()).filter(Boolean);
  const peer = valid(hops[hops.length - 1]);
  return { ip: valid(req.headers.get('cf-connecting-ip')) || valid(hops[0]) || peer, peer };
}

export function logActivity(raw: LogEntry): void {
  const e = { ...raw, actor: clean(raw.actor, 190), ip: clean(raw.ip, 64), path: clean(raw.path, 190) };
  const message = clean(raw.message, 500) || '';
  const parts = [`[${wibTimestamp()} WIB]`, `[${e.level.toUpperCase()}]`, `[${e.category}]`, message];
  if (e.actor) parts.push(`| oleh ${e.actor}`);
  if (e.ip) parts.push(`| ip ${e.ip}`);
  if (e.path) parts.push(`| ${e.path}${e.status ? ` ${e.status}` : ''}`);
  (e.level === 'error' ? console.error : e.level === 'warn' ? console.warn : console.log)(parts.join(' '));

  // Fire-and-forget: logging must never slow down or break the request that triggered it.
  void (async () => {
    const pool = await db();
    await pool.query(
      'INSERT INTO activity_log (category, level, message, actor, ip, path, status, detail) VALUES (?,?,?,?,?,?,?,?)',
      [e.category, e.level, message, e.actor, e.ip, e.path, e.status ?? null, e.detail ? JSON.stringify(e.detail) : null]
    );
    if (Math.random() < 0.002) {
      await pool.query('DELETE FROM activity_log WHERE created_at < NOW() - INTERVAL ? DAY', [RETENTION_DAYS]);
    }
  })().catch(err => console.error(`[${wibTimestamp()} WIB] [ERROR] [system] activity_log insert failed:`, (err as Error).message));
}

// ---------- automatic request logging for API routes ----------

/** Request body fields that are safe and useful to keep. Codes, tokens and passwords are never listed. */
const SAFE_FIELDS = [
  'action', 'identifier', 'username', 'email', 'name', 'wa', 'eventId', 'event_id', 'orderId', 'order_id', 'id',
  'status', 'transaction_status', 'payment_type', 'gross_amount', 'fraud_status', 'position', 'playerId', 'ticketCode',
];

/** Human labels for "path action"; anything not listed falls back to "METHOD /path action". */
const LABELS: Record<string, string> = {
  '/api/admin/session login': 'Login admin: minta kode OTP',
  '/api/admin/session verify_otp': 'Login admin: verifikasi kode OTP',
  '/api/admin/session resend_otp': 'Login admin: kirim ulang OTP',
  '/api/admin/session DELETE': 'Logout admin',
  '/api/email-otp/send POST': 'OTP email member: kirim kode',
  '/api/email-otp/resend POST': 'OTP email member: kirim ulang kode',
  '/api/email-otp/verify POST': 'OTP email member: verifikasi kode',
  '/api/wa-otp send': 'OTP WhatsApp: kirim kode',
  '/api/wa-otp verify': 'OTP WhatsApp: verifikasi kode',
  '/api/members login': 'Login member',
  '/api/members register': 'Daftar akun member',
  '/api/members update': 'Ubah profil member',
  '/api/members logout': 'Logout member',
  '/api/members/avatar POST': 'Ganti foto profil member',
  '/api/midtrans/snap POST': 'Mulai pembayaran (Midtrans)',
  '/api/midtrans/notify POST': 'Notifikasi pembayaran dari Midtrans',
  '/api/payments/confirm POST': 'Cek status pembayaran',
  '/api/payments/confirm cancel': 'Batalkan pesanan',
  '/api/teams/join POST': 'Gabung tim',
  '/api/admin/payments sync': 'Admin: sinkron status pembayaran',
  '/api/admin/payments mark_paid': 'Admin: tandai pembayaran lunas',
  '/api/admin/payments mark_failed': 'Admin: tandai pembayaran gagal',
  '/api/admin/events POST': 'Admin: simpan event',
  '/api/admin/events DELETE': 'Admin: hapus event',
  '/api/admin/checkin POST': 'Admin: check-in tiket',
  '/api/admin/cms POST': 'Simpan tampilan situs (CMS)',
  '/api/settings POST': 'Admin: ubah aturan poin',
};

type Note = Partial<Pick<LogEntry, 'level' | 'message' | 'actor' | 'detail'>>;
const notes = new WeakMap<Request, Note>();

/** Lets a handler correct what withLog will record, e.g. a 200 answer that is really a refusal. */
export function noteLog(req: Request, note: Note): void {
  notes.set(req, { ...notes.get(req), ...note, detail: { ...notes.get(req)?.detail, ...note.detail } });
}

function pickSafe(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const k of SAFE_FIELDS) {
    const v = (body as Record<string, unknown>)[k];
    if (v !== undefined && v !== null && v !== '' && typeof v !== 'object') out[k] = String(v).slice(0, 190);
  }
  return out;
}

/**
 * Wraps an API route handler so every write, and every failed request, lands in the activity log
 * with time, who, IP, what was asked and the server's answer (its `error` message on failure).
 */
export function withLog<A extends unknown[]>(
  category: LogCategory,
  handler: (req: NextRequest, ...rest: A) => Promise<Response> | Response
): (req: NextRequest, ...rest: A) => Promise<Response> {
  return async (req, ...rest) => {
    const path = req.nextUrl.pathname;
    let body: unknown = null;
    if (req.method !== 'GET' && (req.headers.get('content-type') || '').includes('application/json')) {
      body = await req.clone().json().catch(() => null);
    }
    const safe = pickSafe(body);
    const { ip, peer } = requestIps(req);
    if (peer && peer !== ip) safe.peer = peer;
    const base = (): Omit<LogEntry, 'level' | 'message'> => {
      const admin = readSession(req, 'admin');
      const member = readSession(req, 'member');
      // A signed session wins; a typed email/username is only a claim, so it can never look like "admin #N".
      const claimed = String(safe.identifier || safe.email || '').replace(/^(admin|member) #/i, '? $1 ');
      return {
        category,
        actor: admin ? `admin #${admin}` : member ? `member #${member}` : claimed || null,
        ip,
        path: `${req.method} ${path}`,
      };
    };
    const label = LABELS[`${path} ${safe.action || ''}`.trim()] || LABELS[`${path} ${req.method}`] || `${req.method} ${path}${safe.action ? ` (${safe.action})` : ''}`;

    let res: Response;
    try {
      res = await handler(req, ...rest);
    } catch (err) {
      logActivity({ ...base(), category: 'system', level: 'error', message: `${label}: error server — ${(err as Error).message}`, status: 500, detail: safe });
      throw err;
    }

    const note = notes.get(req);
    if (req.method === 'GET' && res.status < 400 && !note) return res;

    let data: { ok?: boolean; success?: boolean; error?: string } | null = null;
    if ((res.headers.get('content-type') || '').includes('application/json')) {
      data = await res.clone().json().catch(() => null);
    }
    const failed = res.status >= 400 || data?.ok === false || data?.success === false;
    const level: LogLevel = res.status >= 500 ? 'error' : failed ? 'warn' : 'info';
    const message = failed ? `${label} GAGAL: ${data?.error || `status ${res.status}`}` : `${label} berhasil`;
    const entry = base();
    logActivity({
      ...entry,
      level: note?.level || level,
      message: note?.message || message,
      actor: note?.actor || entry.actor,
      status: res.status,
      detail: { ...safe, ...note?.detail },
    });
    return res;
  };
}
