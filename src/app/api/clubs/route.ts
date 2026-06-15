import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { auth } from "@/lib/auth/config";
import { ClubServiceError, createClub, listUserClubs } from "@/features/clubs/service";
import type { ApiError, ApiResponse, ClubDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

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

export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const club = await createClub(await request.json(), userId);

    return NextResponse.json<ApiResponse<ClubDTO>>({ data: club }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function GET() {
  try {
    const userId = await requireUserId();
    const clubs = await listUserClubs(userId);

    return NextResponse.json<ApiResponse<ClubDTO[]>>({ data: clubs });
  } catch (error) {
    return handleError(error);
  }
}
