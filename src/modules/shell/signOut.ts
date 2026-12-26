import { supabase } from "@/supabase/client";

import { forgetTrips } from "./offlineTrip";

/** Ends the session of this browser and removes the trips that it kept. */
export async function signOut(): Promise<void> {
  try {
    // The default scope ends every session of the account, and all demo visitors share one account.
    // "local" clears this browser's session before calling the server, so a failed request still signs out.
    await supabase.auth.signOut({ scope: "local" });
  } finally {
    await forgetTrips();
  }
}
