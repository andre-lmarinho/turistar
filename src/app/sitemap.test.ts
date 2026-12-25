import { afterEach, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

afterEach(() => vi.unstubAllEnvs());

it.each([
  ["turistar.me", "true", ["/", "/privacy", "/terms"]],
  ["a self-hosted instance", undefined, ["/"]],
])("lists the public pages of %s", (_name, official, paths) => {
  vi.stubEnv("OFFICIAL_INSTANCE", official);
  expect(sitemap().map(({ url }) => new URL(url).pathname)).toEqual(paths);
});
