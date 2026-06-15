export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getAnnouncement, deleteAnnouncement } from "@/features/communication/announcements";
import type { ApiResponse } from "@/lib/types";

export async function GET(request: Request, { params }: { params: Promise<{ clubId: string; announcementId: string }> }) {
  try {
    const { clubId, announcementId } = await params;
    const announcement = await getAnnouncement(announcementId, clubId);

    if (!announcement) {
      return NextResponse.json({ error: { message: "Not found" } }, { status: 404 });
    }

    return NextResponse.json<ApiResponse<unknown>>({ data: announcement });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: { message } }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ clubId: string; announcementId: string }> }) {
  try {
    const { clubId, announcementId } = await params;
    await deleteAnnouncement(announcementId, clubId);

    return new NextResponse(null, { status: 204 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: { message } }, { status: 500 });
  }
}
