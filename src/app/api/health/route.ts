import { NextResponse } from 'next/server';
import { getMailConfigSummary } from '@/lib/mailer';
import { getMidtransConfigSummary } from '@/lib/midtrans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const mailSummary = getMailConfigSummary();
  const midtransSummary = getMidtransConfigSummary();
  const databaseConfigured = Boolean(
    (process.env.DATABASE_URL || '').trim() || (process.env.DB_USER || '').trim()
  );

  return NextResponse.json({
    status: 'ok',
    framework: 'Next.js App Router',
    service: 'POBO EVENT Backend Health',
    emailService: mailSummary.provider,
    emailConfigured: mailSummary.configured,
    smtpHost: mailSummary.host,
    sender: mailSummary.maskedUser,
    midtransConfigured: midtransSummary.configured,
    midtransEnvironment: !midtransSummary.configured
      ? 'unconfigured'
      : midtransSummary.isProduction
        ? 'production'
        : 'sandbox',
    midtransMerchantId: midtransSummary.merchantId,
    databaseConfigured,
    time: new Date().toISOString(),
  });
}
