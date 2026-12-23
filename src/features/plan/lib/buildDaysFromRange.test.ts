import { afterEach, describe, expect, it, vi } from "vitest";

import { buildDaysFromRange } from "./buildDaysFromRange";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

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
  ])("plans three days from today for the range %s to %s", (start, end) => {
    vi.useFakeTimers({ now: new Date(2026, 8, 29, 23) });
    expect(buildDaysFromRange(start, end).map(({ id }) => id)).toEqual([
      "2026-09-29",
      "2026-09-30",
      "2026-10-01",
    ]);
  });
});
