import { describe, expect, it } from "vitest";
import { POSTHOG_API_HOST, POSTHOG_ASSETS_HOST } from "./analyticsHosts";
import { buildCsp, getSecurityHeaders } from "./securityHeaders";

function readCsp(options: Partial<Parameters<typeof buildCsp>[0]> = {}) {
  const csp = buildCsp({ isDev: false, nonce: "abc123", supabaseUrl: "https://db.example.com", ...options });
  return new Map(
    csp.split("; ").map((directive) => {
      const [name, ...sources] = directive.split(" ");
      return [name, sources];
    })
  );
}

describe("getSecurityHeaders", () => {
  it("requires HTTPS only outside development", () => {
    const keys = (isDev: boolean) => getSecurityHeaders(isDev).map(({ key }) => key);
    expect(keys(false)).toContain("Strict-Transport-Security");
    expect(keys(true)).not.toContain("Strict-Transport-Security");
  });

  it("leaves the CSP to the proxy, which has the nonce", () => {
    expect(getSecurityHeaders(false).map(({ key }) => key)).not.toContain("Content-Security-Policy");
  });
});

describe("buildCsp", () => {
  it.each(["script-src", "script-src-elem"])("runs only scripts with the nonce through %s", (directive) => {
    const sources = readCsp().get(directive);
    expect(sources).toContain("'nonce-abc123'");
    expect(sources).not.toContain("'unsafe-inline'");
    expect(sources).not.toContain("'unsafe-eval'");
  });

  it("allows inline scripts, eval, and WebSockets in development, for HMR", () => {
    const csp = readCsp({ isDev: true });
    expect(csp.get("script-src")).toEqual(expect.arrayContaining(["'unsafe-inline'", "'unsafe-eval'"]));
    expect(csp.get("script-src")).not.toContain("'nonce-abc123'");
    expect(csp.has("script-src-elem")).toBe(false);
    expect(csp.get("connect-src")).toContain("ws:");
  });

  it.each([
    ["https://db.example.com/supabase", "https://db.example.com", "wss://db.example.com"],
    ["http://localhost:54321", "http://localhost:54321", "ws://localhost:54321"],
  ])("connects to the API, realtime, and photos of the Supabase at %s", (supabaseUrl, api, realtime) => {
    expect(readCsp({ supabaseUrl }).get("connect-src")).toEqual(expect.arrayContaining([api, realtime]));
    expect(readCsp({ supabaseUrl }).get("img-src")).toContain(api);
  });

  it("lets PostHog load its scripts and send events", () => {
    const csp = readCsp();
    expect(csp.get("script-src-elem")).toContain(POSTHOG_ASSETS_HOST);
    expect(csp.get("connect-src")).toEqual(expect.arrayContaining([POSTHOG_API_HOST, POSTHOG_ASSETS_HOST]));
  });

  it.each(["img-src", "connect-src"])("does not open %s to every host in production", (directive) => {
    const sources = readCsp().get(directive);
    for (const wildcard of ["*", "http:", "https:"]) expect(sources).not.toContain(wildcard);
  });
});
