import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { deleteMember, getMember, MemberServiceError, updateMember } from "@/features/members/service";
import type { ApiError, ApiResponse, MemberDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string; memberId: string }>;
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

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { clubId, memberId } = await context.params;
    const member = await getMember(memberId, clubId);

    if (!member) {
      return jsonError("NOT_FOUND", "Member not found", 404);
    }

    return NextResponse.json<ApiResponse<MemberDTO>>({ data: member });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { clubId, memberId } = await context.params;
    const member = await updateMember(memberId, clubId, await request.json());

    return NextResponse.json<ApiResponse<MemberDTO>>({ data: member });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { clubId, memberId } = await context.params;

    await deleteMember(memberId, clubId);

    return new Response(null, { status: 204 });
  } catch (error) {
    return handleError(error);
  }
}
