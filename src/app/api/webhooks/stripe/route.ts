import Stripe from 'stripe';

import { constructWebhookEvent } from '@/lib/stripe';

export const dynamic = 'force-dynamic';
export const config = { api: { bodyParser: false } };

export async function POST(request: Request) {
  try {
    const signature = request.headers.get('stripe-signature');

    if (!signature) {
      return new Response('Missing Stripe signature', { status: 400 });
    }

    const payload = await request.text();
    const event = await constructWebhookEvent(payload, signature);

    switch (event.type) {
      case 'payment_intent.succeeded':
        console.log('Stripe webhook: payment_intent.succeeded', event.id);
        break;
      case 'payment_intent.payment_failed':
        console.log('Stripe webhook: payment_intent.payment_failed', event.id);
        break;
      default:
        break;
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (error) {
    if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
      return new Response('Invalid Stripe signature', { status: 400 });
    }

    console.error('Stripe webhook handler error', error);
    return new Response('Webhook handler error', { status: 500 });
  }
}
