import { NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { anonymizeMember, deleteMember, GdprServiceError, resolveMemberClubId } from "@/features/gdpr/service";
import type { ApiError, ApiResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ memberId: string }>;
};

const deleteRequestSchema = z
  .object({
    clubId: z.string().uuid().optional(),
    mode: z.enum(["anonymize", "delete"]).default("anonymize"),
  })
  .default({ mode: "anonymize" });

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid GDPR deletion request", 400, { issues: JSON.stringify(error.issues) });
  }

  if (error instanceof GdprServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("GDPR delete API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

async function parseBody(request: Request): Promise<unknown> {
  const text = await request.text();
  return text ? JSON.parse(text) : undefined;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { memberId } = await context.params;
    const payload = deleteRequestSchema.parse(await parseBody(request));
    const clubId = payload.clubId ?? (await resolveMemberClubId(memberId));
    const result =
      payload.mode === "delete" ? await deleteMember(memberId, clubId) : await anonymizeMember(memberId, clubId);

    return NextResponse.json<ApiResponse<typeof result>>({ data: result });
  } catch (error) {
    return handleError(error);
  }
}
