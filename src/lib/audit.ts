"use server";

import { adminClient } from "./supabase/admin";

export interface AuditEventParams {
  clubId: string;
  actorId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  changes?: Record<string, any>;
  ip?: string;
}

export async function logAuditEvent(params: AuditEventParams) {
  const { error } = await adminClient.from("audit_logs").insert({
    club_id: params.clubId,
    actor_id: params.actorId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId,
    changes: params.changes,
    ip_address: params.ip,
  });

  if (error) {
    console.error("Failed to log audit event:", error);
    // We don't throw here to prevent audit logging failures from breaking the main flow
  }
}

export interface GetAuditLogsParams {
  limit?: number;
  offset?: number;
  action?: string;
  entityType?: string;
  actorId?: string;
}

export async function getAuditLogs(clubId: string, params?: GetAuditLogsParams) {
  let query = adminClient
    .from("audit_logs")
    .select("*", { count: "exact" })
    .eq("club_id", clubId)
    .order("created_at", { ascending: false });

  if (params?.action) {
    query = query.eq("action", params.action);
  }
  if (params?.entityType) {
    query = query.eq("entity_type", params.entityType);
  }
  if (params?.actorId) {
    query = query.eq("actor_id", params.actorId);
  }

  const limit = params?.limit ?? 50;
  const offset = params?.offset ?? 0;

  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;

  if (error) {
    console.error("Failed to fetch audit logs:", error);
    throw new Error("Failed to fetch audit logs");
  }

  return {
    data,
    count,
  };
}
