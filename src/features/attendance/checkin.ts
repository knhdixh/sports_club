"use server";

import { createClient } from "@/lib/supabase/server";

export async function checkIn(
  sessionId: string,
  memberId: string,
  method: "qr" | "manual"
) {
  const supabase = await createClient();

  // Validate session active
  const { data: session, error: sessionError } = await supabase
    .from("attendance_sessions")
    .select("status")
    .eq("id", sessionId)
    .single();

  if (sessionError || !session) {
    return { success: false, error: "Session not found" };
  }

  if (session.status !== "in_progress") {
    return { success: false, error: "Session is not active" };
  }

  // Validate member registered
  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("id")
    .eq("id", memberId)
    .single();

  if (memberError || !member) {
    return { success: false, error: "Member not found" };
  }

  // Check if already checked in
  const { data: existingRecord } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("session_id", sessionId)
    .eq("member_id", memberId)
    .single();

  if (existingRecord && existingRecord.checked_in_at) {
    return { success: false, error: "Already checked in" };
  }

  if (existingRecord) {
    // Update existing record
    const { error: updateError } = await supabase
      .from("attendance_records")
      .update({
        status: "present",
        checked_in_at: new Date().toISOString(),
        check_in_method: method,
      })
      .eq("id", existingRecord.id);

    if (updateError) {
      return { success: false, error: "Failed to update attendance record" };
    }
  } else {
    // Insert new record
    const { error: insertError } = await supabase
      .from("attendance_records")
      .insert({
        session_id: sessionId,
        member_id: memberId,
        status: "present",
        checked_in_at: new Date().toISOString(),
        check_in_method: method,
      });

    if (insertError) {
      return { success: false, error: "Failed to create attendance record" };
    }
  }

  return { success: true };
}

export async function checkOut(sessionId: string, memberId: string) {
  const supabase = await createClient();

  const { data: existingRecord, error: existingError } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("session_id", sessionId)
    .eq("member_id", memberId)
    .single();

  if (existingError || !existingRecord) {
    return { success: false, error: "Attendance record not found" };
  }

  if (!existingRecord.checked_in_at) {
    return { success: false, error: "Not checked in" };
  }

  const { error: updateError } = await supabase
    .from("attendance_records")
    .update({
      checked_out_at: new Date().toISOString(),
    })
    .eq("id", existingRecord.id);

  if (updateError) {
    return { success: false, error: "Failed to check out" };
  }

  return { success: true };
}

export async function getAttendanceRecord(sessionId: string, memberId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("session_id", sessionId)
    .eq("member_id", memberId)
    .single();

  if (error) {
    return { success: false, error: "Record not found" };
  }

  return { success: true, data };
}
