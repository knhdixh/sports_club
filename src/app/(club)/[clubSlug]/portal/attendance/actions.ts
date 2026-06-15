"use server";

import { createClient } from "@/lib/supabase/server";
import { getMemberAttendance } from "@/features/attendance/reports";

export async function getMyAttendance(clubId: string, userId: string) {
  const supabase = await createClient();
  
  const { data: member } = await supabase
    .from("members")
    .select("id")
    .eq("user_id", userId)
    .eq("club_id", clubId)
    .single();
    
  if (!member) {
    // Return empty stats if member not found
    return {
      records: [],
      present: 0,
      absent: 0,
      late: 0,
      total: 0,
      percentage: 0
    };
  }
  
  return getMemberAttendance(member.id, clubId);
}
