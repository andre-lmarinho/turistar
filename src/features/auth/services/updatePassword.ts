import { supabase } from "@/supabase/client";

export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw new Error("updatePassword failed.", { cause: error });
  }
}
