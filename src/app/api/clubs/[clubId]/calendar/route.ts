export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";

import { ClubServiceError } from "@/features/clubs/service";
import { generateICalFeed } from "@/features/events/calendar";

type RouteContext = { params: Promise<{ clubId: string }> };

function jsonError(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { clubId } = await context.params;
    return await generateICalFeed(clubId);
  } catch (error) {
    if (error instanceof ClubServiceError) {
      return jsonError(error.code, error.message, error.statusCode);
    }

    console.error("Calendar feed API error", error);
    return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
  }
}
