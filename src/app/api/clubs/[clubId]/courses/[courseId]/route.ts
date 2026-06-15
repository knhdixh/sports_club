import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { assertUserCanAccessClub, ClubServiceError } from "@/features/clubs/service";
import { CourseServiceError, deleteCourse, getCourse, updateCourse } from "@/features/events/courses";
import { auth } from "@/lib/auth/config";
import type { ApiError, ApiResponse, CourseDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ clubId: string; courseId: string }>;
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

async function requireScopedParams(context: RouteContext) {
  const userId = await requireUserId();
  const params = await context.params;
  await assertUserCanAccessClub(params.clubId, userId);
  return params;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { clubId, courseId } = await requireScopedParams(context);
    const course = await getCourse(clubId, courseId);

    if (!course) {
      return jsonError("NOT_FOUND", "Course not found", 404);
    }

    return NextResponse.json<ApiResponse<CourseDTO>>({ data: course });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { clubId, courseId } = await requireScopedParams(context);
    const result = await updateCourse(clubId, courseId, await request.json());

    return NextResponse.json<ApiResponse<CourseDTO>>({
      data: result.course,
      meta: result.warnings.length > 0 ? { warning: result.warnings.join(" ") } : undefined,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { clubId, courseId } = await requireScopedParams(context);
    const existing = await getCourse(clubId, courseId);
    if (!existing) {
      return jsonError("NOT_FOUND", "Course not found", 404);
    }

    const result = await deleteCourse(clubId, courseId);
    if (result.warnings.length > 0) {
      return NextResponse.json<ApiResponse<CourseDTO>>({
        data: existing,
        meta: { warning: result.warnings.join(" ") },
      });
    }

    return new Response(null, { status: 204 });
  } catch (error) {
    return handleError(error);
  }
}
