"use server";

import { listInvoices, createInvoice, updateInvoice, cancelInvoice, createBulkInvoices, type CreateBulkInvoicesInput } from "@/features/billing/invoices";
import { CreateInvoiceInput, UpdateInvoiceInput } from "@/lib/types";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function getClubId(clubSlug: string) {
  const supabase = await createClient();
  const { data: club } = await supabase
    .from("clubs")
    .select("id")
    .eq("subdomain", clubSlug)
    .single();

  if (!club) {
    throw new Error("Club not found");
  }
  return club.id;
}

export async function getInvoicesAction(clubSlug: string) {
  try {
    const clubId = await getClubId(clubSlug);
    const invoices = await listInvoices(clubId);
    return { data: invoices };
  } catch (error) {
    console.error("Failed to get invoices:", error);
    throw new Error("Failed to get invoices");
  }
}

export async function createInvoiceAction(clubSlug: string, input: CreateInvoiceInput) {
  try {
    const clubId = await getClubId(clubSlug);
    const invoice = await createInvoice(clubId, input);
    revalidatePath(`/${clubSlug}/billing`);
    return { data: invoice };
  } catch (error) {
    console.error("Failed to create invoice:", error);
    throw new Error("Failed to create invoice");
  }
}

export async function updateInvoiceAction(clubSlug: string, invoiceId: string, input: UpdateInvoiceInput) {
  try {
    const clubId = await getClubId(clubSlug);
    const invoice = await updateInvoice(clubId, invoiceId, input);
    revalidatePath(`/${clubSlug}/billing`);
    return { data: invoice };
  } catch (error) {
    console.error("Failed to update invoice:", error);
    throw new Error("Failed to update invoice");
  }
}

export async function cancelInvoiceAction(clubSlug: string, invoiceId: string) {
  try {
    const clubId = await getClubId(clubSlug);
    const invoice = await cancelInvoice(clubId, invoiceId);
    revalidatePath(`/${clubSlug}/billing`);
    return { data: invoice };
  } catch (error) {
    console.error("Failed to cancel invoice:", error);
    throw new Error("Failed to cancel invoice");
  }
}

export async function createBulkInvoicesAction(clubSlug: string, input: CreateBulkInvoicesInput) {
  try {
    const clubId = await getClubId(clubSlug);
    const result = await createBulkInvoices(clubId, input);
    revalidatePath(`/${clubSlug}/billing`);
    return { data: result };
  } catch (error) {
    console.error("Failed to create bulk invoices:", error);
    throw new Error("Failed to create bulk invoices");
  }
}
