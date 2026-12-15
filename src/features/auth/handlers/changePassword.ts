import { isAuthApiError } from "@supabase/supabase-js";

import { supabase } from "@/supabase/client";

import { updatePassword } from "./updatePassword";

type ChangePasswordInput = {
  email: string;
  currentPassword: string;
  newPassword: string;
};

export type ChangePasswordResult = "changed" | "wrongPassword" | "failed";

/** An open session can update the password by itself, so sign in again to confirm the current one first. */
export async function changePassword({
  email,
  currentPassword,
  newPassword,
}: ChangePasswordInput): Promise<ChangePasswordResult> {
  const { error } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
  if (error) {
    return isAuthApiError(error) && error.code === "invalid_credentials" ? "wrongPassword" : "failed";
  }
  return (await updatePassword(newPassword)).ok ? "changed" : "failed";
}
