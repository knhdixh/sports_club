export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getSession, updateSessionStatus } from "@/features/attendance/sessions";
import { ApiResponse } from "@/lib/types";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clubId: string; sessionId: string }> }
) {
  try {
    const { clubId, sessionId } = await params;

    const session = await getSession(sessionId, clubId);
    if (!session) {
      return NextResponse.json(
        { error: { message: "Session not found" } },
        { status: 404 }
      );
    }

    return NextResponse.json<ApiResponse<unknown>>({ data: session });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to get session";
    return NextResponse.json(
      { error: { message } },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ clubId: string; sessionId: string }> }
) {
  try {
    const { clubId, sessionId } = await params;
    const body = await request.json();

    if (!body.status) {
      return NextResponse.json(
        { error: { message: "Status is required" } },
        { status: 400 }
      );
    }

    const session = await updateSessionStatus(sessionId, clubId, body.status);

    return NextResponse.json<ApiResponse<unknown>>({ data: session });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update session status";
    return NextResponse.json(
      { error: { message } },
      { status: 500 }
    );
  }
}
