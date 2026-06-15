import { z } from "zod";

import { canManageBilling, type ClubRole, type RoleGuardUser } from "@/lib/auth/roles";
import { auth } from "@/lib/auth/config";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type RecurringChargeRow = {
  id: string;
  club_id: string;
  member_id: string;
  amount: number;
  currency: string;
  description: string | null;
  day_of_month: number;
  active: boolean;
  last_processed_month: string | null;
  created_at: string;
  updated_at: string;
};

type RecurringChargeDTO = {
  id: string;
  clubId: string;
  memberId: string;
  amount: number;
  currency: string;
  description: string | null;
  dayOfMonth: number;
  active: boolean;
  lastProcessedMonth: string | null;
  createdAt: string;
  updatedAt: string;
};

type SummaryError = {
  clubId: string;
  recurringChargeId: string;
  message: string;
};

export type MonthlyChargesSummary = {
  processed: number;
  failed: number;
  errors: SummaryError[];
};

const recurringChargeSchema = z.object({
  clubId: z.string().uuid(),
  memberId: z.string().uuid(),
  amount: z.number().int().nonnegative(),
  currency: z.string().trim().length(3).toLowerCase(),
  description: z.string().trim().min(1).max(1000).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
});

const invoiceSelect =
  "id,club_id,member_id,reference_number,amount,currency,status,due_date,issued_date,description,stripe_payment_intent_id,created_at,updated_at";


export class RecurringChargeServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "RecurringChargeServiceError";
  }
}

function toRecurringChargeDTO(row: RecurringChargeRow): RecurringChargeDTO {
  return {
    id: row.id,
    clubId: row.club_id,
    memberId: row.member_id,
    amount: row.amount,
    currency: row.currency,
    description: row.description,
    dayOfMonth: row.day_of_month,
    active: row.active,
    lastProcessedMonth: row.last_processed_month,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new RecurringChargeServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new RecurringChargeServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

async function getMembership(clubId: string, userId: string): Promise<{ role: ClubRole } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("role")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load club membership");
  return (data as { role: ClubRole } | null) ?? null;
}

async function requireBillingManager(clubId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const membership = await getMembership(clubId, userId);
  const guardUser: RoleGuardUser | null = membership
    ? { clubId, role: membership.role, clubs: [{ clubId, role: membership.role }] }
    : null;

  if (!canManageBilling(guardUser)) {
    throw new RecurringChargeServiceError("Billing access required", "FORBIDDEN", 403);
  }
}

async function assertMemberBelongsToClub(clubId: string, memberId: string): Promise<void> {
  const { data, error } = await adminClient.from("members").select("id").eq("club_id", clubId).eq("id", memberId).maybeSingle();

  assertNoDatabaseError(error, "Unable to verify recurring charge member");

  if (!data) {
    throw new RecurringChargeServiceError("Member not found in this club", "MEMBER_NOT_FOUND", 404);
  }
}

function startOfMonth(date: Date): string {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

function dueDateForMonth(date: Date, dayOfMonth: number): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const normalizedDay = Math.min(Math.max(dayOfMonth, 1), lastDay);

  return new Date(Date.UTC(year, month, normalizedDay)).toISOString().slice(0, 10);
}

function recurringInvoiceReference(recurringChargeId: string, monthKey: string): string {
  return `RC-${monthKey.replace(/-/g, "")}-${recurringChargeId.slice(0, 8)}`;
}


async function createRecurringInvoice(params: {
  recurringCharge: RecurringChargeRow;
  dueDate: string;
  monthKey: string;
}): Promise<void> {
  const referenceNumber = recurringInvoiceReference(params.recurringCharge.id, params.monthKey);
  const invoiceDescription = params.recurringCharge.description ?? "Monthly membership charge";

  const { data: invoice, error: invoiceError } = await adminClient
    .from("invoices")
    .insert({
      club_id: params.recurringCharge.club_id,
      member_id: params.recurringCharge.member_id,
      reference_number: referenceNumber,
      amount: params.recurringCharge.amount,
      currency: params.recurringCharge.currency,
      due_date: params.dueDate,
      description: invoiceDescription,
    })
    .select(invoiceSelect)
    .single();

  if (invoiceError?.code === "23505") {
    return;
  }

  assertNoDatabaseError(invoiceError, "Unable to create recurring invoice");
  const createdInvoice = invoice;
  if (!createdInvoice) {
    throw new RecurringChargeServiceError("Failed to create recurring invoice", "DATABASE_ERROR", 500);
  }

  const { error: itemsError } = await adminClient.from("invoice_items").insert({
    invoice_id: createdInvoice.id,
    description: invoiceDescription,
    quantity: 1,
    unit_price: params.recurringCharge.amount,
  });

  if (itemsError?.code === "23505") {
    return;
  }

  assertNoDatabaseError(itemsError, "Unable to create recurring invoice items");
}

async function markRecurringChargeProcessed(recurringChargeId: string, monthKey: string): Promise<void> {
  const { error } = await adminClient
    .from("recurring_charges")
    .update({ last_processed_month: monthKey })
    .eq("id", recurringChargeId);

  assertNoDatabaseError(error, "Unable to mark recurring charge as processed");
}

async function loadRecurringCharges(clubId?: string): Promise<RecurringChargeRow[]> {
  let query = adminClient
    .from("recurring_charges")
    .select("id,club_id,member_id,amount,currency,description,day_of_month,active,last_processed_month,created_at,updated_at")
    .eq("active", true)
    .order("created_at", { ascending: true });

  if (clubId) {
    query = query.eq("club_id", clubId);
  }

  const { data, error } = await query;
  assertNoDatabaseError(error, "Unable to load recurring charges");

  return (data ?? []) as RecurringChargeRow[];
}

function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }

  return batches;
}

export async function createRecurringCharge(
  clubId: string,
  memberId: string,
  amount: number,
  currency: string,
  description?: string,
  dayOfMonth?: number,
): Promise<RecurringChargeDTO> {
  await requireBillingManager(clubId);

  const parsed = recurringChargeSchema.parse({
    clubId,
    memberId,
    amount,
    currency,
    description,
    dayOfMonth,
  });

  await assertMemberBelongsToClub(parsed.clubId, parsed.memberId);

  const { data, error } = await adminClient
    .from("recurring_charges")
    .insert({
      club_id: parsed.clubId,
      member_id: parsed.memberId,
      amount: parsed.amount,
      currency: parsed.currency,
      description: parsed.description ?? null,
      day_of_month: parsed.dayOfMonth ?? 1,
    })
    .select("id,club_id,member_id,amount,currency,description,day_of_month,active,last_processed_month,created_at,updated_at")
    .single();

  assertNoDatabaseError(error, "Unable to create recurring charge");
  return toRecurringChargeDTO(data as RecurringChargeRow);
}

export async function processMonthlyCharges(clubId?: string): Promise<MonthlyChargesSummary> {
  const current = new Date();
  const monthKey = startOfMonth(current);
  const charges = (await loadRecurringCharges(clubId)).filter((charge) => !charge.last_processed_month || charge.last_processed_month < monthKey);

  const summary: MonthlyChargesSummary = { processed: 0, failed: 0, errors: [] };

  for (const batch of chunk(charges, 50)) {
    for (const charge of batch) {
      try {
        await createRecurringInvoice({ recurringCharge: charge, dueDate: dueDateForMonth(current, charge.day_of_month), monthKey });
        await markRecurringChargeProcessed(charge.id, monthKey);
        summary.processed += 1;
      } catch (error) {
        summary.failed += 1;
        summary.errors.push({
          clubId: charge.club_id,
          recurringChargeId: charge.id,
          message: error instanceof Error ? error.message : "Unable to process recurring charge",
        });
      }
    }
  }

  return summary;
}
