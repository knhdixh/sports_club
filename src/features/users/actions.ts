"use server";

import path from "node:path";

import { z } from "zod";

import { auth } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";
import { type ApiResponse, type ClubMembershipDTO, type JsonObject, type UserDTO } from "@/lib/types";

export type UserProfileDTO = UserDTO & {
  memberships: ClubMembershipDTO[];
};

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    email: z.string().trim().email().optional(),
    avatarUrl: z.string().trim().url().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one profile field is required",
  });

const userIdSchema = z.string().uuid();

function toUserDTO(row: {
  id: string;
  email: string | null;
  name: string | null;
  avatar_url: string | null;
  metadata: JsonObject;
  created_at: string;
  updated_at: string;
}): UserDTO {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
    metadata: row.metadata,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toUserProfileDTO(
  row: {
    id: string;
    email: string | null;
    name: string | null;
    avatar_url: string | null;
    metadata: JsonObject;
    created_at: string;
    updated_at: string;
  },
  memberships: ClubMembershipDTO[],
): UserProfileDTO {
  return {
    ...toUserDTO(row),
    memberships,
  };
}

function mapMembership(row: {
  id: string;
  user_id: string;
  club_id: string;
  role: ClubMembershipDTO["role"];
  team_id: string | null;
  created_at: string;
}): ClubMembershipDTO {
  return {
    id: row.id,
    userId: row.user_id,
    clubId: row.club_id,
    role: row.role,
    teamId: row.team_id,
    createdAt: row.created_at,
  };
}

async function ensureProfileAccess(targetUserId: string) {
  userIdSchema.parse(targetUserId);

  const session = await auth();
  const currentUserId = session?.user?.id;
  const role = session?.user?.role;

  if (!currentUserId) {
    throw new HttpError(401, "Unauthorized");
  }

  if (currentUserId !== targetUserId && role !== "admin" && role !== "owner") {
    throw new HttpError(403, "Forbidden");
  }
}

async function fetchUserProfile(userId: string): Promise<UserProfileDTO> {
  const supabase = await createClient();

  const { data: user, error: userError } = await supabase
    .from("users")
    .select("id, email, name, avatar_url, metadata, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();

  if (userError) {
    throw new HttpError(500, userError.message);
  }

  if (!user) {
    throw new HttpError(404, "User not found");
  }

  const { data: memberships, error: membershipError } = await supabase
    .from("club_memberships")
    .select("id, user_id, club_id, role, team_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (membershipError) {
    throw new HttpError(500, membershipError.message);
  }

  return toUserProfileDTO(
    user as {
      id: string;
      email: string | null;
      name: string | null;
      avatar_url: string | null;
      metadata: JsonObject;
      created_at: string;
      updated_at: string;
    },
    (memberships ?? []).map((membership) =>
      mapMembership(
        membership as {
          id: string;
          user_id: string;
          club_id: string;
          role: ClubMembershipDTO["role"];
          team_id: string | null;
          created_at: string;
        },
      ),
    ),
  );
}

export async function getUserProfile(userId: string): Promise<UserProfileDTO> {
  userIdSchema.parse(userId);
  await ensureProfileAccess(userId);
  return fetchUserProfile(userId);
}

export async function updateProfile(
  userId: string,
  data: { name?: string; email?: string; avatarUrl?: string },
): Promise<UserDTO> {
  userIdSchema.parse(userId);
  await ensureProfileAccess(userId);

  const parsed = profileUpdateSchema.parse(data);
  const supabase = await createClient();

  const updatePayload: {
    name?: string;
    email?: string;
    avatar_url?: string;
    updated_at: string;
  } = {
    updated_at: new Date().toISOString(),
  };

  if (parsed.name !== undefined) {
    updatePayload.name = parsed.name;
  }

  if (parsed.email !== undefined) {
    updatePayload.email = parsed.email;
  }

  if (parsed.avatarUrl !== undefined) {
    updatePayload.avatar_url = parsed.avatarUrl;
  }

  const { data: user, error } = await supabase
    .from("users")
    .update(updatePayload)
    .eq("id", userId)
    .select("id, email, name, avatar_url, metadata, created_at, updated_at")
    .single();

  if (error) {
    throw new HttpError(500, error.message);
  }

  return toUserDTO(
    user as {
      id: string;
      email: string | null;
      name: string | null;
      avatar_url: string | null;
      metadata: JsonObject;
      created_at: string;
      updated_at: string;
    },
  );
}

export async function uploadAvatar(userId: string, file: File): Promise<{ avatarUrl: string }> {
  userIdSchema.parse(userId);
  await ensureProfileAccess(userId);

  if (!(file instanceof File)) {
    throw new HttpError(400, "Invalid file");
  }

  const supabase = await createClient();
  const safeName = path
    .basename(file.name || "avatar")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const objectPath = `${userId}/${Date.now()}-${safeName || "avatar"}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(objectPath, file, {
      upsert: true,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    throw new HttpError(500, uploadError.message);
  }

  const { data } = supabase.storage.from("avatars").getPublicUrl(objectPath);

  return { avatarUrl: data.publicUrl };
}

export async function getUserProfileResponse(userId: string): Promise<ApiResponse<UserProfileDTO>> {
  return { data: await getUserProfile(userId) };
}

export { HttpError };
