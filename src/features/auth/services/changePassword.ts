import { isAuthApiError } from "@supabase/supabase-js";

import { supabase } from "@/supabase/client";

import { updatePassword } from "./updatePassword";

type PasswordChange = {
  email: string;
  currentPassword: string;
  newPassword: string;
};

/** An open session can update the password by itself, so sign in again to confirm the current one first. */
export async function changePassword({
  email,
  currentPassword,
  newPassword,
}: PasswordChange): Promise<"changed" | "wrongPassword"> {
  const { error } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
  if (isAuthApiError(error) && error.code === "invalid_credentials") return "wrongPassword";
  if (error) throw new Error("changePassword failed.", { cause: error });

  await updatePassword(newPassword);
  return "changed";
}
