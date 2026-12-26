import { describe, expect, it } from "vitest";

import { invitePath, readInviteToken, resolveNextPath } from "./paths";

describe("readInviteToken", () => {
  it("reads the token back from an invite address, and from nothing else", () => {
    expect(readInviteToken(invitePath("token-1"))).toBe("token-1");
    expect(readInviteToken("/p/plan-1")).toBeNull();
    expect(readInviteToken("/invite/token-1/more")).toBeNull();
    expect(readInviteToken(null)).toBeNull();
  });
});

describe("resolveNextPath", () => {
  it.each(["/p/plan-1", "/p/plan-1?mode=map", "/u/andre#trips"])(
    "accepts local destination %s",
    (destination) => {
      expect(resolveNextPath(destination)).toBe(destination);
    }
  );

  it.each([
    "https://evil.example/path",
    "//evil.example/path",
    "///evil.example/path",
    "/\\evil.example/path",
    "\\evil.example/path",
    "/..//evil.example/path",
    "/.//evil.example/path",
    "/p/..//evil.example/path",
  ])("rejects cross-origin destination %s", (destination) => {
    expect(resolveNextPath(destination)).toBeNull();
  });

  it.each([undefined, null, 42, "plan-1", "https://"])("rejects invalid destination %s", (destination) => {
    expect(resolveNextPath(destination)).toBeNull();
  });
});
