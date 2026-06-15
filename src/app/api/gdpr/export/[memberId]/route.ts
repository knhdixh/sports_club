import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { exportMemberData, GdprServiceError, resolveMemberClubId } from "@/features/gdpr/service";
import type { ApiError } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ memberId: string }>;
};

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid GDPR export request", 400, { issues: JSON.stringify(error.issues) });
  }

  if (error instanceof GdprServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("GDPR export API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { memberId } = await context.params;
    const searchParams = new URL(request.url).searchParams;
    const clubId = searchParams.get("clubId") ?? (await resolveMemberClubId(memberId));
    const exportedData = await exportMemberData(memberId, clubId);

    return NextResponse.json(exportedData);
  } catch (error) {
    return handleError(error);
  }
}
