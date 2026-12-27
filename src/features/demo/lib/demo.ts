// Public by design: any visitor can enter, and maybe_reset_demo undoes what they change.
export const DEMO_EMAIL = "demo@turistar.me";
export const DEMO_PASSWORD = "demo1234";

/** The curated Rome trip. Its content is in the `demo_baseline` table, and each reset restores it with this ID. */
export const DEMO_TRIP_ID = "555386c3-df5b-4032-a4bc-03fdfa952105";

export function isDemoUser(email: string | null | undefined): boolean {
  return email === DEMO_EMAIL;
}
