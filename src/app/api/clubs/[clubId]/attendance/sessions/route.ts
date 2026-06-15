export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { createSession, listSessions } from "@/features/attendance/sessions";
import { ApiResponse } from "@/lib/types";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clubId: string }> }
) {
  try {
    const { clubId } = await params;
    const searchParams = request.nextUrl.searchParams;
    
    const date = searchParams.get("date") || undefined;
    const coachId = searchParams.get("coachId") || undefined;
    const status = searchParams.get("status") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "25", 10);

    const result = await listSessions(clubId, {
      date,
      coachId,
      status,
      page,
      pageSize,
    });

    return NextResponse.json<ApiResponse<unknown>>({ data: result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to list sessions";
    return NextResponse.json(
      { error: { message } },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clubId: string }> }
) {
  try {
    const { clubId } = await params;
    const body = await request.json();

    const session = await createSession(clubId, {
      eventId: body.eventId,
      coachId: body.coachId,
      date: body.date,
      startTime: body.startTime,
      endTime: body.endTime,
      notes: body.notes,
    });

    return NextResponse.json<ApiResponse<unknown>>({ data: session }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create session";
    return NextResponse.json(
      { error: { message } },
      { status: 500 }
    );
  }
}
