"use server";

import { registerForEvent, cancelRegistration, getRegistrations, getWaitlist } from "@/features/events/registration";
import { getEvent } from "@/features/events/events";
import { auth } from "@/lib/auth/config";
import { createClient } from "@/lib/supabase/server";

export async function getClubId(clubSlug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("clubs")
    .select("id")
    .eq("subdomain", clubSlug)
    .single();
  return data?.id;
}

export async function getCurrentMemberAction(clubId: string) {
  const session = await auth();
  if (!session?.user?.id) return null;
  
  const supabase = await createClient();
  const { data } = await supabase
    .from("members")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", session.user.id)
    .maybeSingle();
    
  return data?.id || null;
}

export async function registerAction(eventId: string, memberId: string) {
  return registerForEvent(eventId, memberId);
}

export async function cancelRegistrationAction(eventId: string, memberId: string) {
  return cancelRegistration(eventId, memberId);
}

export async function getRegistrationsAction(eventId: string) {
  return getRegistrations(eventId);
}

export async function getWaitlistAction(eventId: string) {
  return getWaitlist(eventId);
}

export async function getEventAction(clubId: string, eventId: string) {
  const session = await auth();
  return getEvent(clubId, eventId, session?.user?.id);
}

export async function promoteFromWaitlistAction(eventId: string, memberId: string) {
  const supabase = await createClient();
  
  // 1. Get waitlist position
  const { data: waitlistRow } = await supabase
    .from("waitlist")
    .select("position")
    .eq("event_id", eventId)
    .eq("member_id", memberId)
    .single();
    
  if (!waitlistRow) throw new Error("Member not on waitlist");
  
  // 2. Update registration status
  const { error: updateError } = await supabase
    .from("registrations")
    .update({ status: "registered" })
    .eq("event_id", eventId)
    .eq("member_id", memberId);
    
  if (updateError) throw new Error("Failed to update registration");
  
  // 3. Delete from waitlist
  await supabase
    .from("waitlist")
    .delete()
    .eq("event_id", eventId)
    .eq("member_id", memberId);
    
  return { success: true };
}

export async function removeFromWaitlistAction(eventId: string, memberId: string) {
  const supabase = await createClient();
  
  // 1. Delete from waitlist
  await supabase
    .from("waitlist")
    .delete()
    .eq("event_id", eventId)
    .eq("member_id", memberId);
    
  // 2. Update registration status to cancelled
  await supabase
    .from("registrations")
    .update({ status: "cancelled" })
    .eq("event_id", eventId)
    .eq("member_id", memberId);
    
  return { success: true };
}
