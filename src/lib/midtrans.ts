export interface MidtransConfigSummary {
  configured: boolean;
  merchantId: string | null;
  isProduction: boolean;
  snapJsUrl: string;
}

export type MidtransPaymentPreference = 'qris' | 'va' | 'ewallet' | 'cc';

const CHANNEL_MAP: Record<MidtransPaymentPreference, string[]> = {
  qris: ['other_qris', 'gopay', 'shopeepay'],
  va: ['bca_va', 'mandiri_va', 'bni_va', 'bri_va', 'permata_va', 'other_va'],
  ewallet: ['gopay', 'shopeepay', 'dana'],
  cc: ['credit_card'],
};

export function getMidtransConfigSummary(): MidtransConfigSummary {
  const merchantId = (process.env.MIDTRANS_MERCHANT_ID || '').trim() || null;
  const clientKey = (process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY || '').trim();
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || '').trim();
  const envFlag = (process.env.MIDTRANS_IS_PRODUCTION || '').trim().toLowerCase();

  const isProduction =
    envFlag === 'true'
      ? true
      : envFlag === 'false'
        ? false
        : Boolean(serverKey && !serverKey.startsWith('SB-'));

  const configured = Boolean(clientKey && serverKey);
  const snapJsUrl = isProduction
    ? 'https://app.midtrans.com/snap/snap.js'
    : 'https://app.sandbox.midtrans.com/snap/snap.js';

  return {
    configured,
    merchantId,
    isProduction,
    snapJsUrl,
  };
}

export interface CreateSnapTransactionParams {
  orderId: string;
  grossAmount: number;
  eventTitle: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  paymentMethod?: MidtransPaymentPreference;
}

export interface CreateSnapTransactionResult {
  token: string;
  redirectUrl: string;
  isProduction: boolean;
}

export async function createSnapTransaction(
  params: CreateSnapTransactionParams
): Promise<CreateSnapTransactionResult> {
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || '').trim();
  if (!serverKey) {
    throw new Error('MIDTRANS_SERVER_KEY is not configured in .env');
  }

  const { isProduction } = getMidtransConfigSummary();
  const endpoint = isProduction
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

  const authHeader = `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`;

  const cleanAmount = Math.max(1000, Math.round(params.grossAmount));
  const cleanName = params.customerName.trim().slice(0, 50) || 'Member POBO';
  const cleanEmail = (params.customerEmail || '').trim();
  const cleanPhone = params.customerPhone.replace(/\s+/g, '').slice(0, 20) || '08123456789';

  const basePayload = {
    transaction_details: {
      order_id: params.orderId,
      gross_amount: cleanAmount,
    },
    item_details: [
      {
        id: params.orderId,
        price: cleanAmount,
        quantity: 1,
        name: params.eventTitle.trim().slice(0, 50) || 'POBO ARENA Event Ticket',
      },
    ],
    customer_details: {
      first_name: cleanName,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      phone: cleanPhone,
    },
  };

  const requestSnap = async (enabledPayments?: string[]) => {
    const payload = enabledPayments ? { ...basePayload, enabled_payments: enabledPayments } : basePayload;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    const data = (await response.json().catch(() => ({}))) as {
      token?: string;
      redirect_url?: string;
      error_messages?: string[];
      status_message?: string;
    };
    return { response, data };
  };

  const preferredChannels = params.paymentMethod ? CHANNEL_MAP[params.paymentMethod] : undefined;
  let { response, data } = await requestSnap(preferredChannels);

  // If the merchant account doesn't have one of the filtered channels activated, retry with all active channels.
  if ((!response.ok || !data.token) && preferredChannels) {
    ({ response, data } = await requestSnap(undefined));
  }

  if (!response.ok || !data.token) {
    const errMsg =
      data.error_messages?.join(', ') ||
      data.status_message ||
      `Midtrans API returned HTTP ${response.status}`;
    throw new Error(errMsg);
  }

  return {
    token: data.token,
    redirectUrl: data.redirect_url || '',
    isProduction,
  };
}
