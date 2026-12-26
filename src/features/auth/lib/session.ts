import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { HOME_PATH } from "@/lib/urls/paths";
import { createSupabaseServerClient } from "@/supabase/server";
import type { Database } from "@/supabase/types";

import { isSignedOut } from "./isSignedOut";

export type Viewer = {
  id: string;
  email: string | null;
};

export async function getViewer(
  supabase: SupabaseClient<Database> = createSupabaseServerClient()
): Promise<Viewer | null> {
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
