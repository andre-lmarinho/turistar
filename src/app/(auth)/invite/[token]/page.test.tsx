import { render, screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";

import messages from "@/i18n/locales/en.json";

import InvitePage, { generateMetadata } from "./page";

const mocks = vi.hoisted(() => ({ getInvite: vi.fn(), getViewer: vi.fn() }));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => createTranslator({ locale: "en", messages }),
}));
vi.mock("@/features/auth/lib/session", () => ({ getViewer: mocks.getViewer }));
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: () => ({}) }));
vi.mock("@/features/members/services/MembersService", () => ({
  createMembersService: () => ({ getInvite: mocks.getInvite }),
}));
vi.mock("@/modules/auth/components/AccessShell", () => ({
  AccessShell: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/modules/planner/invite-view", () => ({
  InviteView: ({ account }: { account: string }) => <p>account: {account}</p>,
}));

const props = { params: Promise.resolve({ token: "token-1" }) };
const invite = { joinedPlanId: null, title: "Rome", inviterName: "Marina", coverImage: null };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getInvite.mockResolvedValue(invite);
  mocks.getViewer.mockResolvedValue(null);
});

it.each([
  ["none", null],
  ["demo", { id: "user-1", email: "demo@turistar.me" }],
  ["own", { id: "user-1", email: "leo@example.test" }],
])("shows the trip to a visitor with this account: %s", async (account, viewer) => {
  mocks.getViewer.mockResolvedValue(viewer);
  render(await InvitePage(props));
  expect(screen.getByText(`account: ${account}`)).toBeInTheDocument();
});

it("sends a member to the trip", async () => {
  mocks.getInvite.mockResolvedValue({ ...invite, joinedPlanId: "plan-1" });
  await expect(InvitePage(props)).rejects.toThrow("redirect to /p/plan-1");
});

it("says that a link no longer works, also in the chat preview", async () => {
  mocks.getInvite.mockResolvedValue(null);
  render(await InvitePage(props));
  expect(screen.getByRole("heading", { name: "This invite no longer works" })).toBeInTheDocument();
  await expect(generateMetadata(props)).resolves.toMatchObject({ title: "This invite no longer works" });
});

it("names the trip and who invites in the chat preview, and stays out of search engines", async () => {
  await expect(generateMetadata(props)).resolves.toMatchObject({
    robots: { index: false, follow: false },
    openGraph: { title: "Join the trip: Rome", description: expect.stringMatching(/^Marina invited you/) },
  });
});
