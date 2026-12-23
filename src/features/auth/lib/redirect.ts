export function resolveNextPath(next: unknown): string | null {
  if (typeof next !== "string") return null;

  const localOrigin = "https://turistar.invalid";

  try {
    const url = new URL(next, localOrigin);
    if (!next.startsWith("/") || url.origin !== localOrigin) return null;
    // Browsers read a path that starts with "//" as another host, and "/..//host" resolves to one.
    if (url.pathname.startsWith("//")) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function buildSignupHref(nextPath: string | null): string {
  return nextPath ? `/?next=${encodeURIComponent(nextPath)}` : "/";
}

export function buildLoginHref(nextPath: string | null): string {
  return nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";
}

export function buildEmailRedirectUrl(nextPath: string | null, origin: string): string | undefined {
  if (!nextPath) return undefined;
  try {
    return new URL(nextPath, origin).toString();
  } catch {
    return undefined;
  }
}

export function buildResetPasswordRedirectUrl(nextPath: string | null, origin: string): string | undefined {
  try {
    const url = new URL("/forgot-password/reset", origin);
    if (nextPath) {
      url.searchParams.set("next", nextPath);
    }
    return url.toString();
  } catch {
    return undefined;
  }
}
