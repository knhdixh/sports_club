"use server";

import { listMembers, ListMembersParams } from "@/features/members/service";
import { createClient } from "@/lib/supabase/server";

export async function getMembersAction(clubSlug: string, params: ListMembersParams) {
  const supabase = await createClient();
  const { data: club } = await supabase
    .from("clubs")
    .select("id")
    .eq("subdomain", clubSlug)
    .single();

  if (!club) {
    throw new Error("Club not found");
  }

  return listMembers(club.id, params);
}
