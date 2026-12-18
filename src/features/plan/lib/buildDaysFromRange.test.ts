import { afterEach, describe, expect, it, vi } from "vitest";

import { buildDaysFromRange } from "./buildDaysFromRange";

afterEach(() => vi.unstubAllEnvs());

describe("buildDaysFromRange", () => {
  it.each(["America/Sao_Paulo", "UTC", "Europe/Berlin"])(
    "keeps the stored calendar days on a server in %s",
    (timeZone) => {
      vi.stubEnv("TZ", timeZone);

      expect(buildDaysFromRange("2026-12-16", "2026-12-18")).toEqual([
        { id: "2026-12-16", label: "Wed, 16 Dec", activities: [] },
        { id: "2026-12-17", label: "Thu, 17 Dec", activities: [] },
        { id: "2026-12-18", label: "Fri, 18 Dec", activities: [] },
      ]);
    }
  );

  it.each([
    [null, "2026-12-18"],
    ["2026-12-16", null],
    ["invalid", "2026-12-18"],
    ["2026-12-18", "2026-12-16"],
  ])("returns no days for the range %s to %s", (start, end) => {
    expect(buildDaysFromRange(start, end)).toBeUndefined();
  });
});
