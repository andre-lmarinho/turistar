const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

export function resolveSiteUrl(value: string | undefined, isProduction: boolean): string {
  if (!value) {
    if (isProduction) throw new Error("NEXT_PUBLIC_SITE_URL is required in production.");
    return `http://localhost:${process.env.PORT ?? "3000"}`;
  }

  const url = URL.parse(value);
  if (url?.href !== `${url?.origin}/`) {
    throw new Error(
      `NEXT_PUBLIC_SITE_URL must be an origin such as https://trips.example.com. Received "${value}".`
    );
  }
  if (isProduction && url.protocol !== "https:" && !LOCAL_HOSTS.includes(url.hostname)) {
    throw new Error(`NEXT_PUBLIC_SITE_URL must use https in production. Received "${value}".`);
  }
  return url.origin;
}

/** Public origin for absolute URLs and SEO metadata, without a trailing slash. */
export const SITE_URL = resolveSiteUrl(
  process.env.NEXT_PUBLIC_SITE_URL,
  process.env.NODE_ENV === "production"
);
