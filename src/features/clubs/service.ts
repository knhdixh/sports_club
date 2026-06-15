import { auth } from "@/lib/auth/config";
import { canManageClub, ClubRole, type RoleGuardUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import type { ClubDTO, CreateClubInput, JsonObject, UpdateClubInput } from "@/lib/types";
import { createClubSchema, updateClubSchema } from "@/lib/validations";

type ClubRow = {
  id: string;
  name: string;
  subdomain: string;
  address: string | null;
  settings: unknown;
  created_at: string;
  updated_at: string;
};

type MembershipRow = {
  role: ClubRole;
};

export class ClubServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "ClubServiceError";
  }
}

function toJsonObject(value: unknown): JsonObject {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as JsonObject;
  }

  return {};
}

function toClubDTO(row: ClubRow): ClubDTO {
  return {
    id: row.id,
    name: row.name,
    subdomain: row.subdomain,
    address: row.address,
    settings: toJsonObject(row.settings),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingRowError(error: { code?: string } | null): boolean {
  return error?.code === "PGRST116";
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new ClubServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new ClubServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

async function getMembership(clubId: string, userId: string): Promise<MembershipRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("role")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load club membership");
  return data as MembershipRow | null;
}

async function requireClubManager(clubId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const membership = await getMembership(clubId, userId);
  const guardUser: RoleGuardUser | null = membership
    ? { clubId, role: membership.role, clubs: [{ clubId, role: membership.role }] }
    : null;

  if (!canManageClub(guardUser)) {
    throw new ClubServiceError("Only club owners can manage this club", "FORBIDDEN", 403);
  }
}

async function requireClubOwner(clubId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const membership = await getMembership(clubId, userId);

  if (membership?.role !== ClubRole.Owner) {
    throw new ClubServiceError("Only the club owner can delete this club", "FORBIDDEN", 403);
  }
}

export async function assertUserCanAccessClub(clubId: string, userId: string): Promise<void> {
  const membership = await getMembership(clubId, userId);

  if (!membership) {
    throw new ClubServiceError("Club not found", "NOT_FOUND", 404);
  }
}

export async function createClub(input: CreateClubInput, ownerId: string): Promise<ClubDTO> {
  const parsed = createClubSchema.parse(input);
  const supabase = await createClient();

  const { data: existingClub, error: existingError } = await supabase
    .from("clubs")
    .select("id")
    .eq("subdomain", parsed.subdomain)
    .is("deleted_at", null)
    .maybeSingle();

  assertNoDatabaseError(existingError, "Unable to check subdomain uniqueness");

  if (existingClub) {
    throw new ClubServiceError("Subdomain is already in use", "SUBDOMAIN_CONFLICT", 409);
  }

  const { data: club, error: insertClubError } = await supabase
    .from("clubs")
    .insert({
      name: parsed.name,
      subdomain: parsed.subdomain,
      address: parsed.address ?? null,
      settings: {},
    })
    .select("id,name,subdomain,address,settings,created_at,updated_at")
    .single();

  if (insertClubError?.code === "23505") {
    throw new ClubServiceError("Subdomain is already in use", "SUBDOMAIN_CONFLICT", 409);
  }

  assertNoDatabaseError(insertClubError, "Unable to create club");

  const { error: membershipError } = await supabase.from("club_memberships").insert({
    club_id: (club as ClubRow).id,
    user_id: ownerId,
    role: ClubRole.Owner,
  });

  assertNoDatabaseError(membershipError, "Unable to create club owner membership");

  return toClubDTO(club as ClubRow);
}

export async function getClub(clubId: string): Promise<ClubDTO | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clubs")
    .select("id,name,subdomain,address,settings,created_at,updated_at")
    .eq("id", clubId)
    .is("deleted_at", null)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load club");
  return data ? toClubDTO(data as ClubRow) : null;
}

export async function updateClub(clubId: string, input: Partial<UpdateClubInput>): Promise<ClubDTO> {
  await requireClubManager(clubId);

  if (Object.prototype.hasOwnProperty.call(input, "subdomain")) {
    throw new ClubServiceError("Subdomain cannot be changed after creation", "SUBDOMAIN_IMMUTABLE", 400);
  }

  const parsed = updateClubSchema.parse(input);
  const updatePayload: Record<string, unknown> = {};

  if (parsed.name !== undefined) updatePayload.name = parsed.name;
  if (parsed.address !== undefined) updatePayload.address = parsed.address;
  if (parsed.settings !== undefined) updatePayload.settings = parsed.settings;

  if (Object.keys(updatePayload).length === 0) {
    const club = await getClub(clubId);
    if (!club) {
      throw new ClubServiceError("Club not found", "NOT_FOUND", 404);
    }
    return club;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clubs")
    .update(updatePayload)
    .eq("id", clubId)
    .is("deleted_at", null)
    .select("id,name,subdomain,address,settings,created_at,updated_at")
    .single();

  if (isMissingRowError(error)) {
    throw new ClubServiceError("Club not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(error, "Unable to update club");
  return toClubDTO(data as ClubRow);
}

export async function deleteClub(clubId: string): Promise<void> {
  await requireClubOwner(clubId);

  const supabase = await createClient();
  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .select("id")
    .eq("club_id", clubId)
    .not("status", "in", "(paid,cancelled)")
    .limit(1)
    .maybeSingle();

  assertNoDatabaseError(invoiceError, "Unable to check outstanding invoices");

  if (invoice) {
    throw new ClubServiceError("Cannot delete a club with outstanding invoices", "OUTSTANDING_INVOICES", 409);
  }

  const { error } = await supabase
    .from("clubs")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", clubId)
    .is("deleted_at", null);

  assertNoDatabaseError(error, "Unable to delete club");
}

export async function listUserClubs(userId: string): Promise<ClubDTO[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("clubs!inner(id,name,subdomain,address,settings,created_at,updated_at)")
    .eq("user_id", userId)
    .is("clubs.deleted_at", null);

  assertNoDatabaseError(error, "Unable to list clubs");

  return ((data ?? []) as Array<{ clubs: ClubRow | ClubRow[] | null }>)
    .flatMap((row) => (Array.isArray(row.clubs) ? row.clubs : row.clubs ? [row.clubs] : []))
    .map(toClubDTO);
}
