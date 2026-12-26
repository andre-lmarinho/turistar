import { renderHook, waitFor } from "@testing-library/react";
import { createTRPCWrapper, mockTRPC } from "@tests/utils/trpc";
import { expect, it, vi } from "vitest";

import type { Activity } from "@/features/activity/types";
import { useVoting } from "./useVoting";

const ideas: Activity[] = [
  { id: "park", title: "Park" },
  { id: "museum", title: "Museum", votes: { ana: true, bia: false, gone: true } },
  { id: "tower", title: "Tower", votes: { ana: true, bia: true } },
  { id: "beach", title: "Beach", votes: { gone: true } },
];

function renderVoting(names: string[], enabled = true) {
  const get = vi.fn(async () => ({
    ownerId: "ana",
    inviteToken: null,
    members: names.map((userId) => ({ userId, tier: "member", displayName: userId, photoUrl: null })),
  }));
  mockTRPC({ "viewer.members.get": get });
  const updateActivity = vi.fn();
  const { result } = renderHook(
    () => useVoting({ planId: "plan-1", viewerId: "bia", ideas, updateActivity, enabled }),
    { wrapper: createTRPCWrapper().wrapper }
  );
  return { get, result, updateActivity };
}

it("puts the most voted first, keeps the order of a tie, and ignores who left the trip", async () => {
  const { result, updateActivity } = renderVoting(["ana", "bia"]);
  await waitFor(() => expect(result.current.voting).toBeDefined());
  expect(result.current.ideas.map(({ id }) => id)).toEqual(["tower", "museum", "park", "beach"]);
  expect(result.current.voting?.votersOf(ideas[1]).map(({ userId }) => userId)).toEqual(["ana"]);

  result.current.voting?.onVote("park", true);
  expect(updateActivity).toHaveBeenCalledExactlyOnceWith("park", { votes: { bia: true } });
});

it("has no voting for a person planning alone, or in the demo", async () => {
  const alone = renderVoting(["ana"]);
  await waitFor(() => expect(alone.get).toHaveBeenCalled());
  expect(alone.result.current).toEqual({ ideas });

  const demo = renderVoting(["ana", "bia"], false);
  expect(demo.result.current).toEqual({ ideas });
  expect(demo.get).not.toHaveBeenCalled();
});
