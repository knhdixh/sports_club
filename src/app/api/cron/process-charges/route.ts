import { NextResponse } from "next/server";

import { processMonthlyCharges } from "@/features/billing/recurring";
import type { ApiError, ApiResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteResponse = {
  processed: number;
  failed: number;
  errors: Array<{ clubId: string; recurringChargeId: string; message: string }>;
};

function jsonError(code: string, message: string, status: number) {
  return NextResponse.json<ApiError>({ error: { code, message } }, { status });
}

function verifyCronSecret(request: Request): boolean {
  const expected = process.env.CRON_SECRET;

  if (!expected) {
    throw new Error("CRON_SECRET is not configured");
  }

  const authorization = request.headers.get("authorization");
  const secretHeader = request.headers.get("x-cron-secret");
  const provided =
    secretHeader ?? authorization?.replace(/^Bearer\s+/i, "") ?? new URL(request.url).searchParams.get("secret") ?? "";

  return provided === expected;
}

export async function POST(request: Request) {
  try {
    if (!verifyCronSecret(request)) {
      return jsonError("UNAUTHORIZED", "Invalid cron secret", 401);
    }

    const clubId = new URL(request.url).searchParams.get("clubId") ?? undefined;
    const summary = await processMonthlyCharges(clubId);

    return NextResponse.json<ApiResponse<RouteResponse>>({ data: summary });
  } catch (error) {
    if (error instanceof Error && error.message === "CRON_SECRET is not configured") {
      return jsonError("INTERNAL_SERVER_ERROR", error.message, 500);
    }

    console.error("Cron charge processing failed", error);
    return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
  }
}
