import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { createMember, listMembers, MemberServiceError } from "@/features/members/service";
import type { ApiError, ApiResponse, MemberDTO, MemberStatus, PaginatedResponse } from "@/lib/types";
import { memberStatuses } from "@/lib/validations";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string }>;
};

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid member payload", 400, {
      issues: JSON.stringify(error.issues),
    });
  }

  if (error instanceof MemberServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("Member API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

function parsePositiveInteger(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function parseStatus(value: string | null): MemberStatus | undefined {
  if (!value) {
    return undefined;
  }

  return (memberStatuses as readonly string[]).includes(value) ? (value as MemberStatus) : undefined;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { clubId } = await context.params;
    const member = await createMember(clubId, await request.json());

    return NextResponse.json<ApiResponse<MemberDTO>>({ data: member }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { clubId } = await context.params;
    const searchParams = new URL(request.url).searchParams;
    const members = await listMembers(clubId, {
      page: parsePositiveInteger(searchParams.get("page")),
      pageSize: parsePositiveInteger(searchParams.get("pageSize")),
      search: searchParams.get("search") ?? undefined,
      teamId: searchParams.get("teamId") ?? undefined,
      status: parseStatus(searchParams.get("status")),
    });

    return NextResponse.json<PaginatedResponse<MemberDTO>>(members);
  } catch (error) {
    return handleError(error);
  }
}
