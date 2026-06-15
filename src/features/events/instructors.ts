"use server";

import { createClient } from "@/lib/supabase/server";

export async function assignInstructor(courseId: string, instructorId: string, clubId: string) {
  const supabase = await createClient();

  // Validate instructor is club member with coach/instructor role
  const { data: membership, error: membershipError } = await supabase
    .from("club_memberships")
    .select("role")
    .eq("user_id", instructorId)
    .eq("club_id", clubId)
    .single();

  if (membershipError || !membership) {
    return { success: false, error: "Instructor not found in club" };
  }

  if (membership.role !== "coach" && membership.role !== "instructor") {
    return { success: false, error: "User does not have coach or instructor role" };
  }

  // Update course
  const { error: updateError } = await supabase
    .from("courses")
    .update({ instructor_id: instructorId })
    .eq("id", courseId)
    .eq("club_id", clubId);

  if (updateError) {
    return { success: false, error: "Failed to assign instructor" };
  }

  return { success: true };
}

export async function removeInstructor(courseId: string, clubId: string) {
  const supabase = await createClient();

  const { error: updateError } = await supabase
    .from("courses")
    .update({ instructor_id: null })
    .eq("id", courseId)
    .eq("club_id", clubId);

  if (updateError) {
    return { success: false, error: "Failed to remove instructor" };
  }

  return { success: true };
}

export async function getInstructorSchedule(instructorId: string, clubId: string) {
  const supabase = await createClient();

  const { data: courses, error: coursesError } = await supabase
    .from("courses")
    .select("*")
    .eq("instructor_id", instructorId)
    .eq("club_id", clubId);

  if (coursesError) {
    return { success: false, error: "Failed to fetch schedule" };
  }

  return { success: true, data: courses };
}

export async function getAvailableInstructors(clubId: string) {
  const supabase = await createClient();

  const { data: instructors, error: instructorsError } = await supabase
    .from("club_memberships")
    .select(`
      user_id,
      role,
      users (
        id,
        name,
        email,
        avatar_url
      )
    `)
    .eq("club_id", clubId)
    .in("role", ["coach", "instructor"]);

  if (instructorsError) {
    return { success: false, error: "Failed to fetch available instructors" };
  }

  return { success: true, data: instructors };
}
