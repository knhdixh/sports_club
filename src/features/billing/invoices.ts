import { z } from "zod";

import { canManageBilling, type ClubRole, type RoleGuardUser } from "@/lib/auth/roles";
import { auth } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";
import type { CreateInvoiceInput, InvoiceDTO, InvoiceItemDTO, InvoiceItemInput, InvoiceStatus } from "@/lib/types";
import { createInvoiceSchema, invoiceItemSchema, invoiceStatuses } from "@/lib/validations";

export type InvoiceWithItemsDTO = InvoiceDTO & { items: InvoiceItemDTO[] };

export type CreateBulkInvoicesInput = {
  teamId?: string;
  memberIds?: string[];
  dueDate: string;
  currency: string;
  description?: string;
  items: InvoiceItemInput[];
};

export type UpdateInvoiceInput = {
  dueDate?: string | null;
  currency?: string;
  description?: string | null;
  status?: InvoiceStatus;
  stripePaymentIntentId?: string | null;
};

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

type InvoiceItemRow = {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
};

type MembershipRow = {
  role: ClubRole;
};

const invoiceSelect =
  "id,club_id,member_id,reference_number,amount,currency,status,due_date,issued_date,description,stripe_payment_intent_id,reminder_count,last_reminded_at,created_at,updated_at";
const invoiceItemSelect = "id,invoice_id,description,quantity,unit_price,total";

const createBulkInvoicesSchema = z
  .object({
    teamId: z.string().uuid().optional(),
    memberIds: z.array(z.string().uuid()).min(1).optional(),
    dueDate: z.string().trim().min(1),
    currency: z.string().trim().length(3).toLowerCase(),
    description: z.string().trim().min(1).max(1000).optional(),
    items: z.array(invoiceItemSchema).min(1),
  })
  .refine((input) => Boolean(input.teamId) !== Boolean(input.memberIds), {
    message: "Provide either teamId or memberIds",
    path: ["teamId"],
  });

const updateInvoiceSchema = z.object({
  dueDate: z.string().trim().min(1).nullable().optional(),
  currency: z.string().trim().length(3).toLowerCase().optional(),
  description: z.string().trim().min(1).max(1000).nullable().optional(),
  status: z.enum(invoiceStatuses).optional(),
  stripePaymentIntentId: z.string().trim().min(1).nullable().optional(),
});

export class InvoiceServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "InvoiceServiceError";
  }
}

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

function toInvoiceItemDTO(row: InvoiceItemRow): InvoiceItemDTO {
  return {
    id: row.id,
    invoiceId: row.invoice_id,
    description: row.description,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    total: row.total,
  };
}

function withItems(invoice: InvoiceRow, items: InvoiceItemRow[]): InvoiceWithItemsDTO {
  return { ...toInvoiceDTO(invoice), items: items.map(toInvoiceItemDTO) };
}

function isMissingRowError(error: { code?: string } | null): boolean {
  return error?.code === "PGRST116";
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new InvoiceServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new InvoiceServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

async function getMembership(clubId: string, userId: string): Promise<MembershipRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("role")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load club membership");
  return data as MembershipRow | null;
}

async function requireBillingManager(clubId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const membership = await getMembership(clubId, userId);
  const guardUser: RoleGuardUser | null = membership
    ? { clubId, role: membership.role, clubs: [{ clubId, role: membership.role }] }
    : null;

  if (!canManageBilling(guardUser)) {
    throw new InvoiceServiceError("Billing access required", "FORBIDDEN", 403);
  }
}

function calculateAmount(items: InvoiceItemInput[]): number {
  return items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
}

async function assertMembersBelongToClub(clubId: string, memberIds: string[]): Promise<void> {
  const supabase = await createClient();
  const uniqueMemberIds = [...new Set(memberIds)];
  const { data, error } = await supabase.from("members").select("id").eq("club_id", clubId).in("id", uniqueMemberIds);

  assertNoDatabaseError(error, "Unable to verify invoice members");

  if ((data ?? []).length !== uniqueMemberIds.length) {
    throw new InvoiceServiceError("One or more members were not found in this club", "MEMBER_NOT_FOUND", 404);
  }
}

async function loadTeamMemberIds(clubId: string, teamId: string): Promise<string[]> {
  const supabase = await createClient();

  const { data: team, error: teamError } = await supabase
    .from("teams_groups")
    .select("id")
    .eq("id", teamId)
    .eq("club_id", clubId)
    .maybeSingle();

  assertNoDatabaseError(teamError, "Unable to verify team");

  if (!team) {
    throw new InvoiceServiceError("Team not found", "TEAM_NOT_FOUND", 404);
  }

  const { data: memberships, error: membershipError } = await supabase
    .from("club_memberships")
    .select("user_id")
    .eq("club_id", clubId)
    .eq("team_id", teamId);

  assertNoDatabaseError(membershipError, "Unable to load team memberships");

  const userIds = (memberships ?? []).map((membership) => membership.user_id).filter(Boolean) as string[];
  if (userIds.length === 0) return [];

  const { data: members, error: membersError } = await supabase
    .from("members")
    .select("id")
    .eq("club_id", clubId)
    .in("user_id", userIds);

  assertNoDatabaseError(membersError, "Unable to load team members");

  return [...new Set((members ?? []).map((member) => member.id as string))];
}

export async function generateReferenceNumber(clubId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select("reference_number")
    .eq("club_id", clubId)
    .like("reference_number", `${prefix}%`)
    .order("reference_number", { ascending: false })
    .limit(1);

  assertNoDatabaseError(error, "Unable to generate invoice reference");

  const lastReference = (data?.[0]?.reference_number as string | null | undefined) ?? null;
  const lastSequence = lastReference?.startsWith(prefix) ? Number.parseInt(lastReference.slice(prefix.length), 10) : 0;
  const nextSequence = Number.isFinite(lastSequence) ? lastSequence + 1 : 1;

  return `${prefix}${String(nextSequence).padStart(6, "0")}`;
}

export async function createInvoice(clubId: string, input: CreateInvoiceInput): Promise<InvoiceWithItemsDTO> {
  await requireBillingManager(clubId);
  const parsed = createInvoiceSchema.parse(input);
  await assertMembersBelongToClub(clubId, [parsed.memberId]);

  return insertInvoiceWithRetry(clubId, parsed);
}

async function insertInvoiceWithRetry(clubId: string, input: CreateInvoiceInput, attempt = 1): Promise<InvoiceWithItemsDTO> {
  const supabase = await createClient();
  const amount = calculateAmount(input.items);
  const referenceNumber = input.referenceNumber ?? (await generateReferenceNumber(clubId));

  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .insert({
      club_id: clubId,
      member_id: input.memberId,
      reference_number: referenceNumber,
      amount,
      currency: input.currency ?? "eur",
      due_date: input.dueDate ?? null,
      description: input.description ?? null,
    })
    .select(invoiceSelect)
    .single();

  if (invoiceError?.code === "23505" && !input.referenceNumber && attempt < 3) {
    return insertInvoiceWithRetry(clubId, input, attempt + 1);
  }

  assertNoDatabaseError(invoiceError, "Unable to create invoice");

  const invoiceRow = invoice as InvoiceRow;
  const { data: items, error: itemsError } = await supabase
    .from("invoice_items")
    .insert(
      input.items.map((item) => ({
        invoice_id: invoiceRow.id,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unitPrice,
      })),
    )
    .select(invoiceItemSelect);

  if (itemsError) {
    await supabase.from("invoices").delete().eq("id", invoiceRow.id);
    assertNoDatabaseError(itemsError, "Unable to create invoice items");
  }

  return withItems(invoiceRow, (items ?? []) as InvoiceItemRow[]);
}

export async function createBulkInvoices(
  clubId: string,
  input: CreateBulkInvoicesInput,
): Promise<{ count: number; invoices: InvoiceWithItemsDTO[] }> {
  await requireBillingManager(clubId);
  const parsed = createBulkInvoicesSchema.parse(input);
  const memberIds = parsed.teamId ? await loadTeamMemberIds(clubId, parsed.teamId) : [...new Set(parsed.memberIds ?? [])];

  if (memberIds.length === 0) {
    return { count: 0, invoices: [] };
  }

  await assertMembersBelongToClub(clubId, memberIds);

  const invoices: InvoiceWithItemsDTO[] = [];
  for (const memberId of memberIds) {
    invoices.push(
      await insertInvoiceWithRetry(clubId, {
        memberId,
        dueDate: parsed.dueDate,
        currency: parsed.currency,
        description: parsed.description,
        items: parsed.items,
      }),
    );
  }

  return { count: invoices.length, invoices };
}

export async function getInvoice(clubId: string, invoiceId: string): Promise<InvoiceWithItemsDTO | null> {
  await requireBillingManager(clubId);
  const supabase = await createClient();
  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .select(invoiceSelect)
    .eq("id", invoiceId)
    .eq("club_id", clubId)
    .maybeSingle();

  assertNoDatabaseError(invoiceError, "Unable to load invoice");
  if (!invoice) return null;

  const { data: items, error: itemsError } = await supabase
    .from("invoice_items")
    .select(invoiceItemSelect)
    .eq("invoice_id", invoiceId)
    .order("id", { ascending: true });

  assertNoDatabaseError(itemsError, "Unable to load invoice items");

  return withItems(invoice as InvoiceRow, (items ?? []) as InvoiceItemRow[]);
}

export async function listInvoices(clubId: string): Promise<InvoiceDTO[]> {
  await requireBillingManager(clubId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select(invoiceSelect)
    .eq("club_id", clubId)
    .order("created_at", { ascending: false });

  assertNoDatabaseError(error, "Unable to list invoices");
  return ((data ?? []) as InvoiceRow[]).map(toInvoiceDTO);
}

function assertAllowedStatusTransition(from: InvoiceStatus, to: InvoiceStatus): void {
  const allowed: Record<InvoiceStatus, InvoiceStatus[]> = {
    draft: ["sent", "cancelled"],
    sent: ["paid", "overdue"],
    paid: [],
    overdue: [],
    cancelled: [],
  };

  if (from !== to && !allowed[from].includes(to)) {
    throw new InvoiceServiceError(`Cannot move invoice from ${from} to ${to}`, "INVALID_STATUS_TRANSITION", 409);
  }
}

export async function updateInvoice(
  clubId: string,
  invoiceId: string,
  input: UpdateInvoiceInput,
): Promise<InvoiceWithItemsDTO> {
  await requireBillingManager(clubId);
  const parsed = updateInvoiceSchema.parse(input);
  const existing = await getInvoice(clubId, invoiceId);

  if (!existing) {
    throw new InvoiceServiceError("Invoice not found", "NOT_FOUND", 404);
  }

  if (parsed.status) {
    assertAllowedStatusTransition(existing.status, parsed.status);
  }

  const updatePayload: Record<string, unknown> = {};
  if (parsed.dueDate !== undefined) updatePayload.due_date = parsed.dueDate;
  if (parsed.currency !== undefined) updatePayload.currency = parsed.currency;
  if (parsed.description !== undefined) updatePayload.description = parsed.description;
  if (parsed.status !== undefined) updatePayload.status = parsed.status;
  if (parsed.stripePaymentIntentId !== undefined) updatePayload.stripe_payment_intent_id = parsed.stripePaymentIntentId;

  if (Object.keys(updatePayload).length === 0) {
    return existing;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .update(updatePayload)
    .eq("id", invoiceId)
    .eq("club_id", clubId)
    .select(invoiceSelect)
    .single();

  if (isMissingRowError(error)) {
    throw new InvoiceServiceError("Invoice not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(error, "Unable to update invoice");

  return { ...existing, ...toInvoiceDTO(data as InvoiceRow) };
}

export async function cancelInvoice(clubId: string, invoiceId: string): Promise<InvoiceWithItemsDTO> {
  return updateInvoice(clubId, invoiceId, { status: "cancelled" });
}

export async function getInvoicePDF(clubId: string, invoiceId: string): Promise<string> {
  const invoice = await getInvoice(clubId, invoiceId);

  if (!invoice) {
    throw new InvoiceServiceError("Invoice not found", "NOT_FOUND", 404);
  }

  const money = new Intl.NumberFormat("en", { style: "currency", currency: invoice.currency.toUpperCase() });
  const itemLines = invoice.items
    .map((item) => `${item.description} | ${item.quantity} x ${money.format(item.unitPrice / 100)} | ${money.format(item.total / 100)}`)
    .join("\n");

  return [
    `Invoice ${invoice.referenceNumber ?? invoice.id}`,
    `Status: ${invoice.status}`,
    `Issued: ${invoice.issuedDate}`,
    `Due: ${invoice.dueDate ?? "No due date"}`,
    invoice.description ? `Description: ${invoice.description}` : null,
    "",
    "Items",
    itemLines,
    "",
    `Total: ${money.format(invoice.amount / 100)}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}
