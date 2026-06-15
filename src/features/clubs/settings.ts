"use server";

import path from "path";

import { auth } from "@/lib/auth/config";
import { ClubRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import type { ClubDTO, JsonObject, UpdateClubInput } from "@/lib/types";
import { clubLanguages } from "@/lib/types";
import { getClub } from "@/features/clubs/service";
import { z } from "zod";
import { ClubServiceError } from "@/features/clubs/service";

const clubSettingsSchema = z.object({
  name: z.string().trim().min(1, "Club name is required").max(200).optional(),
  address: z.string().trim().max(500).nullable().optional(),
  logoUrl: z.string().trim().url().nullable().optional(),
  defaultLanguage: z.enum(clubLanguages).optional(),
  timezone: z.string().trim().min(1, "Timezone is required").max(100).optional(),
});

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new ClubServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function requireClubSettingsManager(clubId: string): Promise<void> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new ClubServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("role")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load club membership");

  if (!data || ![ClubRole.Owner, ClubRole.Admin].includes(data.role as ClubRole)) {
    throw new ClubServiceError("Only club owners and admins can manage club settings", "FORBIDDEN", 403);
  }
}

function toClubDTOSettings(settings: unknown): JsonObject {
  if (settings && typeof settings === "object" && !Array.isArray(settings)) {
    return settings as JsonObject;
  }

  return {};
}

export async function updateClubSettings(clubId: string, input: UpdateClubInput): Promise<ClubDTO> {
  if (Object.prototype.hasOwnProperty.call(input, "subdomain")) {
    throw new ClubServiceError("Subdomain cannot be changed after creation", "SUBDOMAIN_IMMUTABLE", 400);
  }

  await requireClubSettingsManager(clubId);

  const club = await getClub(clubId);
  if (!club) {
    throw new ClubServiceError("Club not found", "NOT_FOUND", 404);
  }

  const parsed = clubSettingsSchema.parse(input);
  const settings = toClubDTOSettings(club.settings);

  if (parsed.logoUrl !== undefined) {
    settings.logoUrl = parsed.logoUrl;
  }

  if (parsed.defaultLanguage !== undefined) {
    settings.defaultLanguage = parsed.defaultLanguage;
  }

  if (parsed.timezone !== undefined) {
    settings.timezone = parsed.timezone;
  }

  const updatePayload: Record<string, unknown> = { settings };

  if (parsed.name !== undefined) {
    updatePayload.name = parsed.name;
  }

  if (parsed.address !== undefined) {
    updatePayload.address = parsed.address;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clubs")
    .update(updatePayload)
    .eq("id", clubId)
    .is("deleted_at", null)
    .select("id,name,subdomain,address,settings,created_at,updated_at")
    .single();

  if (error?.code === "PGRST116") {
    throw new ClubServiceError("Club not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(error, "Unable to update club settings");

  if (!data) {
    throw new ClubServiceError("Club not found", "NOT_FOUND", 404);
  }

  return {
    id: data.id,
    name: data.name,
    subdomain: data.subdomain,
    address: data.address,
    settings: toClubDTOSettings(data.settings),
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function uploadClubLogo(clubId: string, file: File): Promise<{ logoUrl: string }> {
  await requireClubSettingsManager(clubId);

  if (!(file instanceof File)) {
    throw new ClubServiceError("Invalid file", "INVALID_FILE", 400);
  }

  if (!file.type.startsWith("image/")) {
    throw new ClubServiceError("Logo must be an image", "INVALID_FILE", 400);
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new ClubServiceError("Logo must be 5MB or smaller", "INVALID_FILE", 400);
  }

  const safeName = path
    .basename(file.name || "logo")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const objectPath = `${clubId}/${Date.now()}-${safeName || "logo"}`;

  const supabase = await createClient();
  const { error: uploadError } = await supabase.storage.from("club-logos").upload(objectPath, file, {
    upsert: true,
    contentType: file.type || undefined,
  });

  if (uploadError) {
    throw new ClubServiceError(uploadError.message, "UPLOAD_FAILED", 500);
  }

  const { data } = supabase.storage.from("club-logos").getPublicUrl(objectPath);

  return { logoUrl: data.publicUrl };
}

export async function assertUserCanManageClubSettings(clubId: string): Promise<void> {
  await requireClubSettingsManager(clubId);
}
