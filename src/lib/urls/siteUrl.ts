/** Public origin for absolute URLs and SEO metadata, without a trailing slash. */
export const SITE_URL =
  process.env.NODE_ENV === "production"
    ? "https://turistar.me"
    : process.env.NEXT_PUBLIC_SITE_URL || `http://localhost:${process.env.PORT ?? "3000"}`;
