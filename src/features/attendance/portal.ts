"use server";

import { createClient } from "@/lib/supabase/server";
import { auth } from "@/lib/auth/config";

export async function getSessionDetailsBySlug(clubSlug: string, sessionId: string) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new Error("Unauthorized");
  }

  const supabase = await createClient();

  // Get club by slug
  const { data: club, error: clubError } = await supabase
    .from("clubs")
    .select("id")
    .eq("subdomain", clubSlug)
    .single();

  if (clubError || !club) {
    throw new Error("Club not found");
  }

  // Get session
  const { data: attendanceSession, error: sessionError } = await supabase
    .from("attendance_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("club_id", club.id)
    .single();

  if (sessionError || !attendanceSession) {
    throw new Error("Session not found");
  }

  let eventName = "Unknown Event";
  if (attendanceSession.event_id) {
    const { data: event } = await supabase
      .from("events")
      .select("name")
      .eq("id", attendanceSession.event_id)
      .single();
    if (event) eventName = event.name;
  }

  let coachName = "Unknown Coach";
  if (attendanceSession.coach_id) {
    const { data: coach } = await supabase
      .from("users")
      .select("name")
      .eq("id", attendanceSession.coach_id)
      .single();
    if (coach && coach.name) coachName = coach.name;
  }

  // Get participants
  const { data: participants, error: participantsError } = await supabase
    .from("attendance_records")
    .select(`
      *,
      members (
        first_name,
        last_name,
        email
      )
    `)
    .eq("session_id", sessionId);

  if (participantsError) {
    throw new Error("Failed to fetch participants");
  }

  return {
    session: {
      ...attendanceSession,
      eventName,
      coachName,
    },
    participants: participants || [],
  };
}

export async function markAllPresent(sessionId: string) {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from("attendance_records")
    .update({
      status: "present",
      checked_in_at: new Date().toISOString(),
      check_in_method: "manual",
    })
    .eq("session_id", sessionId)
    .eq("status", "absent");

  if (error) {
    throw new Error("Failed to mark all present");
  }

  return { success: true };
}

export async function sendRemindersToAbsent(_sessionId: string) {
  // Placeholder for sending reminders
  // In a real app, this would trigger emails
  return { success: true };
}
