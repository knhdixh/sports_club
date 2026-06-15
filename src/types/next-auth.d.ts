import type { DefaultSession } from "next-auth";

import type { ClubRole, ClubMembership } from "@/lib/auth/roles";

declare module "next-auth" {
  interface Session {
    supabaseAccessToken?: string;
    user: {
      id?: string;
      clubId?: string | null;
      role?: ClubRole;
      clubs?: ClubMembership[];
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    clubId?: string | null;
    role?: ClubRole;
    clubs?: ClubMembership[];
    supabaseAccessToken?: string;
  }
}
