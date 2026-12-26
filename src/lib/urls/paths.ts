/** Sends a signed-in traveler to their dashboard, so callers do not need to know the username. */
export const HOME_PATH = "/u";

/** Enters the shared demo account and opens its trip. */
export const DEMO_PATH = "/demo";

export const PRIVACY_PATH = "/privacy";
export const TERMS_PATH = "/terms";

export function dashboardPath(slug: string): string {
  return `/u/${slug}`;
}

/** The page of an invite link. The token in the address is what lets a visitor see the trip. */
export function invitePath(token: string): string {
  return `/invite/${token}`;
}

export function planPath(planId: string): string {
  return `/p/${planId}`;
}

/** Opens the trip and welcomes the person who just joined it. */
export function joinedPlanPath(planId: string): string {
  return `${planPath(planId)}?joined=1`;
}

/** The token of an address made by `invitePath`. */
export function readInviteToken(path: string | null): string | null {
  return path?.match(/^\/invite\/([^/?#]+)$/)?.[1] ?? null;
}

function withNext(path: string, nextPath: string | null): string {
  return nextPath ? `${path}?next=${encodeURIComponent(nextPath)}` : path;
}

export function buildSignupHref(nextPath: string | null = null): string {
  return withNext("/", nextPath);
}

export function buildLoginHref(nextPath: string | null = null): string {
  return withNext("/login", nextPath);
}

export function buildForgotPasswordHref(nextPath: string | null = null): string {
  return withNext("/forgot-password", nextPath);
}

export function buildResetPasswordUrl(origin: string, nextPath: string | null = null): string {
  return `${origin}${withNext("/forgot-password/reset", nextPath)}`;
}

/** Reads the `next` query parameter. Accepts only paths of this site. */
export function resolveNextPath(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/")) return null;

  const localOrigin = "https://turistar.invalid";
  const url = URL.parse(next, localOrigin);
  // Browsers read a path that starts with "//" as another host, and "/..//host" resolves to one.
  if (url?.origin !== localOrigin || url.pathname.startsWith("//")) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
