import nodemailer, { type Transporter } from 'nodemailer';
import { logActivity } from '@/lib/activityLog';

export type MailProviderType = 'gmail_smtp' | 'custom_smtp' | 'simulation_mode';
export type MailDeliveryStatus = 'sent_via_smtp' | 'simulation_mode' | 'smtp_failed';

export interface MailConfigSummary {
  configured: boolean;
  provider: MailProviderType;
  host: string | null;
  maskedUser: string | null;
}

interface ResolvedMailConfig {
  configured: boolean;
  provider: MailProviderType;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  allowSelfSigned: boolean;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.length <= 2 ? local[0] || '*' : `${local.slice(0, 2)}***`;
  return `${visible}@${domain}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveMailConfig(): ResolvedMailConfig {
  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD || '';
  const smtpHostEnv = (process.env.SMTP_HOST || '').trim();
  const smtpUserEnv = (process.env.SMTP_USER || '').trim();
  const smtpPassEnv = process.env.SMTP_PASS || '';

  const user = gmailUser || smtpUserEnv;
  const rawPass = gmailPass || smtpPassEnv;

  const isGmail =
    Boolean(gmailUser) ||
    user.toLowerCase().endsWith('@gmail.com') ||
    user.toLowerCase().endsWith('@googlemail.com') ||
    smtpHostEnv.toLowerCase().includes('gmail');

  // Google App Passwords are often copied as 4 groups of 4 chars separated by spaces
  const pass = isGmail ? rawPass.replace(/\s+/g, '') : rawPass.trim();
  const host = smtpHostEnv || (isGmail ? 'smtp.gmail.com' : '');
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const allowSelfSigned = process.env.SMTP_ALLOW_SELF_SIGNED === 'true';

  const configured = Boolean(host && user && pass);
  const provider: MailProviderType = !configured
    ? 'simulation_mode'
    : isGmail
      ? 'gmail_smtp'
      : 'custom_smtp';

  const envFrom = (process.env.FROM_EMAIL || '').trim();
  const isPlaceholderFrom = envFrom.toLowerCase().includes('no-reply@poboevent.com');
  const from =
    envFrom && !(isGmail && isPlaceholderFrom)
      ? envFrom
      : user
        ? `"POBO EVENT" <${user}>`
        : '"POBO EVENT" <no-reply@poboevent.com>';

  return {
    configured,
    provider,
    host,
    port,
    secure,
    user,
    pass,
    from,
    allowSelfSigned,
  };
}

export function getMailConfigSummary(): MailConfigSummary {
  const cfg = resolveMailConfig();
  return {
    configured: cfg.configured,
    provider: cfg.provider,
    host: cfg.configured ? cfg.host : null,
    maskedUser: cfg.user ? maskEmail(cfg.user) : null,
  };
}

function createMailTransporter(cfg: ResolvedMailConfig): Transporter {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    ...(cfg.allowSelfSigned ? { tls: { rejectUnauthorized: false } } : {}),
  });
}

export interface SendOtpEmailResult {
  sent: boolean;
  deliveryStatus: MailDeliveryStatus;
  provider: MailProviderType;
  messageId?: string;
  error?: string;
}

export async function sendOtpEmail(params: {
  to: string;
  name?: string;
  code: string;
  isResend?: boolean;
}): Promise<SendOtpEmailResult> {
  const cfg = resolveMailConfig();
  const playerName = (params.name || 'Player').trim() || 'Player';
  const safeName = escapeHtml(playerName);

  if (!cfg.configured) {
    console.log(
      `[EMAIL OTP SIMULATION] To: ${params.to} | Code: ${params.code} (GMAIL_USER / GMAIL_APP_PASSWORD belum diisi)`
    );
    return {
      sent: false,
      deliveryStatus: 'simulation_mode',
      provider: 'simulation_mode',
    };
  }

  const transporter = createMailTransporter(cfg);
  const subjectPrefix = params.isResend ? 'Kode Verifikasi Baru' : 'Kode Verifikasi Matchday';
  const subject = `[POBO EVENT] ${subjectPrefix}: ${params.code}`;
  const text = `[POBO EVENT] Halo ${playerName}, kode verifikasi OTP kamu untuk Matchday di POBO ARENA adalah: ${params.code}. Berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #020617; color: #f8fafc; padding: 32px; border-radius: 16px; max-width: 520px; margin: 0 auto; border: 1px solid #1e293b;">
      <div style="border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 24px;">
        <h1 style="color: #ef4444; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px;">POBO ARENA</h1>
        <p style="color: #94a3b8; margin: 4px 0 0; font-size: 13px;">#FYP [FootballYukPobo] Matchday Sign-Up</p>
      </div>
      <p style="font-size: 14px; color: #cbd5e1; line-height: 1.6;">Halo <strong>${safeName}</strong>,</p>
      <p style="font-size: 14px; color: #cbd5e1; line-height: 1.6;">Gunakan kode OTP berikut untuk memverifikasi alamat email kamu dan melanjutkan pendaftaran Matchday di POBO ARENA:</p>
      <div style="background-color: #0f172a; border: 2px dashed #ef4444; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
        <span style="font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #f87171;">${params.code}</span>
      </div>
      <p style="font-size: 12px; color: #94a3b8; line-height: 1.5;">Kode ini berlaku selama <strong>10 menit</strong>. Jangan berikan kode ini kepada siapa pun demi keamanan akun kamu.</p>
      <div style="border-top: 1px solid #1e293b; padding-top: 16px; margin-top: 24px; text-align: center;">
        <p style="font-size: 11px; color: #64748b; margin: 0;">POBO EVENT &copy; 2026. All rights reserved.</p>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to: params.to,
      subject,
      text,
      html,
    });
    logActivity({
      category: 'otp',
      level: 'info',
      message: `Email OTP terkirim ke ${params.to} (${cfg.provider})`,
      actor: params.to,
      detail: { messageId: info.messageId, resend: Boolean(params.isResend) },
    });
    return {
      sent: true,
      deliveryStatus: 'sent_via_smtp',
      provider: cfg.provider,
      messageId: info.messageId,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown SMTP error';
    logActivity({
      category: 'otp',
      level: 'error',
      message: `Email OTP GAGAL dikirim ke ${params.to} (${cfg.provider}): ${errMsg}`,
      actor: params.to,
    });
    return {
      sent: false,
      deliveryStatus: 'smtp_failed',
      provider: cfg.provider,
      error: errMsg,
    };
  }
}

/**
 * Looks like a real OTP send (same result shape, similar delay) without emailing anything.
 * Used when an email must not get a code (e.g. an admin email on the member flow, or an unknown
 * admin login), so responses can't be used to discover which emails/usernames are admins.
 */
export async function simulateOtpSend(): Promise<SendOtpEmailResult> {
  const cfg = resolveMailConfig();
  await new Promise(r => setTimeout(r, 700 + Math.floor(Math.random() * 900)));
  return cfg.configured
    ? { sent: true, deliveryStatus: 'sent_via_smtp', provider: cfg.provider }
    : { sent: false, deliveryStatus: 'simulation_mode', provider: 'simulation_mode' };
}
