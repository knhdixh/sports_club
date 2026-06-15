import { z } from "zod";

import { auth } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";
import type {
  CreateMemberInput,
  JsonObject,
  MemberDTO,
  MemberStatus,
  PaginatedResponse,
  UpdateMemberInput,
} from "@/lib/types";
import { createMemberSchema, memberStatuses, updateMemberSchema } from "@/lib/validations";
import { validateCustomFieldValues } from "./custom-fields";

const MEMBER_SELECT =
  "id,club_id,user_id,first_name,last_name,email,phone,birth_date,status,custom_fields,consent_given,consent_date,notes,created_at,updated_at,deleted_at";

const listMembersSchema = z.object({
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().max(100).optional(),
  search: z.string().trim().min(1).max(200).optional(),
  teamId: z.string().uuid().optional(),
  status: z.enum(memberStatuses).optional(),
});

type MemberRow = {
  id: string;
  club_id: string;
  user_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  status: MemberStatus;
  custom_fields: unknown;
  consent_given: boolean;
  consent_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ListMembersParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  teamId?: string;
  status?: MemberStatus;
};

export class MemberServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "MemberServiceError";
  }
}

function toJsonObject(value: unknown): JsonObject {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as JsonObject;
  }

  return {};
}

function toMemberDTO(row: MemberRow): MemberDTO {
  return {
    id: row.id,
    clubId: row.club_id,
    userId: row.user_id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    birthDate: row.birth_date,
    status: row.status,
    customFields: toJsonObject(row.custom_fields),
    consentGiven: row.consent_given,
    consentDate: row.consent_date,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function isMissingRowError(error: { code?: string } | null): boolean {
  return error?.code === "PGRST116";
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new MemberServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new MemberServiceError("Authentication required", "UNAUTHORIZED", 401);
  }

  return userId;
}

async function requireClubAccess(clubId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to validate club access");

  if (!data) {
    throw new MemberServiceError("Club not found", "NOT_FOUND", 404);
  }
}

async function assertEmailAvailable(clubId: string, email: string, memberId?: string): Promise<void> {
  const supabase = await createClient();
  let query = supabase
    .from("members")
    .select("id")
    .eq("club_id", clubId)
    .ilike("email", email)
    .is("deleted_at", null)
    .limit(1);

  if (memberId) {
    query = query.neq("id", memberId);
  }

  const { data, error } = await query.maybeSingle();
  assertNoDatabaseError(error, "Unable to check member email uniqueness");

  if (data) {
    throw new MemberServiceError("A member with this email already exists in this club", "EMAIL_CONFLICT", 409);
  }
}

async function assertValidCustomFieldValues(clubId: string, customFields: JsonObject): Promise<void> {
  const result = await validateCustomFieldValues(clubId, customFields as Record<string, unknown>);

  if (!result.valid) {
    throw new MemberServiceError(result.errors?.join("; ") ?? "Invalid custom field values", "INVALID_CUSTOM_FIELDS", 400);
  }
}

function sanitizeSearchTerm(search: string): string {
  return search.replace(/[,%]/g, " ").trim();
}

export async function createMember(clubId: string, input: CreateMemberInput): Promise<MemberDTO> {
  await requireClubAccess(clubId);

  if (input.clubId && input.clubId !== clubId) {
    throw new MemberServiceError("Member club scope does not match route club", "CLUB_SCOPE_MISMATCH", 400);
  }

  const parsed = createMemberSchema.parse({ ...input, clubId });
  const supabase = await createClient();
  const customFields = parsed.customFields ?? {};

  await assertValidCustomFieldValues(clubId, customFields);

  if (parsed.email) {
    await assertEmailAvailable(clubId, parsed.email);
  }

  const { data, error } = await supabase
    .from("members")
    .insert({
      club_id: clubId,
      user_id: parsed.userId ?? null,
      first_name: parsed.firstName ?? null,
      last_name: parsed.lastName ?? null,
      email: parsed.email ?? null,
      phone: parsed.phone ?? null,
      birth_date: parsed.birthDate ?? null,
      status: parsed.status ?? "pending",
      custom_fields: customFields,
      consent_given: parsed.consentGiven ?? false,
      consent_date: parsed.consentDate ?? null,
      notes: parsed.notes ?? null,
    })
    .select(MEMBER_SELECT)
    .single();

  assertNoDatabaseError(error, "Unable to create member");
  return toMemberDTO(data as MemberRow);
}

export async function getMember(memberId: string, clubId: string): Promise<MemberDTO | null> {
  await requireClubAccess(clubId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .select(MEMBER_SELECT)
    .eq("id", memberId)
    .eq("club_id", clubId)
    .is("deleted_at", null)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load member");
  return data ? toMemberDTO(data as MemberRow) : null;
}

export async function updateMember(memberId: string, clubId: string, input: UpdateMemberInput): Promise<MemberDTO> {
  await requireClubAccess(clubId);

  const parsed = updateMemberSchema.parse(input);
  const existing = await getMember(memberId, clubId);

  if (!existing) {
    throw new MemberServiceError("Member not found", "NOT_FOUND", 404);
  }

  if (parsed.email) {
    await assertEmailAvailable(clubId, parsed.email, memberId);
  }

  const updatePayload: Record<string, unknown> = {};
  if (parsed.firstName !== undefined) updatePayload.first_name = parsed.firstName;
  if (parsed.lastName !== undefined) updatePayload.last_name = parsed.lastName;
  if (parsed.email !== undefined) updatePayload.email = parsed.email;
  if (parsed.phone !== undefined) updatePayload.phone = parsed.phone;
  if (parsed.birthDate !== undefined) updatePayload.birth_date = parsed.birthDate;
  if (parsed.status !== undefined) updatePayload.status = parsed.status;
  if (parsed.notes !== undefined) updatePayload.notes = parsed.notes;
  if (parsed.customFields !== undefined) {
    const customFields = { ...existing.customFields, ...parsed.customFields };
    await assertValidCustomFieldValues(clubId, customFields);
    updatePayload.custom_fields = customFields;
  }

  if (Object.keys(updatePayload).length === 0) {
    return existing;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .update(updatePayload)
    .eq("id", memberId)
    .eq("club_id", clubId)
    .is("deleted_at", null)
    .select(MEMBER_SELECT)
    .single();

  if (isMissingRowError(error)) {
    throw new MemberServiceError("Member not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(error, "Unable to update member");
  return toMemberDTO(data as MemberRow);
}

export async function deleteMember(memberId: string, clubId: string): Promise<void> {
  await requireClubAccess(clubId);

  const supabase = await createClient();
  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .select("id")
    .eq("club_id", clubId)
    .eq("member_id", memberId)
    .not("status", "in", "(paid,cancelled)")
    .limit(1)
    .maybeSingle();

  assertNoDatabaseError(invoiceError, "Unable to check outstanding invoices");

  if (invoice) {
    throw new MemberServiceError("Cannot delete a member with outstanding invoices", "OUTSTANDING_INVOICES", 409);
  }

  const { data, error } = await supabase
    .from("members")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", memberId)
    .eq("club_id", clubId)
    .is("deleted_at", null)
    .select("id")
    .single();

  if (isMissingRowError(error)) {
    throw new MemberServiceError("Member not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(error, "Unable to delete member");

  if (!data) {
    throw new MemberServiceError("Member not found", "NOT_FOUND", 404);
  }
}

export async function listMembers(
  clubId: string,
  params: ListMembersParams = {},
): Promise<PaginatedResponse<MemberDTO>> {
  await requireClubAccess(clubId);

  const parsed = listMembersSchema.parse(params);
  const page = parsed.page ?? 1;
  const pageSize = parsed.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const supabase = await createClient();

  let userIdsForTeam: string[] | null = null;
  if (parsed.teamId) {
    const { data, error } = await supabase
      .from("club_memberships")
      .select("user_id")
      .eq("club_id", clubId)
      .eq("team_id", parsed.teamId);

    assertNoDatabaseError(error, "Unable to filter members by team");
    userIdsForTeam = (data ?? []).map((row) => row.user_id).filter(Boolean);

    if (userIdsForTeam.length === 0) {
      return {
        data: [],
        meta: { page, pageSize, total: 0, totalPages: 0 },
      };
    }
  }

  let query = supabase
    .from("members")
    .select(MEMBER_SELECT)
    .eq("club_id", clubId)
    .is("deleted_at", null);

  if (parsed.status) {
    query = query.eq("status", parsed.status);
  }

  if (parsed.search) {
    const term = sanitizeSearchTerm(parsed.search);
    if (term) {
      query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,email.ilike.%${term}%`);
    }
  }

  if (userIdsForTeam) {
    query = query.in("user_id", userIdsForTeam);
  }

  const { data, error } = await query.order("created_at", { ascending: false }).range(from, to);

  assertNoDatabaseError(error, "Unable to list members");

  const total = (data ?? []).length;
  return {
    data: ((data ?? []) as MemberRow[]).map(toMemberDTO),
    meta: {
      page,
      pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
    },
  };
}
