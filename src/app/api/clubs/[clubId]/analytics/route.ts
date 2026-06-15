export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  getMembershipStats,
  getFinancialStats,
  getAttendanceStats,
  getEventStats,
  getGrowthTrends,
} from "@/features/analytics/queries";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clubId: string }> }
) {
  try {
    const { clubId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get("type");

    if (!clubId) {
      return NextResponse.json({ error: "Missing clubId" }, { status: 400 });
    }

    let data;
    switch (type) {
      case "membership":
        data = await getMembershipStats(clubId);
        break;
      case "financial":
        data = await getFinancialStats(clubId);
        break;
      case "attendance":
        data = await getAttendanceStats(clubId);
        break;
      case "events":
        data = await getEventStats(clubId);
        break;
      case "growth":
        data = await getGrowthTrends(clubId);
        break;
      default:
        return NextResponse.json(
          { error: "Invalid or missing type parameter" },
          { status: 400 }
        );
    }

    return NextResponse.json({ data, meta: { type, clubId } });
  } catch (error: unknown) {
    console.error("Analytics API Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
