import { POSTHOG_API_HOST, POSTHOG_ASSETS_HOST } from "./analyticsHosts";
import { IMAGE_ORIGINS } from "./imageHosts";

type Header = { key: string; value: string };

/** Carries the CSP nonce from the proxy to the page. */
export const NONCE_HEADER = "x-nonce";

// Only local dev relaxes the policy, for HMR. Preview intentionally uses the production posture.
export function buildCsp({
  isDev,
  nonce,
  supabaseUrl,
}: {
  isDev: boolean;
  nonce: string;
  supabaseUrl: string;
}): string {
  const supabaseOrigin = new URL(supabaseUrl).origin;
  const common = [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseOrigin} ${IMAGE_ORIGINS.join(" ")}`,
    "font-src 'self' data:",
    "frame-src https://vercel.live",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ];

  if (isDev) {
    common.push(
      // Browsers ignore 'unsafe-inline' here if this gets a nonce, or if a script-src-elem without it exists.
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: http: https:",
      "connect-src http: https: ws: wss:",
      "worker-src blob: data: http: https:"
    );
  } else {
    common.push(
      `script-src 'self' 'strict-dynamic' 'nonce-${nonce}'`,
      `script-src-elem 'self' 'nonce-${nonce}' ${POSTHOG_ASSETS_HOST}`,
      `connect-src 'self' ${supabaseOrigin} ${supabaseOrigin.replace(/^http/, "ws")} ${POSTHOG_API_HOST} ${POSTHOG_ASSETS_HOST}`,
      // The session recorder starts its worker from a blob.
      "worker-src 'self' blob:"
    );
  }

  return common.join("; ");
}

/** The headers that are the same for every request. The CSP is not: buildCsp needs a nonce for each one. */
export function getSecurityHeaders(isDev: boolean): Header[] {
  const headers: Header[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), fullscreen=(self)",
    },
  ];
  if (!isDev) {
    headers.unshift({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }
  return headers;
}
