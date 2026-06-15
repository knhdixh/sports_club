import { NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { GdprServiceError, recordConsent } from "@/features/gdpr/service";
import type { ApiError, ApiResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const consentRequestSchema = z.object({
  memberId: z.string().uuid(),
  type: z.enum(["privacy_policy", "data_processing", "marketing"]),
  granted: z.boolean().optional(),
});

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid consent payload", 400, { issues: JSON.stringify(error.issues) });
  }

  if (error instanceof GdprServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("GDPR consent API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

function getClientIp(request: Request): string | undefined {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || request.headers.get("x-real-ip") || undefined;
}

export async function POST(request: Request) {
  try {
    const payload = consentRequestSchema.parse(await request.json());
    const consentLog = await recordConsent(
      payload.memberId,
      payload.type,
      payload.granted ?? true,
      getClientIp(request),
      request.headers.get("user-agent") ?? undefined,
    );

    return NextResponse.json<ApiResponse<typeof consentLog>>({ data: consentLog }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
