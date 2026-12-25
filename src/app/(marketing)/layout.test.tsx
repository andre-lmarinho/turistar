import { afterEach, expect, it, vi } from "vitest";
import MarketingLayout from "./layout";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/modules/marketing/components/Navbar/Navbar", () => ({ Navbar: () => null }));
vi.mock("@/modules/marketing/components/Footer", () => ({ Footer: () => null }));

afterEach(() => vi.unstubAllEnvs());

it("hides the legal pages of turistar.me on a self-hosted instance", () => {
  vi.stubEnv("OFFICIAL_INSTANCE", undefined);
  expect(() => MarketingLayout({ children: null })).toThrow("not found");
});

it("shows the legal pages on turistar.me", () => {
  vi.stubEnv("OFFICIAL_INSTANCE", "true");
  expect(() => MarketingLayout({ children: null })).not.toThrow();
});
