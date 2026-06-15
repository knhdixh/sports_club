"use server";
import { createClient } from "@/lib/supabase/server";

export async function getMemberAttendance(memberId: string, clubId: string) {
  const supabase = await createClient();
  
  // Query attendance_records joined with sessions
  const { data, error } = await supabase
    .from("attendance_records")
    .select(`
      status,
      check_in_time,
      attendance_sessions!inner(id, club_id, date, name)
    `)
    .eq("member_id", memberId)
    .eq("attendance_sessions.club_id", clubId);

  if (error) throw error;

  let present = 0;
  let absent = 0;
  let late = 0;

  for (const record of data || []) {
    if (record.status === "present") present++;
    else if (record.status === "absent") absent++;
    else if (record.status === "late") late++;
  }

  const total = present + absent + late;
  const percentage = total > 0 ? ((present + late) / total) * 100 : 0;

  return {
    records: data || [],
    present,
    absent,
    late,
    total,
    percentage
  };
}

export async function getSessionAttendance(sessionId: string, clubId: string) {
  const supabase = await createClient();
  
  // Verify session belongs to club
  const { data: session, error: sessionError } = await supabase
    .from("attendance_sessions")
    .select("id")
    .eq("id", sessionId)
    .eq("club_id", clubId)
    .single();

  if (sessionError || !session) throw new Error("Session not found or access denied");

  const { data, error } = await supabase
    .from("attendance_records")
    .select(`
      id,
      status,
      check_in_time,
      members (
        id,
        first_name,
        last_name
      )
    `)
    .eq("session_id", sessionId);

  if (error) throw error;

  return data || [];
}

export async function getAttendanceStats(clubId: string, period?: { start: string; end: string }) {
  const supabase = await createClient();
  
  let query = supabase
    .from("attendance_sessions")
    .select(`
      id,
      attendance_records (
        status
      )
    `)
    .eq("club_id", clubId);

  if (period?.start) {
    query = query.gte("date", period.start);
  }
  if (period?.end) {
    query = query.lte("date", period.end);
  }

  const { data, error } = await query;

  if (error) throw error;

  let totalRecords = 0;
  let presentOrLate = 0;

  for (const session of data || []) {
    for (const record of session.attendance_records || []) {
      totalRecords++;
      if (record.status === "present" || record.status === "late") {
        presentOrLate++;
      }
    }
  }

  const avgRate = totalRecords > 0 ? (presentOrLate / totalRecords) * 100 : 0;

  return {
    totalSessions: data?.length || 0,
    avgRate,
    byTeam: [] // Placeholder for future implementation
  };
}
