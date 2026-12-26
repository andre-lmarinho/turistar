import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createTRPCWrapper, mockTRPC } from "@tests/utils/trpc";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PlanInvite } from "@/features/members/types";

import { InviteView } from "./invite-view";

const mocks = vi.hoisted(() => ({ accept: vi.fn(), push: vi.fn(), refresh: vi.fn(), signOut: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/modules/shell/LanguageSelect", () => ({ LanguageSelect: () => null }));
vi.mock("@/supabase/client", () => ({ supabase: { auth: { signOut: mocks.signOut } } }));

const invite: PlanInvite = {
  joinedPlanId: null,
  title: "Rome with friends",
  destination: "Rome",
  startDate: "2026-10-01",
  endDate: "2026-10-02",
  coordinates: null,
  coverImage: null,
  inviterName: "Marina",
  days: [
    { id: "2026-10-01", label: "Day", activities: [] },
    { id: "2026-10-02", label: "Day", activities: [{ id: "a-1", title: "Colosseum" }] },
  ],
};

function renderInvite(account: ComponentProps<typeof InviteView>["account"], data = invite) {
  return render(<InviteView invite={data} token="token-1" account={account} />, {
    wrapper: createTRPCWrapper().wrapper,
  });
}

const join = () => fireEvent.click(screen.getByRole("button", { name: "Join the trip" }));

beforeEach(() => {
  vi.resetAllMocks();
  window.localStorage.clear();
  mocks.accept.mockResolvedValue({ planId: "plan-1" });
  mockTRPC({ "viewer.members.acceptInvite": mocks.accept });
});

describe("InviteView", () => {
  it("shows who invited, and only the days that have a plan", () => {
    renderInvite("none");
    expect(screen.getByText("Marina invited you to")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Rome with friends" })).toBeInTheDocument();
    expect(screen.getByText("Colosseum")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "Fri, Oct 2" })).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("joins only when a signed-in person asks", async () => {
    renderInvite("own");
    expect(mocks.accept).not.toHaveBeenCalled();
    join();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/p/plan-1?joined=1"));
    expect(mocks.accept).toHaveBeenCalledWith({ token: "token-1" });
  });

  it("finishes joining after the signup, without a second tap", async () => {
    const visit = renderInvite("none");
    join();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/?next=%2Finvite%2Ftoken-1"));
    expect(mocks.accept).not.toHaveBeenCalled();
    visit.unmount();

    renderInvite("own");
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/p/plan-1?joined=1"));
    expect(mocks.accept).toHaveBeenCalledOnce();
  });

  it("leaves the shared demo account before the signup", async () => {
    renderInvite("demo");
    join();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/?next=%2Finvite%2Ftoken-1"));
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it("checks the invite again and lets the person retry after a failure", async () => {
    mocks.accept.mockRejectedValueOnce(new Error("offline"));
    renderInvite("own");
    join();
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not add you to the trip.");
    expect(mocks.refresh).toHaveBeenCalledOnce();
    join();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/p/plan-1?joined=1"));
  });
});
