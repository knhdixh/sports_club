"use server";
import { createClient } from "@/lib/supabase/server";

export async function linkFamilyMember(parentMemberId: string, childMemberId: string, clubId: string, relationship = "parent") {
  const supabase = await createClient();
  // validate same club
  const { data: p } = await supabase.from("members").select("club_id").eq("id", parentMemberId).single();
  const { data: c } = await supabase.from("members").select("club_id").eq("id", childMemberId).single();
  if (!p || !c || p.club_id !== clubId || c.club_id !== clubId) throw new Error("Members must be in same club");
  if (parentMemberId === childMemberId) throw new Error("Cannot link self");
  const { data, error } = await supabase.from("family_links").insert({ parent_member_id: parentMemberId, child_member_id: childMemberId, relationship, club_id: clubId }).select().single();
  if (error) throw error;
  return data;
}

export async function unlinkFamilyMember(linkId: string, clubId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("family_links").delete().eq("id", linkId).eq("club_id", clubId);
  if (error) throw error;
}

export async function getFamilyMembers(memberId: string, clubId: string) {
  const supabase = await createClient();
  const { data: children } = await supabase.from("family_links").select("child_member_id, relationship, members!child_member_id(id, first_name, last_name, email)").eq("parent_member_id", memberId).eq("club_id", clubId);
  const { data: parents } = await supabase.from("family_links").select("parent_member_id, relationship, members!parent_member_id(id, first_name, last_name, email)").eq("child_member_id", memberId).eq("club_id", clubId);
  return { children: children || [], parents: parents || [] };
}
