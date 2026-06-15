"use server";

import { auth } from "@/lib/auth/config";
import {
  AuthError,
  ClubRole,
  canManageRoles,
  isAboveOrEqual,
  requireClubAccess,
  type RoleGuardUser,
} from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import type { ClubMembershipDTO } from "@/lib/types";

type SessionUser = {
  id?: string | null;
};

type ClubMembershipRow = {
  id: string;
  user_id: string;
  club_id: string;
  role: ClubRole;
  team_id: string | null;
  created_at: string;
};

type ClubUserRow = {
  id: string;
  email: string | null;
  name: string | null;
  avatar_url: string | null;
};

function unauthorized(): never {
  throw new AuthError("Unauthorized", 401);
}

function forbidden(): never {
  throw new AuthError("Forbidden", 403);
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const user = session?.user as SessionUser | undefined;

  if (!user?.id) {
    unauthorized();
  }

  return user.id;
}

async function getClubMembershipContext(clubId: string) {
  const supabase = await createClient();
  const currentUserId = await getCurrentUserId();

  const { data: membership, error } = await supabase
    .from("club_memberships")
    .select("id, user_id, club_id, role, team_id, created_at")
    .eq("club_id", clubId)
    .eq("user_id", currentUserId)
    .maybeSingle<ClubMembershipRow>();

  if (error) {
    throw error;
  }

  if (!membership) {
    forbidden();
  }

  const actor: RoleGuardUser = {
    role: membership.role,
    clubId,
    clubs: [{ clubId, role: membership.role }],
  };

  requireClubAccess(actor, clubId);

  return { supabase, actor, currentUserId, membership };
}

async function getMembershipByUserId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clubId: string,
  userId: string,
) {
  const { data, error } = await supabase
    .from("club_memberships")
    .select("id, user_id, club_id, role, team_id, created_at")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle<ClubMembershipRow>();

  if (error) {
    throw error;
  }

  return data;
}

async function ensureCanManageTargetRole(actor: RoleGuardUser, targetRole: ClubRole) {
  if (!canManageRoles(actor)) {
    forbidden();
  }

  if (!isAboveOrEqual(actor, targetRole)) {
    forbidden();
  }
}

async function ensureNotLastOwner(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clubId: string,
  targetMembership: ClubMembershipRow | null,
  nextRole: ClubRole | null,
) {
  if (!targetMembership || targetMembership.role !== ClubRole.Owner) {
    return;
  }

  if (nextRole === ClubRole.Owner) {
    return;
  }

  const { count, error } = await supabase
    .from("club_memberships")
    .select("id", { count: "exact", head: true })
    .eq("club_id", clubId)
    .eq("role", ClubRole.Owner);

  if (error) {
    throw error;
  }

  if ((count ?? 0) <= 1) {
    forbidden();
  }
}

export async function assignRole(
  clubId: string,
  userId: string,
  role: ClubRole,
): Promise<void> {
  const { supabase, actor } = await getClubMembershipContext(clubId);

  await ensureCanManageTargetRole(actor, role);

  const existingMembership = await getMembershipByUserId(supabase, clubId, userId);

  await ensureNotLastOwner(supabase, clubId, existingMembership, role);

  const { error } = await supabase.from("club_memberships").upsert(
    {
      id: existingMembership?.id,
      club_id: clubId,
      user_id: userId,
      role,
      team_id: existingMembership?.team_id ?? null,
    },
    { onConflict: "user_id,club_id" },
  );

  if (error) {
    throw error;
  }
}

export async function revokeRole(clubId: string, userId: string): Promise<void> {
  const { supabase, actor } = await getClubMembershipContext(clubId);

  if (!canManageRoles(actor)) {
    forbidden();
  }

  const targetMembership = await getMembershipByUserId(supabase, clubId, userId);

  await ensureNotLastOwner(supabase, clubId, targetMembership ?? null, null);

  const { error } = await supabase
    .from("club_memberships")
    .delete()
    .eq("club_id", clubId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}

export async function getClubMemberships(clubId: string): Promise<ClubMembershipDTO[]> {
  const { supabase, actor } = await getClubMembershipContext(clubId);

  requireClubAccess(actor, clubId);

  const { data: memberships, error: membershipsError } = await supabase
    .from("club_memberships")
    .select("id, user_id, club_id, role, team_id, created_at")
    .eq("club_id", clubId)
    .order("created_at", { ascending: true });

  if (membershipsError) {
    throw membershipsError;
  }

  const userIds = Array.from(new Set((memberships ?? []).map((membership) => membership.user_id)));

  if (userIds.length === 0) {
    return [];
  }

  const { data: users, error: usersError } = await supabase
    .from("users")
    .select("id, email, name, avatar_url")
    .in("id", userIds);

  if (usersError) {
    throw usersError;
  }

  const usersById = new Map((users ?? []).map((user) => [user.id, user as ClubUserRow]));

  return (memberships ?? []).map((membership) => {
    const user = usersById.get(membership.user_id);

    return {
      id: membership.id,
      userId: membership.user_id,
      clubId: membership.club_id,
      role: membership.role,
      teamId: membership.team_id,
      createdAt: membership.created_at,
      user,
    } as unknown as ClubMembershipDTO;
  });
}

export async function updateClubMembershipTeam(
  clubId: string,
  userId: string,
  teamId: string | null,
): Promise<void> {
  const { supabase, actor } = await getClubMembershipContext(clubId);

  if (!canManageRoles(actor)) {
    forbidden();
  }

  const { error } = await supabase
    .from("club_memberships")
    .update({ team_id: teamId })
    .eq("club_id", clubId)
    .eq("user_id", userId);

  if (error) {
    throw error;
  }
}
