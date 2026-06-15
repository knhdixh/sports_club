import { createHash } from "node:crypto";

import { z } from "zod";

import { auth } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";

const consentTypes = ["privacy_policy", "data_processing", "marketing"] as const;

const recordConsentSchema = z.object({
  memberId: z.string().uuid(),
  consentType: z.enum(consentTypes),
  granted: z.boolean().default(true),
  ipAddress: z.string().trim().min(1).optional(),
  userAgent: z.string().trim().min(1).max(1000).optional(),
});

export type ConsentType = (typeof consentTypes)[number];

export type GdprDeletionResult =
  | { action: "deleted"; memberId: string }
  | { action: "anonymized"; memberId: string; anonymizedEmail: string };

export type MemberDataExport = {
  metadata: {
    exportedAt: string;
    formatVersion: "1.0";
    memberId: string;
    clubId: string;
  };
  data: {
    memberProfile: unknown;
    registrationsHistory: unknown[];
    invoices: unknown[];
    payments: unknown[];
    attendanceRecords: unknown[];
    attendanceSummary: Record<string, number>;
    comments: unknown[];
    consentLogs: unknown[];
  };
};

type DatabaseError = { message?: string; code?: string } | null;

export class GdprServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "GdprServiceError";
  }
}

function assertNoDatabaseError(error: DatabaseError, fallbackMessage: string): void {
  if (error) {
    throw new GdprServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

function isMissingRowError(error: DatabaseError): boolean {
  return error?.code === "PGRST116";
}

async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new GdprServiceError("Authentication required", "UNAUTHORIZED", 401);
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
    throw new GdprServiceError("Club not found", "NOT_FOUND", 404);
  }
}

export async function resolveMemberClubId(memberId: string): Promise<string> {
  z.string().uuid().parse(memberId);

  const supabase = await createClient();
  const { data, error } = await supabase.from("members").select("club_id").eq("id", memberId).maybeSingle();

  assertNoDatabaseError(error, "Unable to resolve member club");

  const clubId = data?.club_id as string | undefined;
  if (!clubId) {
    throw new GdprServiceError("Member not found", "NOT_FOUND", 404);
  }

  await requireClubAccess(clubId);
  return clubId;
}

async function assertMemberInClub(memberId: string, clubId: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .select("id")
    .eq("id", memberId)
    .eq("club_id", clubId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to validate member");

  if (!data) {
    throw new GdprServiceError("Member not found", "NOT_FOUND", 404);
  }
}

function hashIdentifier(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

function countAttendanceByStatus(records: Array<{ status?: string | null }>): Record<string, number> {
  return records.reduce<Record<string, number>>((summary, record) => {
    const status = record.status ?? "unknown";
    summary[status] = (summary[status] ?? 0) + 1;
    return summary;
  }, {});
}

export async function recordConsent(
  memberId: string,
  consentType: ConsentType,
  granted = true,
  ipAddress?: string,
  userAgent?: string,
) {
  const parsed = recordConsentSchema.parse({ memberId, consentType, granted, ipAddress, userAgent });
  const clubId = await resolveMemberClubId(parsed.memberId);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("consent_logs")
    .insert({
      member_id: parsed.memberId,
      consent_type: parsed.consentType,
      granted: parsed.granted,
      ip_address: parsed.ipAddress ?? null,
      user_agent: parsed.userAgent ?? null,
    })
    .select("id,member_id,consent_type,granted,ip_address,user_agent,created_at")
    .single();

  assertNoDatabaseError(error, "Unable to record consent");

  const consentStillGiven = parsed.granted ? true : await hasAnyGrantedRequiredConsent(parsed.memberId);
  const { error: updateError } = await supabase
    .from("members")
    .update({
      consent_given: consentStillGiven,
      consent_date: parsed.granted ? new Date().toISOString() : null,
    })
    .eq("id", parsed.memberId)
    .eq("club_id", clubId);

  assertNoDatabaseError(updateError, "Unable to update member consent status");

  return data;
}

async function hasAnyGrantedRequiredConsent(memberId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("consent_logs")
    .select("id")
    .eq("member_id", memberId)
    .in("consent_type", ["privacy_policy", "data_processing"])
    .eq("granted", true)
    .limit(1)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to inspect consent history");
  return Boolean(data);
}

export async function exportMemberData(memberId: string, clubId: string): Promise<MemberDataExport> {
  z.string().uuid().parse(memberId);
  z.string().uuid().parse(clubId);
  await requireClubAccess(clubId);
  await assertMemberInClub(memberId, clubId);

  const supabase = await createClient();
  const [member, registrations, invoices, attendance, comments, consentLogs] = await Promise.all([
    supabase.from("members").select("*").eq("id", memberId).eq("club_id", clubId).single(),
    supabase.from("registrations").select("*, events(*)").eq("member_id", memberId),
    supabase.from("invoices").select("*, invoice_items(*)").eq("member_id", memberId).eq("club_id", clubId),
    supabase.from("attendance_records").select("*, attendance_sessions(*)").eq("member_id", memberId),
    supabase.from("comments").select("*").or(`and(entity_type.eq.member,entity_id.eq.${memberId})`),
    supabase.from("consent_logs").select("*").eq("member_id", memberId).order("created_at", { ascending: false }),
  ]);

  if (isMissingRowError(member.error)) {
    throw new GdprServiceError("Member not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(member.error, "Unable to export member profile");
  assertNoDatabaseError(registrations.error, "Unable to export registrations");
  assertNoDatabaseError(invoices.error, "Unable to export invoices");
  assertNoDatabaseError(attendance.error, "Unable to export attendance");
  assertNoDatabaseError(comments.error, "Unable to export comments");
  assertNoDatabaseError(consentLogs.error, "Unable to export consent logs");

  const invoiceIds = (invoices.data ?? []).map((invoice) => invoice.id as string);
  const payments = invoiceIds.length > 0 ? await supabase.from("payments").select("*").in("invoice_id", invoiceIds) : null;
  if (payments) {
    assertNoDatabaseError(payments.error, "Unable to export payments");
  }

  const attendanceRows = (attendance.data ?? []) as Array<{ status?: string | null }>;

  return {
    metadata: {
      exportedAt: new Date().toISOString(),
      formatVersion: "1.0",
      memberId,
      clubId,
    },
    data: {
      memberProfile: member.data,
      registrationsHistory: registrations.data ?? [],
      invoices: invoices.data ?? [],
      payments: payments?.data ?? [],
      attendanceRecords: attendance.data ?? [],
      attendanceSummary: countAttendanceByStatus(attendanceRows),
      comments: comments.data ?? [],
      consentLogs: consentLogs.data ?? [],
    },
  };
}

export async function anonymizeMember(memberId: string, clubId: string): Promise<GdprDeletionResult> {
  z.string().uuid().parse(memberId);
  z.string().uuid().parse(clubId);
  await requireClubAccess(clubId);
  await assertMemberInClub(memberId, clubId);

  const supabase = await createClient();
  const anonymizedLastName = hashIdentifier(memberId);
  const anonymizedEmail = `${anonymizedLastName}@deleted.local`;

  const { data, error } = await supabase
    .from("members")
    .update({
      first_name: "Anonymized",
      last_name: anonymizedLastName,
      email: anonymizedEmail,
      phone: null,
      birth_date: null,
      custom_fields: {},
      status: "inactive",
      notes: "GDPR deletion request processed",
      consent_given: false,
      consent_date: null,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", memberId)
    .eq("club_id", clubId)
    .select("id")
    .single();

  if (isMissingRowError(error)) {
    throw new GdprServiceError("Member not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(error, "Unable to anonymize member");

  if (!data) {
    throw new GdprServiceError("Member not found", "NOT_FOUND", 404);
  }

  return { action: "anonymized", memberId, anonymizedEmail };
}

export async function deleteMember(memberId: string, clubId: string): Promise<GdprDeletionResult> {
  z.string().uuid().parse(memberId);
  z.string().uuid().parse(clubId);
  await requireClubAccess(clubId);
  await assertMemberInClub(memberId, clubId);

  const supabase = await createClient();
  const { data: invoices, error: invoiceError } = await supabase
    .from("invoices")
    .select("id,status")
    .eq("member_id", memberId)
    .eq("club_id", clubId);

  assertNoDatabaseError(invoiceError, "Unable to inspect financial records");

  const invoiceIds = (invoices ?? []).map((invoice) => invoice.id as string);
  const payments = invoiceIds.length > 0 ? await supabase.from("payments").select("id").in("invoice_id", invoiceIds).limit(1) : null;
  if (payments) {
    assertNoDatabaseError(payments.error, "Unable to inspect payments");
  }

  if ((invoices ?? []).length > 0 || (payments?.data ?? []).length > 0) {
    throw new GdprServiceError(
      "Member has financial records and cannot be fully deleted; anonymize instead",
      "FINANCIAL_RECORDS_PRESENT",
      409,
    );
  }

  const { error } = await supabase.from("members").delete().eq("id", memberId).eq("club_id", clubId);
  assertNoDatabaseError(error, "Unable to delete member");

  return { action: "deleted", memberId };
}
