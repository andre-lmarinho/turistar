import "server-only";

/**
 * turistar.me and local development. Only they have the shared demo account that supabase/seed.sql creates,
 * and the terms, privacy policy, and support address name the operator of turistar.me.
 * Set the variable for both the build and the server: the build generates the sitemap, and the pages read it per request.
 */
export function isOfficialInstance(): boolean {
  return process.env.OFFICIAL_INSTANCE === "true";
}
