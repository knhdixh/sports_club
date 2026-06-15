"use server";
import { createClient } from "@/lib/supabase/server";

export type EntityType = 'event' | 'course' | 'announcement';

export async function addComment(
  entityType: EntityType,
  entityId: string,
  authorId: string,
  body: string,
  parentId?: string
) {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("comments")
    .insert({
      entity_type: entityType,
      entity_id: entityId,
      author_id: authorId,
      body,
      parent_id: parentId || null
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getComments(
  entityType: EntityType,
  entityId: string,
  clubId: string,
  page: number = 1,
  pageSize: number = 20
) {
  const supabase = await createClient();
  
  // First, verify the entity belongs to the club (simplified check, assuming entity_id is accessible)
  // In a real app, you'd join with the respective table (events, courses, announcements) to check club_id
  
  // Fetch top-level comments
  const { data: topLevelComments, error: topLevelError, count } = await supabase
    .from("comments")
    .select(`
      id,
      body,
      created_at,
      author_id,
      users!comments_author_id_fkey (
        id,
        first_name,
        last_name,
        avatar_url
      )
    `, { count: "exact" })
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .is("parent_id", null)
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);

  if (topLevelError) throw topLevelError;

  if (!topLevelComments || topLevelComments.length === 0) {
    return { data: [], total: count || 0, page, pageSize };
  }

  const topLevelIds = topLevelComments.map(c => c.id);

  // Fetch replies (1 level deep)
  const { data: replies, error: repliesError } = await supabase
    .from("comments")
    .select(`
      id,
      body,
      created_at,
      author_id,
      parent_id,
      users!comments_author_id_fkey (
        id,
        first_name,
        last_name,
        avatar_url
      )
    `)
    .in("parent_id", topLevelIds)
    .order("created_at", { ascending: true });

  if (repliesError) throw repliesError;

  // Group replies by parent_id
  const repliesByParent = (replies || []).reduce((acc, reply) => {
    if (!acc[reply.parent_id]) {
      acc[reply.parent_id] = [];
    }
    acc[reply.parent_id].push(reply);
    return acc;
  }, {} as Record<string, typeof replies>);

  // Attach replies to top-level comments
  const commentsWithReplies = topLevelComments.map(comment => ({
    ...comment,
    replies: repliesByParent[comment.id] || []
  }));

  return {
    data: commentsWithReplies,
    total: count || 0,
    page,
    pageSize
  };
}

export async function deleteComment(commentId: string, clubId: string, userId: string) {
  const supabase = await createClient();
  
  // Check if user is author or admin
  const { data: comment, error: fetchError } = await supabase
    .from("comments")
    .select("author_id")
    .eq("id", commentId)
    .single();

  if (fetchError || !comment) throw new Error("Comment not found");

  let canDelete = comment.author_id === userId;

  if (!canDelete) {
    // Check if user is admin in the club
    const { data: membership } = await supabase
      .from("club_memberships")
      .select("role")
      .eq("user_id", userId)
      .eq("club_id", clubId)
      .single();
      
    if (membership && ["admin", "owner"].includes(membership.role)) {
      canDelete = true;
    }
  }

  if (!canDelete) {
    throw new Error("Unauthorized to delete this comment");
  }

  const { error: deleteError } = await supabase
    .from("comments")
    .delete()
    .eq("id", commentId);

  if (deleteError) throw deleteError;
  
  return { success: true };
}
