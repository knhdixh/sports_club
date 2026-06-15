import type { InvoiceDTO, InvoiceStatus } from "@/lib/types";
import { adminClient } from "@/lib/supabase/admin";

import { InvoiceServiceError } from "./invoices";

type InvoiceRow = {
  id: string;
  club_id: string;
  member_id: string;
  reference_number: string | null;
  amount: number;
  currency: string;
  status: InvoiceStatus;
  due_date: string | null;
  issued_date: string;
  description: string | null;
  stripe_payment_intent_id: string | null;
  reminder_count: number;
  last_reminded_at: string | null;
  created_at: string;
  updated_at: string;
};

type ClubRow = { name: string };
type MemberRow = { email: string | null };

const invoiceSelect =
  "id,club_id,member_id,reference_number,amount,currency,status,due_date,issued_date,description,stripe_payment_intent_id,reminder_count,last_reminded_at,created_at,updated_at";
const dayMs = 24 * 60 * 60 * 1000;
const defaultReminderDays = [3, 7, 14];

function toInvoiceDTO(row: InvoiceRow): InvoiceDTO {
  return {
    id: row.id,
    clubId: row.club_id,
    memberId: row.member_id,
    referenceNumber: row.reference_number,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
    dueDate: row.due_date,
    issuedDate: row.issued_date,
    description: row.description,
    stripePaymentIntentId: row.stripe_payment_intent_id,
    reminderCount: row.reminder_count,
    lastReminderAt: row.last_reminded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new InvoiceServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

function parseReminderSchedule(): number[] {
  const raw = process.env.BILLING_REMINDER_DAYS;
  if (!raw) return defaultReminderDays;

  const parsed = raw
    .split(",")
    .map((value) => Number.parseInt(value.trim(), 10))
    .filter((value) => Number.isInteger(value) && value > 0);

  return parsed.length > 0 ? [...new Set(parsed)].sort((left, right) => left - right) : defaultReminderDays;
}

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function daysPastDue(dueDate: string | null, now = new Date()): number {
  if (!dueDate) return -1;
  return Math.floor((now.getTime() - parseDateOnly(dueDate).getTime()) / dayMs);
}

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

function getAppBaseUrl(): string {
  const candidate =
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ??
    "http://localhost:3000";

  return candidate.replace(/\/$/, "");
}

async function loadClubName(clubId: string): Promise<string> {
  const { data, error } = await adminClient.from("clubs").select("name").eq("id", clubId).maybeSingle();
  assertNoDatabaseError(error, "Unable to load club");
  return (data as ClubRow | null)?.name ?? "Sports Club";
}

async function loadMemberEmail(memberId: string): Promise<string | null> {
  const { data, error } = await adminClient.from("members").select("email").eq("id", memberId).maybeSingle();
  assertNoDatabaseError(error, "Unable to load member");
  return (data as MemberRow | null)?.email ?? null;
}

async function loadInvoice(invoiceId: string, clubId?: string): Promise<InvoiceRow | null> {
  let query = adminClient.from("invoices").select(invoiceSelect).eq("id", invoiceId);
  if (clubId) query = query.eq("club_id", clubId);

  const { data, error } = await query.maybeSingle();
  assertNoDatabaseError(error, "Unable to load invoice");
  return (data as InvoiceRow | null) ?? null;
}

async function saveReminderState(invoice: InvoiceRow, reminderCount: number): Promise<InvoiceRow> {
  const { data, error } = await adminClient
    .from("invoices")
    .update({
      reminder_count: reminderCount,
      last_reminded_at: new Date().toISOString(),
      status: invoice.status === "sent" ? "overdue" : invoice.status,
    })
    .eq("id", invoice.id)
    .eq("club_id", invoice.club_id)
    .select(invoiceSelect)
    .single();

  assertNoDatabaseError(error, "Unable to update reminder state");
  return data as InvoiceRow;
}

function buildInvoiceUrl(invoiceId: string): string {
  return `${getAppBaseUrl()}/portal/invoices/${invoiceId}`;
}

function canSendReminder(invoice: InvoiceRow): boolean {
  return invoice.status === "overdue" || invoice.status === "sent";
}

function eligibleForReminder(invoice: InvoiceRow, reminderDays = parseReminderSchedule(), now = new Date()): boolean {
  if (!canSendReminder(invoice) || !invoice.due_date) return false;

  const reminderCount = invoice.reminder_count ?? 0;
  const nextReminderDay = reminderDays[reminderCount];
  if (nextReminderDay === undefined) return false;

  return daysPastDue(invoice.due_date, now) >= nextReminderDay;
}

async function sendReminderEmail(invoice: InvoiceRow): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;

  const to = await loadMemberEmail(invoice.member_id);
  if (!to) return;

  const clubName = await loadClubName(invoice.club_id);

  try {
    const { sendEmail } = await import("@/lib/email/index");
    await sendEmail({
      to,
      subject: `${clubName}: payment reminder for invoice ${invoice.reference_number ?? invoice.id}`,
      template: "invoice",
      data: {
        clubName,
        invoiceNumber: invoice.reference_number ?? invoice.id,
        amount: formatCurrency(invoice.amount, invoice.currency),
        dueDate: invoice.due_date ?? "No due date",
        paymentUrl: buildInvoiceUrl(invoice.id),
      },
    });
  } catch (error) {
    throw new InvoiceServiceError(
      error instanceof Error ? error.message : "Unable to send reminder email",
      "REMINDER_EMAIL_FAILED",
      502,
    );
  }
}

export async function checkOverdueInvoices(clubId?: string): Promise<InvoiceDTO[]> {
  const today = new Date().toISOString().slice(0, 10);
  let query = adminClient
    .from("invoices")
    .select(invoiceSelect)
    .eq("status", "sent")
    .lt("due_date", today)
    .order("due_date", { ascending: true });

  if (clubId) {
    query = query.eq("club_id", clubId);
  }

  const { data, error } = await query;
  assertNoDatabaseError(error, "Unable to load overdue invoices");

  const overdueInvoices = (data ?? []) as InvoiceRow[];
  const updated: InvoiceDTO[] = [];

  for (const invoice of overdueInvoices) {
    const { data: row, error: updateError } = await adminClient
      .from("invoices")
      .update({ status: "overdue" })
      .eq("id", invoice.id)
      .eq("club_id", invoice.club_id)
      .select(invoiceSelect)
      .single();

    assertNoDatabaseError(updateError, "Unable to mark invoice overdue");
    updated.push(toInvoiceDTO(row as InvoiceRow));
  }

  return updated;
}

export async function sendReminder(invoiceId: string): Promise<InvoiceDTO> {
  const invoice = await loadInvoice(invoiceId);

  if (!invoice) {
    throw new InvoiceServiceError("Invoice not found", "NOT_FOUND", 404);
  }

  if (!canSendReminder(invoice)) {
    throw new InvoiceServiceError("Invoice is not eligible for reminders", "INVALID_INVOICE_STATUS", 409);
  }

  const saved = await saveReminderState(invoice, (invoice.reminder_count ?? 0) + 1);
  await sendReminderEmail(saved);
  return toInvoiceDTO(saved);
}

export async function sendBulkReminders(clubId: string): Promise<{ count: number; invoices: InvoiceDTO[] }> {
  await checkOverdueInvoices(clubId);

  const { data, error } = await adminClient
    .from("invoices")
    .select(invoiceSelect)
    .eq("club_id", clubId)
    .eq("status", "overdue")
    .order("due_date", { ascending: true });

  assertNoDatabaseError(error, "Unable to load overdue invoices");

  const reminders: InvoiceDTO[] = [];
  for (const invoice of (data ?? []) as InvoiceRow[]) {
    if (!eligibleForReminder(invoice)) continue;
    reminders.push(await sendReminder(invoice.id));
  }

  return { count: reminders.length, invoices: reminders };
}
