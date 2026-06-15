import { z } from "zod";

import { adminClient } from "@/lib/supabase/admin";
import type { InvoiceDTO, InvoiceItemInput } from "@/lib/types";

import { createBulkInvoices, createInvoice, updateInvoice, type InvoiceWithItemsDTO } from "./invoices";

export type FeeType = "membership" | "course" | "event" | "other";
export type FeeRecurring = boolean | { pattern?: "monthly"; startDate?: string };

export type FeeConfig = {
  amount: number;
  type: FeeType;
  currency?: string;
  description?: string;
  dueDate?: string;
  recurring?: FeeRecurring;
};

export type FeeAssignmentDTO = {
  id: string;
  clubId: string;
  memberId: string;
  invoiceId: string;
  amount: number;
  currency: string;
  feeType: FeeType;
  description: string | null;
  dueDate: string | null;
  recurring: boolean;
  recurrencePattern: string | null;
  nextGenerationDate: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

type FeeAssignmentRow = {
  id: string;
  club_id: string;
  member_id: string;
  invoice_id: string;
  amount: number;
  currency: string;
  fee_type: FeeType;
  description: string | null;
  due_date: string | null;
  recurring: boolean;
  recurrence_pattern: string | null;
  next_generation_date: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

const assignBulkFeeSchema = z
  .object({
    teamId: z.string().uuid().optional(),
    memberIds: z.array(z.string().uuid()).min(1).optional(),
    feeConfig: z.object({
      amount: z.number().int().nonnegative(),
      type: z.enum(["membership", "course", "event", "other"]),
      currency: z.string().trim().length(3).toLowerCase().optional(),
      description: z.string().trim().min(1).max(1000).optional(),
      dueDate: z.string().trim().min(1).optional(),
      recurring: z.union([
        z.boolean(),
        z.object({ pattern: z.literal("monthly").optional(), startDate: z.string().trim().min(1).optional() }),
      ]).optional(),
    }),
  })
  .refine((input) => Boolean(input.teamId) !== Boolean(input.memberIds), {
    message: "Provide either teamId or memberIds",
    path: ["teamId"],
  });

function toInvoiceDTO(invoice: InvoiceWithItemsDTO): InvoiceDTO {
  return invoice;
}

function toFeeAssignmentDTO(row: FeeAssignmentRow): FeeAssignmentDTO {
  return {
    id: row.id,
    clubId: row.club_id,
    memberId: row.member_id,
    invoiceId: row.invoice_id,
    amount: row.amount,
    currency: row.currency,
    feeType: row.fee_type,
    description: row.description,
    dueDate: row.due_date,
    recurring: row.recurring,
    recurrencePattern: row.recurrence_pattern,
    nextGenerationDate: row.next_generation_date,
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeFeeDescription(type: FeeType, description?: string): string {
  if (description) return description;

  switch (type) {
    case "membership":
      return "Membership fee";
    case "course":
      return "Course fee";
    case "event":
      return "Event fee";
    default:
      return "Fee assignment";
  }
}

function isRecurringMonthly(recurring?: FeeRecurring): boolean {
  if (recurring === true) return true;
  if (!recurring || typeof recurring !== "object") return false;
  return recurring.pattern === "monthly";
}

function addMonthsISO(dateValue?: string): string | null {
  const base = dateValue ? new Date(`${dateValue}T00:00:00.000Z`) : new Date();
  if (Number.isNaN(base.getTime())) return null;

  const next = new Date(base);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 10);
}

async function insertFeeAssignment(
  clubId: string,
  memberId: string,
  invoiceId: string,
  feeConfig: FeeConfig,
): Promise<FeeAssignmentDTO> {
  const recurring = isRecurringMonthly(feeConfig.recurring);
  const { data, error } = await adminClient
    .from("fee_assignments")
    .insert({
      club_id: clubId,
      member_id: memberId,
      invoice_id: invoiceId,
      amount: feeConfig.amount,
      currency: feeConfig.currency ?? "eur",
      fee_type: feeConfig.type,
      description: feeConfig.description ?? null,
      due_date: feeConfig.dueDate ?? null,
      recurring,
      recurrence_pattern: recurring ? "monthly" : null,
      next_generation_date: recurring ? addMonthsISO(feeConfig.dueDate) : null,
    })
    .select("id,club_id,member_id,invoice_id,amount,currency,fee_type,description,due_date,recurring,recurrence_pattern,next_generation_date,active,created_at,updated_at")
    .single();

  if (error) {
    await adminClient.from("invoices").delete().eq("id", invoiceId).eq("club_id", clubId);
    throw new Error(error.message ?? "Unable to create fee assignment");
  }

  return toFeeAssignmentDTO(data as FeeAssignmentRow);
}

export async function assignFee(
  clubId: string,
  memberId: string,
  amount: number,
  type: FeeType,
  currency?: string,
  description?: string,
  dueDate?: string,
  recurring?: FeeRecurring,
): Promise<InvoiceDTO> {
  const itemDescription = normalizeFeeDescription(type, description);
  const invoice = await createInvoice(clubId, {
    memberId,
    dueDate,
    currency,
    description: itemDescription,
    items: [{ description: itemDescription, quantity: 1, unitPrice: amount } as InvoiceItemInput],
  });

  const sentInvoice = await updateInvoice(clubId, invoice.id, { status: "sent" });

  await insertFeeAssignment(clubId, memberId, sentInvoice.id, {
    amount,
    type,
    currency,
    description: itemDescription,
    dueDate,
    recurring,
  });

  return toInvoiceDTO(sentInvoice);
}

export async function assignBulkFee(
  clubId: string,
  teamId?: string,
  memberIds?: string[],
  feeConfig?: FeeConfig,
): Promise<{ count: number; invoices: InvoiceDTO[] }> {
  const parsed = assignBulkFeeSchema.parse({ teamId, memberIds, feeConfig });
  const description = normalizeFeeDescription(parsed.feeConfig.type, parsed.feeConfig.description);
  const result = await createBulkInvoices(clubId, {
    teamId: parsed.teamId,
    memberIds: parsed.memberIds,
    dueDate: parsed.feeConfig.dueDate ?? new Date().toISOString().slice(0, 10),
    currency: parsed.feeConfig.currency ?? "eur",
    description,
    items: [{ description, quantity: 1, unitPrice: parsed.feeConfig.amount } as InvoiceItemInput],
  });

  const sentInvoices: InvoiceDTO[] = [];
  for (const invoice of result.invoices) {
    const sentInvoice = await updateInvoice(clubId, invoice.id, { status: "sent" });
    sentInvoices.push(sentInvoice);

    await insertFeeAssignment(clubId, sentInvoice.memberId, sentInvoice.id, {
      amount: parsed.feeConfig.amount,
      type: parsed.feeConfig.type,
      currency: parsed.feeConfig.currency,
      description,
      dueDate: parsed.feeConfig.dueDate ?? sentInvoice.dueDate ?? undefined,
      recurring: parsed.feeConfig.recurring,
    });
  }

  return {
    count: sentInvoices.length,
    invoices: sentInvoices,
  };
}

export async function getMemberFees(memberId: string, clubId: string): Promise<FeeAssignmentDTO[]> {
  const { data, error } = await adminClient
    .from("fee_assignments")
    .select("id,club_id,member_id,invoice_id,amount,currency,fee_type,description,due_date,recurring,recurrence_pattern,next_generation_date,active,created_at,updated_at")
    .eq("club_id", clubId)
    .eq("member_id", memberId)
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message ?? "Unable to load member fees");
  }

  return (data ?? []).map((row) => toFeeAssignmentDTO(row as FeeAssignmentRow));
}
