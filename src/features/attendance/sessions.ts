"use server";
import { createClient } from "@/lib/supabase/server";

export async function createSession(clubId: string, input: { eventId?: string; coachId?: string; date: string; startTime?: string; endTime?: string; notes?: string }) {
  const supabase = await createClient();
  // If eventId, validate coach belongs to club
  if (input.coachId) {
    const { data: coach } = await supabase.from("club_memberships").select("role").eq("user_id", input.coachId).eq("club_id", clubId).single();
    if (!coach || !["coach","instructor","admin","owner"].includes(coach.role)) throw new Error("Coach must be club member with coach+ role");
  }
  const { data: session, error } = await supabase.from("attendance_sessions").insert({
    club_id: clubId, event_id: input.eventId || null, coach_id: input.coachId || null,
    date: input.date, start_time: input.startTime || null, end_time: input.endTime || null,
    status: "scheduled", notes: input.notes || null
  }).select().single();
  if (error) throw error;
  // Auto-populate participants from registrations if eventId
  if (input.eventId) {
    const { data: registrations } = await supabase.from("registrations").select("member_id").eq("event_id", input.eventId).eq("status", "registered");
    if (registrations?.length) {
      await supabase.from("attendance_records").insert(registrations.map(r => ({
        session_id: session.id, member_id: r.member_id, status: "absent"
      })));
    }
  }
  return session;
}

export async function getSession(sessionId: string, clubId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("attendance_sessions").select("*").eq("id", sessionId).eq("club_id", clubId).single();
  return data;
}

export async function listSessions(clubId: string, params?: { date?: string; coachId?: string; status?: string; page?: number; pageSize?: number }) {
  const supabase = await createClient();
  let q = supabase.from("attendance_sessions").select("*", { count: "exact" }).eq("club_id", clubId).order("date", { ascending: false });
  if (params?.date) q = q.eq("date", params.date);
  if (params?.coachId) q = q.eq("coach_id", params.coachId);
  if (params?.status) q = q.eq("status", params.status);
  const page = params?.page || 1;
  const pageSize = params?.pageSize || 25;
  q = q.range((page-1)*pageSize, page*pageSize-1);
  const { data, count } = await q;
  return { data, total: count || 0, page, pageSize };
}

export async function updateSessionStatus(sessionId: string, clubId: string, status: string) {
  const supabase = await createClient();
  const validTransitions: Record<string, string[]> = { scheduled: ["in_progress","cancelled"], in_progress: ["completed","cancelled"] };
  const { data: current } = await supabase.from("attendance_sessions").select("status").eq("id", sessionId).eq("club_id", clubId).single();
  if (!current || !validTransitions[current.status]?.includes(status)) throw new Error(`Invalid status transition from ${current?.status} to ${status}`);
  const { data, error } = await supabase.from("attendance_sessions").update({ status }).eq("id", sessionId).eq("club_id", clubId).select().single();
  if (error) throw error;
  return data;
}

export async function getSessionParticipants(sessionId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("attendance_records").select("*, members(first_name, last_name, email)").eq("session_id", sessionId);
  return data || [];
}
