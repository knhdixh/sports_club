"use server";

import { headers } from "next/headers";

import { canManageBilling, ClubRole, isAboveOrEqual, type RoleGuardUser } from "@/lib/auth/roles";
import { auth } from "@/lib/auth/config";
import { createCheckoutSession } from "@/lib/stripe";
import type { InvoiceStatus } from "@/lib/types";

type InvoicePaymentRow = {
  id: string;
  club_id: string;
  member_id: string;
  amount: number;
  currency: string;
  status: InvoiceStatus;
};

type MemberOwnerRow = {
  user_id: string | null;
};

type MembershipRow = {
  role: ClubRole;
};

const payableStatuses = new Set<InvoiceStatus>(["draft", "sent"]);

class InvoicePaymentError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "InvoicePaymentError";
  }
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new InvoicePaymentError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new InvoicePaymentError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

async function getRequestOrigin(): Promise<string> {
  const headerStore = await headers();
  const origin = headerStore.get("origin");

  if (origin) return origin;

  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  if (!host) {
    throw new InvoicePaymentError("Unable to determine checkout return URL", "MISSING_ORIGIN", 500);
  }

  const protocol = headerStore.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

async function loadInvoiceForPayment(invoiceId: string): Promise<InvoicePaymentRow> {
  const { adminClient } = await import("@/lib/supabase/admin");
  const { data, error } = await adminClient
    .from("invoices")
    .select("id,club_id,member_id,amount,currency,status")
    .eq("id", invoiceId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load invoice");

  if (!data) {
    throw new InvoicePaymentError("Invoice not found", "NOT_FOUND", 404);
  }

  return data as InvoicePaymentRow;
}

async function assertInvoicePaymentAccess(invoice: InvoicePaymentRow, userId: string): Promise<void> {
  const { adminClient } = await import("@/lib/supabase/admin");
  const [{ data: member, error: memberError }, { data: membership, error: membershipError }] = await Promise.all([
    adminClient.from("members").select("user_id").eq("id", invoice.member_id).maybeSingle(),
    adminClient.from("club_memberships").select("role").eq("club_id", invoice.club_id).eq("user_id", userId).maybeSingle(),
  ]);

  assertNoDatabaseError(memberError, "Unable to verify invoice member");
  assertNoDatabaseError(membershipError, "Unable to verify club membership");

  const memberOwner = member as MemberOwnerRow | null;
  const clubMembership = membership as MembershipRow | null;
  const guardUser: RoleGuardUser | null = clubMembership
    ? { clubId: invoice.club_id, role: clubMembership.role, clubs: [{ clubId: invoice.club_id, role: clubMembership.role }] }
    : null;
  const isInvoiceMember = memberOwner?.user_id === userId;
  const isAdmin = isAboveOrEqual(guardUser, ClubRole.Admin) || canManageBilling(guardUser);

  if (!isInvoiceMember && !isAdmin) {
    throw new InvoicePaymentError("Invoice payment access required", "FORBIDDEN", 403);
  }
}

async function storeStripeReference(invoice: InvoicePaymentRow, stripeReferenceId: string): Promise<void> {
  const { adminClient } = await import("@/lib/supabase/admin");
  const { error } = await adminClient
    .from("invoices")
    .update({ stripe_payment_intent_id: stripeReferenceId })
    .eq("id", invoice.id)
    .eq("club_id", invoice.club_id);

  assertNoDatabaseError(error, "Unable to store Stripe payment reference");
}

function getSessionPaymentIntentId(paymentIntent: unknown): string | null {
  if (typeof paymentIntent === "string") return paymentIntent;
  if (paymentIntent && typeof paymentIntent === "object" && "id" in paymentIntent) {
    const id = (paymentIntent as { id?: unknown }).id;
    return typeof id === "string" ? id : null;
  }

  return null;
}

async function createCheckoutSessionForInvoice(invoice: InvoicePaymentRow): Promise<{ url: string }> {
  const origin = await getRequestOrigin();
  const invoicePath = `/portal/invoices/${invoice.id}`;
  const session = await createCheckoutSession({
    invoiceId: invoice.id,
    amount: invoice.amount / 100,
    currency: invoice.currency,
    successUrl: `${origin}${invoicePath}?payment=success`,
    cancelUrl: `${origin}${invoicePath}?payment=cancelled`,
    metadata: {
      invoiceId: invoice.id,
      clubId: invoice.club_id,
      memberId: invoice.member_id,
    },
  });

  if (!session.url) {
    throw new InvoicePaymentError("Stripe did not return a checkout URL", "CHECKOUT_URL_MISSING", 502);
  }

  await storeStripeReference(invoice, getSessionPaymentIntentId(session.payment_intent) ?? session.id);

  return { url: session.url };
}

export async function createInvoiceCheckoutSession(invoiceId: string): Promise<{ url: string }> {
  const userId = await getCurrentUserId();
  const invoice = await loadInvoiceForPayment(invoiceId);

  await assertInvoicePaymentAccess(invoice, userId);

  return createCheckoutSessionForInvoice(invoice);
}

export async function payInvoice(invoiceId: string): Promise<{ url: string }> {
  const userId = await getCurrentUserId();
  const invoice = await loadInvoiceForPayment(invoiceId);

  await assertInvoicePaymentAccess(invoice, userId);

  if (!payableStatuses.has(invoice.status)) {
    throw new InvoicePaymentError("Invoice is not payable", "INVOICE_NOT_PAYABLE", 409);
  }

  return createCheckoutSessionForInvoice(invoice);
}
