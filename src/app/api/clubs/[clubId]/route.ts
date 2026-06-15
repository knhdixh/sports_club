import { NextResponse } from "next/server";
import { ZodError } from "zod";

import {
  assertUserCanAccessClub,
  ClubServiceError,
  deleteClub,
  getClub,
  updateClub,
} from "@/features/clubs/service";
import { auth } from "@/lib/auth/config";
import type { ApiError, ApiResponse, ClubDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string }>;
};

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid club payload", 400, {
      issues: JSON.stringify(error.issues),
    });
  }

  if (error instanceof ClubServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("Club API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new ClubServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const userId = await requireUserId();
    const { clubId } = await context.params;

    await assertUserCanAccessClub(clubId, userId);

    const club = await getClub(clubId);
    if (!club) {
      return jsonError("NOT_FOUND", "Club not found", 404);
    }

    return NextResponse.json<ApiResponse<ClubDTO>>({ data: club });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    await requireUserId();
    const { clubId } = await context.params;
    const club = await updateClub(clubId, await request.json());

    return NextResponse.json<ApiResponse<ClubDTO>>({ data: club });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    await requireUserId();
    const { clubId } = await context.params;

    await deleteClub(clubId);

    return new Response(null, { status: 204 });
  } catch (error) {
    return handleError(error);
  }
}
