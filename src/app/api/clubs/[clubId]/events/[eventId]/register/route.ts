import { NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { assertUserCanAccessClub, ClubServiceError } from "@/features/clubs/service";
import { EventServiceError } from "@/features/events/events";
import { registerForEvent } from "@/features/events/registration";
import { auth } from "@/lib/auth/config";
import type { ApiError, ApiResponse, JsonValue } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ clubId: string; eventId: string }> };

const registerSchema = z.object({
  memberId: z.string().min(1),
  customAnswers: z.unknown().optional(),
});

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid registration payload", 400, { issues: JSON.stringify(error.issues) });
  }

  if (error instanceof EventServiceError || error instanceof ClubServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("Event registration API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

async function requireClubAccess(context: RouteContext) {
  const userId = (await auth())?.user?.id;
  if (!userId) throw new EventServiceError("Authentication required", "UNAUTHORIZED", 401);

  const params = await context.params;
  await assertUserCanAccessClub(params.clubId, userId);
  return params;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { eventId } = await requireClubAccess(context);
    const body = registerSchema.parse(await request.json());
    const result = await registerForEvent(eventId, body.memberId, body.customAnswers as JsonValue | undefined);

    return NextResponse.json<ApiResponse<typeof result>>({ data: result }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
