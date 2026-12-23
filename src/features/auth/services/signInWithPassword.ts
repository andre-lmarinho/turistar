import { supabase } from "@/supabase/client";

export async function signInWithPassword(credentials: { email: string; password: string }): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({
    email: credentials.email.trim(),
    password: credentials.password,
  });

  if (error) {
    throw new Error("signInWithPassword failed.", { cause: error });
  }
}
