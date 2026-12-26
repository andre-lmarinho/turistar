export const baseURL = "http://localhost:3100";

const DEFAULT_E2E_ENV = {
  NEXT_PUBLIC_E2E: "1",
  NEXT_PUBLIC_SITE_URL: baseURL,
  NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  OFFICIAL_INSTANCE: "true",
  GEOAPIFY_KEY: "test-key",
} as const;

for (const [key, value] of Object.entries(DEFAULT_E2E_ENV)) process.env[key] ??= value;
