import { describe, expect, it } from "vitest";
import { resolveSiteUrl } from "./siteUrl";

describe("resolveSiteUrl", () => {
  it.each(["https://trips.example.com", "https://trips.example.com/"])("reads %s as an origin", (value) => {
    expect(resolveSiteUrl(value, true)).toBe("https://trips.example.com");
  });

  it("lets a production build run on this machine", () => {
    expect(resolveSiteUrl("http://localhost:3000", true)).toBe("http://localhost:3000");
  });

  it("falls back to localhost only outside production", () => {
    expect(resolveSiteUrl("", false)).toMatch(/^http:\/\/localhost:/);
    expect(() => resolveSiteUrl("", true)).toThrow("required");
  });

  it.each([
    "trips.example.com",
    "https://trips.example.com/app",
    "https://trips.example.com/?a=1",
    "https://user@trips.example.com",
    "javascript:alert(1)",
    "http://trips.example.com",
  ])("rejects %s in production", (value) => {
    expect(() => resolveSiteUrl(value, true)).toThrow("NEXT_PUBLIC_SITE_URL must");
  });
});
