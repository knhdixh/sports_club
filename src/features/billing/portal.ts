"use server";

import { createClient } from "@/lib/supabase/server";
import { auth } from "@/lib/auth/config";
import type { InvoiceDTO } from "@/lib/types";

export async function getMemberInvoicesBySlug(clubSlug: string): Promise<InvoiceDTO[]> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new Error("Unauthorized");
  }

  const supabase = await createClient();

  const { data: club, error: clubError } = await supabase
    .from("clubs")
    .select("id")
    .eq("subdomain", clubSlug)
    .single();

  if (clubError || !club) {
    throw new Error("Club not found");
  }

  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("id")
    .eq("user_id", userId)
    .eq("club_id", club.id)
    .single();

  if (memberError || !member) {
    throw new Error("Member not found");
  }

  const { data: invoices, error: invoicesError } = await supabase
    .from("invoices")
    .select("*")
    .eq("member_id", member.id)
    .eq("club_id", club.id)
    .order("created_at", { ascending: false });

  if (invoicesError) {
    throw new Error("Failed to fetch invoices");
  }

  return invoices.map(invoice => ({
    id: invoice.id,
    clubId: invoice.club_id,
    memberId: invoice.member_id,
    referenceNumber: invoice.reference_number,
    amount: invoice.amount,
    currency: invoice.currency,
    status: invoice.status,
    dueDate: invoice.due_date,
    issuedDate: invoice.issued_date,
    description: invoice.description,
    stripePaymentIntentId: invoice.stripe_payment_intent_id,
    reminderCount: invoice.reminder_count,
    lastRemindedAt: invoice.last_reminded_at,
    createdAt: invoice.created_at,
    updatedAt: invoice.updated_at,
  }));
}
