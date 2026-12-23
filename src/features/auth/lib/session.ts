import "server-only";

import { isAuthError, isAuthSessionMissingError, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { HOME_PATH } from "@/lib/urls/paths";
import { isE2E } from "@/supabase/e2e";
import { createSupabaseServerClient } from "@/supabase/server";
import type { Database } from "@/supabase/types";

export type Viewer = {
  id: string;
  email: string | null;
};

const E2E_USER_ID_COOKIE = "e2e-user-id";

async function getE2EViewer(): Promise<Viewer | null> {
  const userId = (await cookies()).get(E2E_USER_ID_COOKIE)?.value.trim();
  return userId ? { id: userId, email: `${userId}@e2e.test` } : null;
}

const DEAD_SESSION_CODES = [
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_expired",
  "user_banned",
  "user_not_found",
];

function isSignedOut(error: unknown): boolean {
  return (
    isAuthSessionMissingError(error) ||
    (isAuthError(error) && DEAD_SESSION_CODES.some((code) => code === error.code))
  );
}

export async function getViewer(
  supabase: SupabaseClient<Database> = createSupabaseServerClient()
): Promise<Viewer | null> {
  const e2eViewer = isE2E ? await getE2EViewer() : null;
  if (e2eViewer) return e2eViewer;

  const { data, error } = await supabase.auth.getUser();
  if (error) {
    if (isSignedOut(error)) return null;
    throw error;
  }

  return { id: data.user.id, email: data.user.email ?? null };
}

export async function redirectIfAuthenticated(nextPath: string | null): Promise<void> {
  if (await getViewer()) redirect(nextPath ?? HOME_PATH);
}
