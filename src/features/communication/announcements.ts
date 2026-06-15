"use server";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email";

export async function createAnnouncement(clubId: string, input: { title: string; body: string; authorId: string; target?: { all?: boolean; teamId?: string; courseId?: string; roles?: string[] } }) {
  const supabase = await createClient();
  // Insert announcement
  const { data: announcement, error } = await supabase.from("announcements").insert({
    club_id: clubId, author_id: input.authorId, title: input.title, body: input.body,
    target_audience: input.target || { all: true }
  }).select().single();
  if (error) throw error;
  
  // Resolve target audience
  let memberIds: string[] = [];
  if (input.target?.all || !input.target) {
    const { data } = await supabase.from("members").select("id, email, first_name").eq("club_id", clubId).eq("status", "active").is("deleted_at", null);
    memberIds = data?.map(m => m.id) || [];
  } else if (input.target.teamId) {
    const { data } = await supabase.from("club_memberships").select("user_id").eq("team_id", input.target.teamId).eq("club_id", clubId);
    memberIds = data?.map(m => m.user_id).filter(Boolean) as string[] || [];
  } else if (input.target.roles) {
    const { data } = await supabase.from("club_memberships").select("user_id").eq("club_id", clubId).in("role", input.target.roles);
    memberIds = data?.map(m => m.user_id).filter(Boolean) as string[] || [];
  }
  
  // Send emails
  if (memberIds.length) {
    const { data: members } = await supabase.from("members").select("id, email").in("id", memberIds);
    const emails = members?.map(m => m.email).filter(Boolean) as string[];
    if (emails.length) {
      await sendEmail({ to: emails, subject: input.title, template: "announcement", data: { title: input.title, body: input.body, clubName: clubId } });
    }
  }
  
  // Update sent_at
  await supabase.from("announcements").update({ sent_at: new Date().toISOString() }).eq("id", announcement.id);
  return announcement;
}

export async function listAnnouncements(clubId: string, params?: { page?: number; pageSize?: number }) {
  const supabase = await createClient();
  const page = params?.page || 1;
  const pageSize = params?.pageSize || 25;
  const { data, count } = await supabase.from("announcements").select("*", { count: "exact" }).eq("club_id", clubId).order("created_at", { ascending: false }).range((page-1)*pageSize, page*pageSize-1);
  return { data: data || [], total: count || 0, page, pageSize };
}

export async function getAnnouncement(announcementId: string, clubId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("announcements").select("*").eq("id", announcementId).eq("club_id", clubId).single();
  return data;
}

export async function deleteAnnouncement(announcementId: string, clubId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").delete().eq("id", announcementId).eq("club_id", clubId);
  if (error) throw error;
}

export async function updateAnnouncement(announcementId: string, clubId: string, input: { title?: string; body?: string; target?: unknown }) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("announcements").update(input).eq("id", announcementId).eq("club_id", clubId).select().single();
  if (error) throw error;
  return data;
}
