import { auth } from "@/lib/auth/config";
import { type ApiResponse, type UserDTO } from "@/lib/types";
import { HttpError, getUserProfile, updateProfile, type UserProfileDTO } from "@/features/users/actions";
import { z } from "zod";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

async function assertUserAccess(userId: string) {
  const session = await auth();
  const currentUserId = session?.user?.id;
  const role = session?.user?.role;

  if (!currentUserId) {
    throw new HttpError(401, "Unauthorized");
  }

  if (currentUserId !== userId && role !== "admin" && role !== "owner") {
    throw new HttpError(403, "Forbidden");
  }
}

function errorResponse(error: unknown) {
  if (error instanceof z.ZodError) {
    return Response.json(
      {
        error: {
          code: "ValidationError",
          message: "Invalid request payload",
          details: error.flatten(),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof HttpError) {
    return Response.json(
      { error: { code: error.name, message: error.message } },
      { status: error.status },
    );
  }

  const message = error instanceof Error ? error.message : "Unexpected error";
  return Response.json({ error: { code: "InternalServerError", message } }, { status: 500 });
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { userId } = await params;
    await assertUserAccess(userId);

    const profile = await getUserProfile(userId);
    const response: ApiResponse<UserProfileDTO> = { data: profile };

    return Response.json(response);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  try {
    const { userId } = await params;
    await assertUserAccess(userId);

    const body = (await request.json()) as {
      name?: string;
      email?: string;
      avatarUrl?: string;
    };

    const user = await updateProfile(userId, body);
    const response: ApiResponse<UserDTO> = { data: user };

    return Response.json(response);
  } catch (error) {
    return errorResponse(error);
  }
}
