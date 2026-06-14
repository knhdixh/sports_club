import Stripe from 'stripe';

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

export const stripe = stripeSecretKey
  ? new Stripe(stripeSecretKey, {
      apiVersion: '2026-05-27.dahlia',
      typescript: true,
    })
  : null;

const ZERO_DECIMAL_CURRENCIES = new Set([
  'bif',
  'clp',
  'djf',
  'gnf',
  'jpy',
  'kmf',
  'krw',
  'mga',
  'pyg',
  'rwf',
  'ugx',
  'vnd',
  'vuv',
  'xaf',
  'xof',
  'xpf',
]);

export function getStripePrice(amount: number, currency: string): number {
  const normalizedCurrency = currency.trim().toLowerCase();

  if (ZERO_DECIMAL_CURRENCIES.has(normalizedCurrency)) {
    return Math.round(amount);
  }

  return Math.round(amount * 100);
}

export async function createCheckoutSession(params: {
  invoiceId: string;
  amount: number;
  currency: string;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
}): Promise<Stripe.Checkout.Session> {
  if (!stripe) {
    throw new Error('STRIPE_SECRET_KEY is required to create checkout sessions.');
  }

  return stripe.checkout.sessions.create({
    mode: 'payment',
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: params.metadata,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: params.currency.toLowerCase(),
          unit_amount: getStripePrice(params.amount, params.currency),
          product_data: {
            name: `Invoice ${params.invoiceId}`,
          },
        },
      },
    ],
    payment_intent_data: {
      metadata: params.metadata,
    },
  });
}

export async function constructWebhookEvent(
  payload: string,
  signature: string,
): Promise<Stripe.Event> {
  if (!stripe) {
    throw new Error('STRIPE_SECRET_KEY is required to verify webhook events.');
  }

  return stripe.webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!,
  );
}
