import { supabase } from "@/supabase/client";

type Registration = {
  username: string;
  email: string;
  password: string;
  nextPath: string | null;
};

/** Creates the account. The person may have to confirm their email address before they are signed in. */
export async function registerWithPassword({
  username,
  email,
  password,
  nextPath,
}: Registration): Promise<"needs-confirmation" | "signed-in"> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { username },
      emailRedirectTo: nextPath ? `${window.location.origin}${nextPath}` : undefined,
    },
  });

  if (error) {
    throw new Error("registerWithPassword failed.", { cause: error });
  }

  return data.session ? "signed-in" : "needs-confirmation";
}
