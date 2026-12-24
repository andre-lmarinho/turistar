// The shared demo account. Public by design: any visitor can enter without
// registering, and everything they do is wiped back to the curated baseline on the
// next demo reset (see maybe_reset_demo).
export const DEMO_EMAIL = "demo@turistar.me";
export const DEMO_PASSWORD = "demo1234";

/** The curated Rome trip. supabase/seed.sql creates it with this fixed ID, and each reset restores it. */
export const DEMO_TRIP_ID = "555386c3-df5b-4032-a4bc-03fdfa952105";

export function isDemoUser(email: string | null | undefined): boolean {
  return email === DEMO_EMAIL;
}
