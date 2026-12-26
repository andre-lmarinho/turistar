import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createTRPCWrapper, mockTRPC } from "@tests/utils/trpc";
import { expect, it, vi } from "vitest";

import { TripMembers } from "./TripMembers";

function renderMembers(names: string[]) {
  const get = vi.fn(async () => ({
    ownerId: names[0],
    inviteToken: null,
    members: names.map((name) => ({ userId: name, tier: "member", displayName: name })),
  }));
  mockTRPC({ "viewer.members.get": get });
  const onOpen = vi.fn();
  render(<TripMembers planId="plan-1" onOpen={onOpen} />, { wrapper: createTRPCWrapper().wrapper });
  return { get, onOpen };
}

it("shows three people, counts the others, and opens the list", async () => {
  const { onOpen } = renderMembers(["Ana", "Bia", "Caio", "Duda", "Edu"]);
  const group = await screen.findByRole("button", { name: "In this trip: Ana, Bia, Caio, Duda, Edu" });
  expect(group).toHaveTextContent("ABC+2");
  fireEvent.click(group);
  expect(onOpen).toHaveBeenCalledOnce();
});

it("shows nothing to a person planning alone", async () => {
  const { get } = renderMembers(["Ana"]);
  await waitFor(() => expect(get).toHaveBeenCalled());
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
