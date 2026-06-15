"use server";

import type { User } from "next-auth";

import { auth, signOut } from "@/lib/auth/config";

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}

export async function getSessionUser(): Promise<User | null> {
  const session = await auth();

  return session?.user ?? null;
}
