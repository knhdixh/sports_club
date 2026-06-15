import { NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  cancelInvoice,
  getInvoice,
  getInvoicePDF,
  InvoiceServiceError,
  updateInvoice,
  type InvoiceWithItemsDTO,
} from "@/features/billing/invoices";
import type { ApiError, ApiResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string; invoiceId: string }>;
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

export async function GET(request: Request, context: RouteContext) {
  try {
    const { clubId, invoiceId } = await context.params;
    const searchParams = new URL(request.url).searchParams;

    if (searchParams.get("format") === "pdf") {
      const pdfText = await getInvoicePDF(clubId, invoiceId);
      return new Response(pdfText, {
        headers: {
          "content-disposition": `inline; filename="invoice-${invoiceId}.txt"`,
          "content-type": "text/plain; charset=utf-8",
        },
      });
    }

    const invoice = await getInvoice(clubId, invoiceId);

    if (!invoice) {
      return jsonError("NOT_FOUND", "Invoice not found", 404);
    }

    return NextResponse.json<ApiResponse<InvoiceWithItemsDTO>>({ data: invoice });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { clubId, invoiceId } = await context.params;
    const invoice = await updateInvoice(clubId, invoiceId, await request.json());

    return NextResponse.json<ApiResponse<InvoiceWithItemsDTO>>({ data: invoice });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { clubId, invoiceId } = await context.params;
    const invoice = await cancelInvoice(clubId, invoiceId);

    return NextResponse.json<ApiResponse<InvoiceWithItemsDTO>>({ data: invoice });
  } catch (error) {
    return handleError(error);
  }
}
