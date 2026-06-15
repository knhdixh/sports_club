import { NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  createBulkInvoices,
  createInvoice,
  InvoiceServiceError,
  listInvoices,
  type InvoiceWithItemsDTO,
} from "@/features/billing/invoices";
import type { ApiError, ApiResponse, InvoiceDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string }>;
};

type BulkInvoiceResponse = {
  count: number;
  invoices: InvoiceWithItemsDTO[];
};

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid invoice payload", 400, {
      issues: JSON.stringify(error.issues),
    });
  }

  if (error instanceof InvoiceServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("Invoice API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

function isBulkPayload(payload: unknown): boolean {
  return Boolean(
    payload &&
      typeof payload === "object" &&
      ("teamId" in payload || "memberIds" in payload || ("bulk" in payload && (payload as { bulk?: unknown }).bulk === true)),
  );
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { clubId } = await context.params;
    const invoices = await listInvoices(clubId);

    return NextResponse.json<ApiResponse<InvoiceDTO[]>>({ data: invoices });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { clubId } = await context.params;
    const payload = await request.json();

    if (isBulkPayload(payload)) {
      const result = await createBulkInvoices(clubId, payload);
      return NextResponse.json<ApiResponse<BulkInvoiceResponse>>({ data: result }, { status: 201 });
    }

    const invoice = await createInvoice(clubId, payload);
    return NextResponse.json<ApiResponse<InvoiceWithItemsDTO>>({ data: invoice }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
