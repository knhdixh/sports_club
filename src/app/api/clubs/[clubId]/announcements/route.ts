export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { createAnnouncement, listAnnouncements } from "@/features/communication/announcements";
import type { ApiResponse } from "@/lib/types";

export async function POST(request: Request, { params }: { params: Promise<{ clubId: string }> }) {
  try {
    const { clubId } = await params;
    const body = await request.json();
    
    const announcement = await createAnnouncement(clubId, {
      title: body.title,
      body: body.body,
      authorId: body.authorId,
      target: body.target,
    });

    return NextResponse.json<ApiResponse<unknown>>({ data: announcement }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: { message } }, { status: 500 });
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ clubId: string }> }) {
  try {
    const { clubId } = await params;
    const { searchParams } = new URL(request.url);
    const page = searchParams.get("page") ? parseInt(searchParams.get("page")!) : undefined;
    const pageSize = searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : undefined;

    const result = await listAnnouncements(clubId, { page, pageSize });

    return NextResponse.json<ApiResponse<unknown>>({ data: result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: { message } }, { status: 500 });
  }
}
