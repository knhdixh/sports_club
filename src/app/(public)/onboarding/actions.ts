"use server";

import { z } from "zod";
import { adminClient } from "@/lib/supabase/admin";
import { ClubRole } from "@/lib/auth/roles";

const onboardingSchema = z.object({
  clubName: z.string().min(1, "Club name is required"),
  subdomain: z.string().min(1, "Subdomain is required").regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Invalid subdomain"),
  address: z.string().optional(),
  registrationNumber: z.string().optional(),
  adminName: z.string().min(1, "Admin name is required"),
  adminEmail: z.string().email("Invalid email"),
  adminPassword: z.string().min(8, "Password must be at least 8 characters"),
  termsAccepted: z.boolean().refine((val) => val === true, "You must accept the terms"),
  dpaAccepted: z.boolean().refine((val) => val === true, "You must accept the DPA"),
  privacyAccepted: z.boolean().refine((val) => val === true, "You must accept the privacy policy"),
});

export async function onboardClub(input: z.infer<typeof onboardingSchema>) {
  try {
    const parsed = onboardingSchema.parse(input);

    // 1. Create user
    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email: parsed.adminEmail,
      password: parsed.adminPassword,
      email_confirm: false,
      user_metadata: {
        name: parsed.adminName,
      },
    });

    if (authError) {
      return { error: authError.message };
    }

    const userId = authData.user?.id;
    if (!userId) {
      return { error: "Failed to create user" };
    }

    // 2. Create club
    const { data: existingClub } = await adminClient
      .from("clubs")
      .select("id")
      .eq("subdomain", parsed.subdomain)
      .is("deleted_at", null)
      .maybeSingle();

    if (existingClub) {
      return { error: "Subdomain is already in use" };
    }

    const { data: club, error: insertClubError } = await adminClient
      .from("clubs")
      .insert({
        name: parsed.clubName,
        subdomain: parsed.subdomain,
        address: parsed.address || null,
        settings: {},
      })
      .select("id")
      .single();

    if (insertClubError) {
      return { error: "Failed to create club: " + insertClubError.message };
    }

    // 3. Assign owner role
    const { error: membershipError } = await adminClient.from("club_memberships").insert({
      club_id: club.id,
      user_id: userId,
      role: ClubRole.Owner,
    });

    if (membershipError) {
      return { error: "Failed to assign owner role: " + membershipError.message };
    }

    // 4. Create default team
    const { error: teamError } = await adminClient.from("teams_groups").insert({
      club_id: club.id,
      name: "Default Team",
      type: "team",
    });

    if (teamError) {
      return { error: "Failed to create default team: " + teamError.message };
    }

    return { success: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { error: error.issues[0].message };
    }
    return { error: "An unexpected error occurred" };
  }
}
