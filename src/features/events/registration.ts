import { createClient } from "@/lib/supabase/server";
import type { JsonValue, MemberDTO, MemberStatus, RegistrationStatus } from "@/lib/types";
import { EventServiceError } from "./events";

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
  custom_fields: JsonValue;
  consent_given: boolean;
  consent_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type RegistrationRow = {
  id: string;
  event_id: string;
  member_id: string;
  status: RegistrationStatus;
  registered_at: string;
};

type WaitlistRow = {
  id: string;
  event_id: string;
  member_id: string;
  position: number;
  joined_at: string;
};

export type RegistrationResult = {
  status: "registered" | "waitlisted";
  waitlistPosition: number | null;
};

export type CancelRegistrationResult = {
  status: "cancelled";
  promotedMemberId: string | null;
  promotedMemberEmail: string | null;
  promotedWaitlistPosition: number | null;
};

export type RegistrationWithMember = {
  id: string;
  eventId: string;
  memberId: string;
  status: RegistrationStatus;
  registeredAt: string;
  member: MemberDTO;
};

export type WaitlistWithMember = {
  id: string;
  eventId: string;
  memberId: string;
  position: number;
  joinedAt: string;
  member: MemberDTO;
};

export type RegistrationListParams = {
  status?: RegistrationStatus | RegistrationStatus[];
  limit?: number;
};

function toMemberDTO(member: MemberRow): MemberDTO {
  return {
    id: member.id,
    clubId: member.club_id,
    userId: member.user_id,
    firstName: member.first_name,
    lastName: member.last_name,
    email: member.email,
    phone: member.phone,
    birthDate: member.birth_date,
    status: member.status,
    customFields: member.custom_fields as MemberDTO["customFields"],
    consentGiven: member.consent_given,
    consentDate: member.consent_date,
    notes: member.notes,
    createdAt: member.created_at,
    updatedAt: member.updated_at,
    deletedAt: member.deleted_at,
  };
}

function toRegistrationWithMember(row: RegistrationRow, member: MemberRow): RegistrationWithMember {
  return {
    id: row.id,
    eventId: row.event_id,
    memberId: row.member_id,
    status: row.status,
    registeredAt: row.registered_at,
    member: toMemberDTO(member),
  };
}

function toWaitlistWithMember(row: WaitlistRow, member: MemberRow): WaitlistWithMember {
  return {
    id: row.id,
    eventId: row.event_id,
    memberId: row.member_id,
    position: row.position,
    joinedAt: row.joined_at,
    member: toMemberDTO(member),
  };
}

async function maybeSendRegistrationEmail(to: string | null | undefined, subject: string, body: string): Promise<void> {
  if (!to || !process.env.RESEND_API_KEY) return;

  try {
    const { sendEmail } = await import("@/lib/email/index");
    await sendEmail({
      to,
      subject,
      template: "announcement",
      data: { title: subject, body, clubName: "Sports Club" },
    });
  } catch (error) {
    console.error("Failed to send registration email:", error);
  }
}

function mapRegistrationError(error: { message?: string }): EventServiceError {
  const message = error.message ?? "Unable to complete registration";
  const code = /not found/i.test(message) ? "NOT_FOUND" : "REGISTRATION_ERROR";
  const statusCode = code === "NOT_FOUND" ? 404 : 400;
  return new EventServiceError(message, code, statusCode);
}

function normalizeRpcResult(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) return (value[0] as Record<string, unknown>) ?? {};
  if (value && typeof value === "object") return value as Record<string, unknown>;
  return {};
}

async function loadMembersByIds(memberIds: string[]): Promise<Map<string, MemberRow>> {
  const uniqueIds = [...new Set(memberIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .select("id,club_id,user_id,first_name,last_name,email,phone,birth_date,status,custom_fields,consent_given,consent_date,notes,created_at,updated_at,deleted_at")
    .in("id", uniqueIds);

  if (error) {
    throw new EventServiceError(error.message ?? "Unable to load members", "DATABASE_ERROR", 500);
  }

  const rows = (data ?? []) as MemberRow[];
  return new Map(rows.map((row) => [row.id, row]));
}

export async function registerForEvent(
  eventId: string,
  memberId: string,
  customAnswers?: JsonValue | null,
): Promise<RegistrationResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_for_event", {
    p_event_id: eventId,
    p_member_id: memberId,
    p_custom_answers: customAnswers ?? null,
  });

  if (error) {
    throw mapRegistrationError(error);
  }

  const result = normalizeRpcResult(data);
  const status = result.status === "waitlisted" ? "waitlisted" : "registered";
  const waitlistPosition = typeof result.waitlistPosition === "number" ? result.waitlistPosition : null;

  await maybeSendRegistrationEmail(
    typeof result.memberEmail === "string" ? result.memberEmail : null,
    status === "registered" ? "Event registration confirmed" : "Added to event waitlist",
    typeof result.eventName === "string"
      ? `Your registration for ${result.eventName} is ${status}${waitlistPosition ? ` (position ${waitlistPosition})` : ""}.`
      : `Your registration is ${status}.`,
  );

  return { status, waitlistPosition };
}

export async function cancelRegistration(eventId: string, memberId: string): Promise<CancelRegistrationResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_registration_for_event", {
    p_event_id: eventId,
    p_member_id: memberId,
  });

  if (error) {
    throw mapRegistrationError(error);
  }

  const result = normalizeRpcResult(data);
  await maybeSendRegistrationEmail(
    typeof result.promotedMemberEmail === "string" ? result.promotedMemberEmail : null,
    "Event spot opened",
    typeof result.eventName === "string"
      ? `A spot became available for ${result.eventName}. Your waitlist status has been updated.`
      : "A spot became available and your waitlist status has been updated.",
  );

  return {
    status: "cancelled",
    promotedMemberId: typeof result.promotedMemberId === "string" ? result.promotedMemberId : null,
    promotedMemberEmail: typeof result.promotedMemberEmail === "string" ? result.promotedMemberEmail : null,
    promotedWaitlistPosition: typeof result.promotedWaitlistPosition === "number" ? result.promotedWaitlistPosition : null,
  };
}

export async function getRegistrations(eventId: string, params: RegistrationListParams = {}): Promise<RegistrationWithMember[]> {
  const supabase = await createClient();
  let query = supabase
    .from("registrations")
    .select("id,event_id,member_id,status,registered_at")
    .eq("event_id", eventId)
    .order("registered_at", { ascending: true });

  if (params.status) {
    const statuses = Array.isArray(params.status) ? params.status : [params.status];
    query = query.in("status", statuses);
  }

  if (params.limit) {
    query = query.limit(params.limit);
  }

  const { data, error } = await query;
  if (error) {
    throw new EventServiceError(error.message ?? "Unable to list registrations", "DATABASE_ERROR", 500);
  }

  const rows = (data ?? []) as RegistrationRow[];
  const members = await loadMembersByIds(rows.map((row) => row.member_id));
  return rows
    .map((row) => {
      const member = members.get(row.member_id);
      return member ? toRegistrationWithMember(row, member) : null;
    })
    .filter((item): item is RegistrationWithMember => item !== null);
}

export async function getWaitlist(eventId: string): Promise<WaitlistWithMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("waitlist")
    .select("id,event_id,member_id,position,joined_at")
    .eq("event_id", eventId)
    .order("position", { ascending: true })
    .order("joined_at", { ascending: true });

  if (error) {
    throw new EventServiceError(error.message ?? "Unable to list waitlist", "DATABASE_ERROR", 500);
  }

  const rows = (data ?? []) as WaitlistRow[];
  const members = await loadMembersByIds(rows.map((row) => row.member_id));
  return rows
    .map((row) => {
      const member = members.get(row.member_id);
      return member ? toWaitlistWithMember(row, member) : null;
    })
    .filter((item): item is WaitlistWithMember => item !== null);
}
