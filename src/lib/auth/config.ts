import NextAuth, { type DefaultSession, type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { SupabaseAdapter } from "@auth/supabase-adapter";
import { SignJWT } from "jose";

import { ClubRole, getHighestRole, type ClubMembership } from "@/lib/auth/roles";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "placeholder_service_role_key";

type AuthUser = {
  id?: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
};

type AppSession = DefaultSession & {
  supabaseAccessToken?: string;
  user: {
    id?: string;
    clubId?: string | null;
    role?: ClubRole;
    clubs?: ClubMembership[];
  } & DefaultSession["user"];
};

type AppJWT = {
  sub?: string;
  clubId?: string | null;
  role?: ClubRole;
  clubs?: ClubMembership[];
  supabaseAccessToken?: string;
};

async function loadClubMembershipClaims(userId: string): Promise<ClubMembership[]> {
  void userId;
  return [];
}

function getSupabaseJwtSecret(): Uint8Array {
  const secret = process.env.SUPABASE_JWT_SECRET ?? process.env.AUTH_SECRET;

  if (!secret) {
    throw new Error("SUPABASE_JWT_SECRET or AUTH_SECRET must be configured");
  }

  return new TextEncoder().encode(secret);
}

async function mintSupabaseJwt(user: AuthUser, clubs: ClubMembership[]) {
  const primaryClub = clubs[0];
  const role = getHighestRole({ clubs });
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    club_id: primaryClub?.clubId ?? null,
    club_role: role,
    clubs,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id ?? user.email ?? "unknown")
    .setIssuedAt(now)
    .setExpirationTime(now + 60 * 60)
    .sign(getSupabaseJwtSecret());
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: SupabaseAdapter({
    url: supabaseUrl,
    secret: supabaseServiceRoleKey,
  }),
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    }),
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize() {
        return null;
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/sign-in",
    error: "/sign-in",
  },
  callbacks: {
    async jwt({ token, user }) {
      const appToken = token as typeof token & AppJWT;

      if (user) {
        const authUser = user as AuthUser;
        const clubs = authUser.id ? await loadClubMembershipClaims(authUser.id) : [];

        appToken.sub = authUser.id ?? appToken.sub;
        appToken.clubs = clubs;
        appToken.clubId = clubs[0]?.clubId ?? null;
        appToken.role = getHighestRole({ clubs });
        appToken.supabaseAccessToken = await mintSupabaseJwt(authUser, clubs);
      }

      return appToken;
    },
    async session({ session, token }) {
      const appSession = session as unknown as AppSession;
      const appToken = token as AppJWT;
      const clubs = appToken.clubs ?? [];

      if (appToken.sub) {
        appSession.user.id = appToken.sub;
      }

      appSession.user.clubId = appToken.clubId ?? clubs[0]?.clubId ?? null;
      appSession.user.role = appToken.role ?? getHighestRole({ clubs });
      appSession.user.clubs = clubs;
      appSession.supabaseAccessToken = appToken.supabaseAccessToken;

      return appSession;
    },
    authorized({ auth, request: { nextUrl } }) {
      const isAuthRoute = nextUrl.pathname.startsWith("/sign-in");
      const isProtectedRoute = nextUrl.pathname.startsWith("/dashboard") ||
        nextUrl.pathname.startsWith("/clubs") ||
        nextUrl.pathname.startsWith("/admin");

      if (isAuthRoute) {
        return true;
      }

      if (isProtectedRoute) {
        return Boolean(auth?.user);
      }

      return true;
    },
  },
} satisfies NextAuthConfig);
