import Stripe from 'stripe';

import { adminClient } from '@/lib/supabase/admin';
import { constructWebhookEvent } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

type InvoiceRow = {
  id: string;
  club_id: string;
  amount: number;
  status: string;
  stripe_payment_intent_id: string | null;
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function getInvoiceId(metadata: Stripe.Metadata | null | undefined): string | null {
  return metadata?.invoiceId ?? metadata?.invoice_id ?? null;
}

function getPaymentIntentId(paymentIntent: Stripe.PaymentIntent | null | undefined): string | null {
  return paymentIntent?.id ?? null;
}

function getCheckoutPaymentIntentId(session: Stripe.Checkout.Session): string | null {
  return typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
}

async function loadInvoice(invoiceId: string): Promise<InvoiceRow | null> {
  const { data, error } = await adminClient
    .from('invoices')
    .select('id,club_id,amount,status,stripe_payment_intent_id')
    .eq('id', invoiceId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data as InvoiceRow | null) ?? null;
}

async function hasProcessedStripeEvent(stripeEventId: string): Promise<boolean> {
  const { data, error } = await adminClient
    .from('payments')
    .select('id')
    .eq('stripe_event_id', stripeEventId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return Boolean(data);
}

async function hasRecordedPayment(invoiceId: string): Promise<boolean> {
  const { data, error } = await adminClient
    .from('payments')
    .select('id')
    .eq('invoice_id', invoiceId)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return Boolean(data);
}

async function markInvoicePaid(invoice: InvoiceRow, paymentIntentId: string | null): Promise<void> {
  const updatePayload: Record<string, unknown> = { status: 'paid' };

  if (paymentIntentId) {
    updatePayload.stripe_payment_intent_id = paymentIntentId;
  }

  const { error } = await adminClient.from('invoices').update(updatePayload).eq('id', invoice.id).eq('club_id', invoice.club_id);

  if (error) {
    throw error;
  }
}

async function createPaymentRecord(params: {
  invoiceId: string;
  amount: number;
  stripeEventId: string;
  paidAt: string;
}): Promise<void> {
  const { error } = await adminClient.from('payments').insert({
    invoice_id: params.invoiceId,
    amount: params.amount,
    method: 'stripe',
    stripe_event_id: params.stripeEventId,
    paid_at: params.paidAt,
  });

  if (error) {
    throw error;
  }
}

async function logPaymentFailure(args: {
  invoiceId: string | null;
  stripeEventId: string;
  reason: string;
  paymentIntentId: string | null;
}): Promise<void> {
  if (!args.invoiceId) {
    console.warn('Stripe webhook payment failed', args);
    return;
  }

  const invoice = await loadInvoice(args.invoiceId);

  if (!invoice) {
    console.warn('Stripe webhook payment failed for missing invoice', args);
    return;
  }

  const { error } = await adminClient.from('audit_logs').insert({
    club_id: invoice.club_id,
    actor_id: null,
    action: 'stripe.payment_failed',
    entity_type: 'invoice',
    entity_id: invoice.id,
    changes: {
      stripeEventId: args.stripeEventId,
      paymentIntentId: args.paymentIntentId,
      reason: args.reason,
      invoiceStatus: invoice.status,
    },
    ip_address: null,
  });

  if (error) {
    throw error;
  }
}

async function processSuccessfulPayment(params: {
  invoiceId: string;
  stripeEventId: string;
  paymentIntentId: string | null;
  amount?: number | null;
  paidAt: string;
  source: string;
}): Promise<{ created: boolean; skippedReason?: string }> {
  if (await hasProcessedStripeEvent(params.stripeEventId)) {
    return { created: false, skippedReason: 'duplicate-stripe-event' };
  }

  const invoice = await loadInvoice(params.invoiceId);

  if (!invoice) {
    return { created: false, skippedReason: 'missing-invoice' };
  }

  if (await hasRecordedPayment(invoice.id)) {
    return { created: false, skippedReason: 'invoice-already-paid' };
  }

  await markInvoicePaid(invoice, params.paymentIntentId);
  await createPaymentRecord({
    invoiceId: invoice.id,
    amount: params.amount ?? invoice.amount,
    stripeEventId: params.stripeEventId,
    paidAt: params.paidAt,
  });

  console.info('Stripe payment processed', {
    source: params.source,
    stripeEventId: params.stripeEventId,
    invoiceId: invoice.id,
  });

  return { created: true };
}

export async function POST(request: Request) {
  try {
    const signature = request.headers.get('stripe-signature');

    if (!signature) {
      return jsonResponse({ error: 'Missing Stripe signature' }, 400);
    }

    const payload = await request.text();
    const event = await constructWebhookEvent(payload, signature);

    switch (event.type) {
      case 'payment_intent.succeeded':
        {
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          const invoiceId = getInvoiceId(paymentIntent.metadata);

          if (!invoiceId) {
            console.warn('Stripe webhook missing invoice metadata for payment success', { eventId: event.id });
            break;
          }

          await processSuccessfulPayment({
            invoiceId,
            stripeEventId: event.id,
            paymentIntentId: getPaymentIntentId(paymentIntent),
            amount: paymentIntent.amount_received ?? paymentIntent.amount ?? null,
            paidAt: new Date(event.created * 1000).toISOString(),
            source: event.type,
          });
        }
        break;
      case 'payment_intent.payment_failed':
        {
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          const invoiceId = getInvoiceId(paymentIntent.metadata);

          await logPaymentFailure({
            invoiceId,
            stripeEventId: event.id,
            reason: paymentIntent.last_payment_error?.message ?? 'Payment failed',
            paymentIntentId: getPaymentIntentId(paymentIntent),
          });
        }
        break;
      case 'checkout.session.completed':
        {
          const session = event.data.object as Stripe.Checkout.Session;
          const invoiceId = getInvoiceId(session.metadata);

          if (!invoiceId) {
            console.warn('Stripe checkout session missing invoice metadata', { eventId: event.id });
            break;
          }

          await processSuccessfulPayment({
            invoiceId,
            stripeEventId: event.id,
            paymentIntentId: getCheckoutPaymentIntentId(session),
            amount: session.amount_total ?? null,
            paidAt: new Date(event.created * 1000).toISOString(),
            source: event.type,
          });
        }
        break;
      default:
        console.info('Unhandled Stripe webhook event', { eventId: event.id, type: event.type });
        break;
    }

    return jsonResponse({ received: true }, 200);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
      return jsonResponse({ error: 'Invalid Stripe signature' }, 400);
    }

    console.error('Stripe webhook handler error', error);
    return jsonResponse({ error: 'Webhook handler error' }, 500);
  }
}
