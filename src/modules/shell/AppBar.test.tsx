import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { DEMO_EMAIL } from "@/features/demo/lib/demo";

import { AppBar } from "./AppBar";

const mocks = vi.hoisted(() => ({ getViewer: vi.fn(), fetchProfile: vi.fn() }));
vi.mock("@/features/auth/lib/session", () => ({ getViewer: mocks.getViewer }));
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: () => ({}) }));
vi.mock("@/features/profile/repositories/ProfileRepository", () => ({
  ProfileRepository: class {
    fetchProfile = mocks.fetchProfile;
  },
}));
vi.mock("./AvatarMenu", () => ({
  AvatarMenu: ({ displayName }: { displayName: string | null }) => <div>{displayName}</div>,
}));

beforeEach(() => vi.resetAllMocks());

it("renders nothing for a signed-out visitor", async () => {
  mocks.getViewer.mockResolvedValue(null);
  expect(await AppBar()).toBeNull();
});

it("links a signed-in visitor to their dashboard", async () => {
  mocks.getViewer.mockResolvedValue({ id: "user-1", email: "user@example.test" });
  mocks.fetchProfile.mockResolvedValue({ slug: "andre", displayName: "André" });
  render(await AppBar());
  expect(screen.getByText("André")).toBeInTheDocument();
  expect(screen.getByRole("link")).toHaveAttribute("href", "/u/andre");
});

it.each([
  ["warns a demo visitor that changes are reset", DEMO_EMAIL, 1],
  ["does not show the demo guide to other accounts", "user@example.test", 0],
])("%s", async (_name, email, guides) => {
  mocks.getViewer.mockResolvedValue({ id: "user-1", email });
  mocks.fetchProfile.mockResolvedValue({ slug: "andre", displayName: "André" });
  render(await AppBar());
  expect(screen.queryAllByRole("button", { name: "Got it" })).toHaveLength(guides);
});
