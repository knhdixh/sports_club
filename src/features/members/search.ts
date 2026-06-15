import { z } from "zod";

import { auth } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";
import { memberStatuses } from "@/lib/validations";
import type { JsonObject, MemberDTO, MemberStatus, PaginatedResponse } from "@/lib/types";

import { MemberServiceError } from "./service";

const MEMBER_SELECT =
  "id,club_id,user_id,first_name,last_name,email,phone,birth_date,status,custom_fields,consent_given,consent_date,notes,created_at,updated_at,deleted_at";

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

type TeamRow = { id: string; name: string };

type MemberFieldRow = { id: string; field_name: string };

export type SearchMembersParams = {
  query?: string;
  teamId?: string;
  status?: MemberStatus;
  ageMin?: number;
  ageMax?: number;
  customFieldFilters?: { fieldId: string; value: string | number | boolean | null }[];
  page?: number;
  pageSize?: number;
};

export type BulkMoveToTeamResult = {
  matchedCount: number;
  updatedCount: number;
};

export type BulkSendReminderResult = {
  queuedCount: number;
};

export type MemberCohortCount = {
  id: string;
  name: string;
  count: number;
};

export type MemberCohorts = {
  byTeam: MemberCohortCount[];
  byStatus: Array<{ status: MemberStatus; count: number }>;
};

const searchMembersSchema = z.object({
  query: z.string().trim().min(1).max(200).optional(),
  teamId: z.string().uuid().optional(),
  status: z.enum(memberStatuses).optional(),
  ageMin: z.number().int().nonnegative().optional(),
  ageMax: z.number().int().nonnegative().optional(),
  customFieldFilters: z
    .array(
      z.object({
        fieldId: z.string().uuid(),
        value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
      }),
    )
    .optional(),
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().max(100).optional(),
});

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

function sanitizeSearchTerm(search: string): string {
  return search.replace(/[,%_]/g, " ").trim();
}

function jsonTextColumn(key: string): string {
  return `custom_fields->>${JSON.stringify(key)}`;
}

function escapeSqlLike(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

function addYearsUtc(date: Date, years: number): Date {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  next.setUTCFullYear(next.getUTCFullYear() + years);
  return next;
}

function addDaysUtc(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function loadMemberFields(clubId: string): Promise<MemberFieldRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_member_fields")
    .select("id,field_name")
    .eq("club_id", clubId);

  assertNoDatabaseError(error, "Unable to load member fields");
  return (data ?? []) as MemberFieldRow[];
}

async function resolveTeamMemberIds(clubId: string, teamId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("user_id")
    .eq("club_id", clubId)
    .eq("team_id", teamId);

  assertNoDatabaseError(error, "Unable to filter members by team");
  return (data ?? []).map((row) => row.user_id).filter((userId): userId is string => Boolean(userId));
}

export async function searchMembers(
  clubId: string,
  params: SearchMembersParams = {},
): Promise<PaginatedResponse<MemberDTO>> {
  await requireClubAccess(clubId);

  const parsed = searchMembersSchema.parse(params);
  const page = parsed.page ?? 1;
  const pageSize = parsed.pageSize ?? 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const supabase = await createClient();

  const fields = await loadMemberFields(clubId);

  let userIdsForTeam: string[] | null = null;
  if (parsed.teamId) {
    userIdsForTeam = await resolveTeamMemberIds(clubId, parsed.teamId);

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

  if (parsed.ageMin !== undefined) {
    query = query.lte("birth_date", toIsoDate(addYearsUtc(new Date(), -parsed.ageMin)));
  }

  if (parsed.ageMax !== undefined) {
    query = query.gte("birth_date", toIsoDate(addDaysUtc(addYearsUtc(new Date(), -(parsed.ageMax + 1)), 1)));
  }

  if (parsed.query) {
    const term = escapeSqlLike(sanitizeSearchTerm(parsed.query));
    if (term) {
      const clauses = [
        `first_name.ilike.%${term}%`,
        `last_name.ilike.%${term}%`,
        `email.ilike.%${term}%`,
        ...fields.flatMap((field) => [
          `${jsonTextColumn(field.id)}.ilike.%${term}%`,
          `${jsonTextColumn(field.field_name)}.ilike.%${term}%`,
        ]),
      ];

      query = query.or(clauses.join(","));
    }
  }

  if (userIdsForTeam) {
    query = query.in("user_id", userIdsForTeam);
  }

  for (const filter of parsed.customFieldFilters ?? []) {
    const field = fields.find((candidate) => candidate.id === filter.fieldId);
    if (field) {
      query = query.or(
        `${jsonTextColumn(field.id)}.eq.${String(filter.value)},${jsonTextColumn(field.field_name)}.eq.${String(filter.value)}`,
      );
    } else {
      query = query.eq(jsonTextColumn(filter.fieldId), String(filter.value));
    }
  }

  const { data, error } = await query.order("created_at", { ascending: false }).range(from, to);

  assertNoDatabaseError(error, "Unable to search members");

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

export async function bulkMoveToTeam(
  clubId: string,
  memberIds: string[],
  teamId: string,
): Promise<BulkMoveToTeamResult> {
  await requireClubAccess(clubId);

  const supabase = await createClient();
  const { data: team, error: teamError } = await supabase
    .from("teams_groups")
    .select("id")
    .eq("club_id", clubId)
    .eq("id", teamId)
    .maybeSingle();

  assertNoDatabaseError(teamError, "Unable to validate team");

  if (!team) {
    throw new MemberServiceError("Team not found", "NOT_FOUND", 404);
  }

  const { data: members, error: memberError } = await supabase
    .from("members")
    .select("user_id")
    .eq("club_id", clubId)
    .in("id", memberIds)
    .is("deleted_at", null);

  assertNoDatabaseError(memberError, "Unable to load members");

  const userIds = (members ?? []).map((member) => member.user_id).filter((userId): userId is string => Boolean(userId));
  if (userIds.length === 0) {
    return { matchedCount: 0, updatedCount: 0 };
  }

  const { error: updateError, data: updatedRows } = await supabase
    .from("club_memberships")
    .update({ team_id: teamId })
    .eq("club_id", clubId)
    .in("user_id", userIds)
    .select("id");

  assertNoDatabaseError(updateError, "Unable to move members to team");

  return {
    matchedCount: userIds.length,
    updatedCount: updatedRows?.length ?? userIds.length,
  };
}

export async function bulkSendReminder(clubId: string, memberIds: string[]): Promise<BulkSendReminderResult> {
  await requireClubAccess(clubId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .select("id")
    .eq("club_id", clubId)
    .in("id", memberIds)
    .is("deleted_at", null);

  assertNoDatabaseError(error, "Unable to load members for reminder");

  return {
    queuedCount: (data ?? []).length,
  };
}

export async function getMemberCohorts(clubId: string): Promise<MemberCohorts> {
  await requireClubAccess(clubId);

  const supabase = await createClient();

  const { data: memberships, error: membershipsError } = await supabase
    .from("club_memberships")
    .select("team_id")
    .eq("club_id", clubId);

  assertNoDatabaseError(membershipsError, "Unable to load team cohorts");

  const teamCounts = new Map<string, number>();
  for (const membership of memberships ?? []) {
    if (!membership.team_id) continue;
    teamCounts.set(membership.team_id, (teamCounts.get(membership.team_id) ?? 0) + 1);
  }

  const teamIds = [...teamCounts.keys()];
  const teamsById = new Map<string, TeamRow>();
  if (teamIds.length > 0) {
    const { data: teams, error: teamsError } = await supabase
      .from("teams_groups")
      .select("id,name")
      .eq("club_id", clubId)
      .in("id", teamIds);

    assertNoDatabaseError(teamsError, "Unable to load team names");
    for (const team of (teams ?? []) as TeamRow[]) {
      teamsById.set(team.id, team);
    }
  }

  const { data: members, error: membersError } = await supabase
    .from("members")
    .select("status")
    .eq("club_id", clubId)
    .is("deleted_at", null);

  assertNoDatabaseError(membersError, "Unable to load status cohorts");

  const statusCounts = new Map<MemberStatus, number>();
  for (const status of memberStatuses) {
    statusCounts.set(status, 0);
  }

  for (const member of members ?? []) {
    const status = (member as { status: MemberStatus }).status;
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
  }

  return {
    byTeam: [...teamCounts.entries()].map(([teamId, count]) => ({
      id: teamId,
      name: teamsById.get(teamId)?.name ?? teamId,
      count,
    })),
    byStatus: memberStatuses.map((status) => ({
      status,
      count: statusCounts.get(status) ?? 0,
    })),
  };
}
