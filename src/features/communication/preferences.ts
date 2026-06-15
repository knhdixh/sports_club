"use server";
import { createClient } from "@/lib/supabase/server";
import crypto from "crypto";

export async function getPreferences(userId: string, clubId: string) {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("user_id", userId)
    .eq("club_id", clubId)
    .single();

  if (error && error.code !== "PGRST116") { // PGRST116 is "no rows returned"
    throw error;
  }

  if (data) {
    return data;
  }

  // Return defaults if none set
  return {
    user_id: userId,
    club_id: clubId,
    email_announcements: true,
    email_reminders: true,
    email_invoices: true,
    email_marketing: false,
    unsubscribe_token: null
  };
}

export async function updatePreferences(
  userId: string, 
  clubId: string, 
  prefs: {
    email_announcements?: boolean;
    email_reminders?: boolean;
    email_invoices?: boolean;
    email_marketing?: boolean;
  }
) {
  const supabase = await createClient();
  
  // Check if preferences exist to get the current unsubscribe_token
  const { data: existing } = await supabase
    .from("notification_preferences")
    .select("unsubscribe_token")
    .eq("user_id", userId)
    .eq("club_id", clubId)
    .single();

  const unsubscribe_token = existing?.unsubscribe_token || crypto.randomUUID();

  const { data, error } = await supabase
    .from("notification_preferences")
    .upsert({
      user_id: userId,
      club_id: clubId,
      ...prefs,
      unsubscribe_token
    }, { onConflict: 'user_id,club_id' })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function unsubscribe(token: string) {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("notification_preferences")
    .update({
      email_announcements: false,
      email_reminders: false,
      email_invoices: false,
      email_marketing: false
    })
    .eq("unsubscribe_token", token)
    .select();

  if (error) throw error;
  
  if (!data || data.length === 0) {
    throw new Error("Invalid unsubscribe token");
  }
  
  return { success: true, updatedCount: data.length };
}
