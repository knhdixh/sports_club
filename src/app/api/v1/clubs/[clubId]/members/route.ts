import { NextRequest, NextResponse } from "next/server";
import { listMembers } from "@/features/members/service";

// Simple in-memory rate limiting (for demonstration)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(req: NextRequest): { allowed: boolean; headers: HeadersInit } {
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxRequests = 60;

  let record = rateLimitMap.get(ip);
  if (!record || record.resetTime < now) {
    record = { count: 0, resetTime: now + windowMs };
  }

  record.count++;
  rateLimitMap.set(ip, record);

  const remaining = Math.max(0, maxRequests - record.count);
  const headers = {
    "X-RateLimit-Limit": maxRequests.toString(),
    "X-RateLimit-Remaining": remaining.toString(),
    "X-RateLimit-Reset": Math.ceil(record.resetTime / 1000).toString(),
  };

  return { allowed: record.count <= maxRequests, headers };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ clubId: string }> }
) {
  const { clubId } = await params;
  
  // Rate limiting
  const { allowed, headers } = checkRateLimit(req);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too Many Requests" },
      { status: 429, headers }
    );
  }

  // Auth validation
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers }
    );
  }
  
  // In a real app, we would validate the token here
  
  try {
    const searchParams = req.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);

    const response = await listMembers(clubId, { page, pageSize });

    return NextResponse.json(
      {
        data: response.data,
        meta: response.meta,
      },
      { headers }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500, headers }
    );
  }
}
