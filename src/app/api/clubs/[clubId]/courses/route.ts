import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { assertUserCanAccessClub, ClubServiceError } from "@/features/clubs/service";
import { CourseServiceError, createCourse, listCourses } from "@/features/events/courses";
import { auth } from "@/lib/auth/config";
import type { ApiError, ApiResponse, CourseDTO, PaginatedResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string }>;
};

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid course payload", 400, {
      issues: JSON.stringify(error.issues),
    });
  }

  if (error instanceof CourseServiceError || error instanceof ClubServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }

  console.error("Course API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new CourseServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

function parseBoolean(value: string | null): boolean | undefined {
  if (value === null) return undefined;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new CourseServiceError("isActive must be true or false", "VALIDATION_ERROR", 400);
}

function parsePositiveInteger(value: string | null, fallback: number): number {
  if (value === null) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new CourseServiceError("Pagination values must be positive integers", "VALIDATION_ERROR", 400);
  }
  return parsed;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const userId = await requireUserId();
    const { clubId } = await context.params;
    await assertUserCanAccessClub(clubId, userId);

    const url = new URL(request.url);
    const result = await listCourses(clubId, {
      page: parsePositiveInteger(url.searchParams.get("page"), 1),
      pageSize: parsePositiveInteger(url.searchParams.get("pageSize"), 20),
      isActive: parseBoolean(url.searchParams.get("isActive")),
    });

    return NextResponse.json<PaginatedResponse<CourseDTO>>({ data: result.data, meta: result.meta });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const userId = await requireUserId();
    const { clubId } = await context.params;
    await assertUserCanAccessClub(clubId, userId);

    const course = await createCourse(clubId, await request.json());
    return NextResponse.json<ApiResponse<CourseDTO>>({ data: course }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
