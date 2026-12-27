import { beforeEach, describe, expect, it, vi } from "vitest";

import { discardTripPhotos } from "@/features/activity/services/tripPhotos";
import type { BudgetRepository } from "@/features/budget/repositories/BudgetRepository";
import { DEMO_EMAIL } from "@/features/demo/lib/demo";
import type { EventsRepository } from "@/features/events/repositories/EventsRepository";
import { fetchPlaceDetails } from "@/features/search/services/fetchPlaceDetails";

import type { PlanRepository } from "../repositories/PlanRepository";
import { PlanService } from "./PlanService";

vi.mock("@/features/activity/services/tripPhotos", () => ({ discardTripPhotos: vi.fn() }));
vi.mock("@/supabase/serviceRole", () => ({ createSupabaseServiceRoleClient: () => "admin client" }));
vi.mock("@/features/search/services/fetchPlaceDetails", () => ({ fetchPlaceDetails: vi.fn() }));

const PLAN_ID = "123e4567-e89b-42d3-a456-426614174000";
const plan = {
  id: PLAN_ID,
  ownerId: "owner",
  title: "Trip",
  destination: "Rome",
  description: null,
  currency: "BRL",
  startDate: "2026-09-10",
  endDate: "2026-09-11",
  latitude: 0,
  longitude: 0,
  members: [
    { userId: "admin", tier: "admin" },
    { userId: "member", tier: "member" },
  ],
};
const repo = {
  fetchPlan: vi.fn(),
  fetchPlanSummaries: vi.fn(),
  createPlan: vi.fn(),
  updatePlan: vi.fn(),
  deletePlan: vi.fn(),
};
const fetchSnapshot = vi.fn();
const fetchEntries = vi.fn();

function serviceFor(userId: string, email: string | null = null) {
  return new PlanService(
    repo as unknown as PlanRepository,
    { fetchEntries } as unknown as BudgetRepository,
    { fetchSnapshot } as unknown as EventsRepository,
    { id: userId, email }
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  repo.fetchPlan.mockResolvedValue(plan);
  repo.createPlan.mockResolvedValue(PLAN_ID);
  fetchSnapshot.mockResolvedValue({ version: 0, days: [], ideas: [] });
  fetchEntries.mockResolvedValue([]);
});

describe("access to a plan", () => {
  it("reports a plan that does not exist", async () => {
    repo.fetchPlan.mockResolvedValue(null);
    await expect(serviceFor("owner").getPlannerExperience("slug")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("refuses everything to a stranger", async () => {
    const service = serviceFor("stranger");
    const forbidden = { code: "FORBIDDEN" };
    await expect(service.getPlannerExperience(PLAN_ID)).rejects.toMatchObject(forbidden);
    await expect(service.updatePlan(PLAN_ID, { title: "Mine" })).rejects.toMatchObject(forbidden);
    await expect(service.deletePlan(PLAN_ID)).rejects.toMatchObject(forbidden);
    expect(repo.updatePlan).not.toHaveBeenCalled();
    expect(repo.deletePlan).not.toHaveBeenCalled();
  });

  it.each([
    ["owner", { isOwner: true, canManageMembers: true }],
    ["admin", { isOwner: false, canManageMembers: true }],
    ["member", { isOwner: false, canManageMembers: false }],
  ])("opens the planner for the %s with matching rights", async (userId, rights) => {
    await expect(serviceFor(userId).getPlannerExperience(PLAN_ID)).resolves.toMatchObject(rights);
  });

  it("lets nobody change who is in a demo trip", async () => {
    await expect(serviceFor("owner", DEMO_EMAIL).getPlannerExperience(PLAN_ID)).resolves.toMatchObject({
      isDemo: true,
      canManageMembers: false,
    });
  });

  it("lets a member rename the plan, and only the owner delete it", async () => {
    await serviceFor("member").updatePlan(PLAN_ID, { title: "New title" });
    expect(repo.updatePlan).toHaveBeenCalledWith(PLAN_ID, { title: "New title" });

    await expect(serviceFor("admin").deletePlan(PLAN_ID)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(repo.deletePlan).not.toHaveBeenCalled();
    await serviceFor("owner").deletePlan(PLAN_ID);
    expect(repo.deletePlan).toHaveBeenCalledWith(PLAN_ID);
    expect(discardTripPhotos).toHaveBeenCalledExactlyOnceWith("admin client", PLAN_ID);
  });

  it("keeps the photos of a plan that could not be deleted", async () => {
    repo.deletePlan.mockRejectedValue(new Error("offline"));
    await expect(serviceFor("owner").deletePlan(PLAN_ID)).rejects.toThrow("offline");
    expect(discardTripPhotos).not.toHaveBeenCalled();
  });
});

describe("getPlannerExperience", () => {
  it.each([
    [PLAN_ID, "id"],
    ["rome-2026", "public_slug"],
  ])("looks up %s by %s", async (identifier, column) => {
    await serviceFor("owner").getPlannerExperience(identifier);
    expect(repo.fetchPlan).toHaveBeenCalledWith(column, identifier);
  });

  it("starts a new plan with its trip dates and keeps coordinates at zero", async () => {
    const experience = await serviceFor("owner").getPlannerExperience(PLAN_ID);
    expect(experience.initialItinerary.days.map(({ id }) => id)).toEqual(["2026-09-10", "2026-09-11"]);
    expect(experience.coordinates).toEqual({ latitude: 0, longitude: 0 });
  });

  it("opens the saved itinerary of a plan that has one", async () => {
    const days = [{ id: "2026-10-01", label: "Day 1", position: "1024", activities: [] }];
    const ideas = [{ id: "idea", title: "Museum" }];
    fetchSnapshot.mockResolvedValue({ version: 3, days, ideas });
    const experience = await serviceFor("owner").getPlannerExperience(PLAN_ID);
    expect(experience.initialItinerary).toEqual({ days, ideas, version: 3 });
  });
});

describe("createPlan", () => {
  const trip = {
    title: "Paris trip",
    destination: { name: "Paris", placeId: "place-123" },
    startDate: "2024-01-10",
    endDate: "2024-01-15",
  };

  it("rejects a reversed date range before it looks up a cover or writes", async () => {
    await expect(
      serviceFor("owner").createPlan({ ...trip, endDate: "2024-01-09" }, "BRL")
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(fetchPlaceDetails).not.toHaveBeenCalled();
    expect(repo.createPlan).not.toHaveBeenCalled();
  });

  it("uses the photo of the destination as the cover", async () => {
    vi.mocked(fetchPlaceDetails).mockResolvedValue({
      address: "Paris, France",
      imageUrl: "https://upload.wikimedia.org/image.jpg",
    });
    await expect(serviceFor("owner").createPlan(trip, "BRL")).resolves.toEqual({ planId: PLAN_ID });
    expect(repo.createPlan).toHaveBeenCalledWith(
      "owner",
      trip,
      "BRL",
      "https://upload.wikimedia.org/image.jpg"
    );
  });

  it("creates the plan without a cover when the lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(fetchPlaceDetails).mockRejectedValue(new Error("provider unavailable"));
    await expect(serviceFor("owner").createPlan(trip, "BRL")).resolves.toEqual({ planId: PLAN_ID });
    expect(repo.createPlan).toHaveBeenCalledWith("owner", trip, "BRL", undefined);
  });
});

describe("getUserDashboard", () => {
  const summary = {
    id: "plan-1",
    title: "Trip",
    destination: "Lisbon",
    country: "PT",
    startDate: "2026-09-01",
    endDate: "2026-09-03",
    coverImage: "https://example.com/cover.jpg",
    activityCount: 0,
  };

  it("limits the cards to 50 without truncating the map", async () => {
    const rows = Array.from({ length: 55 }, (_, index) => ({ ...summary, id: `plan-${index}` }));
    repo.fetchPlanSummaries.mockResolvedValue(rows);
    const { plans, destinations } = await serviceFor("owner").getUserDashboard();
    expect(plans.map(({ id }) => id)).toEqual(rows.slice(0, 50).map(({ id }) => id));
    expect(destinations).toHaveLength(55);
    expect(destinations.at(-1)).toEqual({
      planId: "plan-54",
      planTitle: "Trip",
      country: "PT",
      activityCount: 0,
    });
  });

  it("keeps cards without a destination but leaves them off the map", async () => {
    repo.fetchPlanSummaries.mockResolvedValue([
      { ...summary, destination: null },
      { ...summary, id: "blank", destination: "  " },
    ]);
    const { plans, destinations } = await serviceFor("owner").getUserDashboard();
    expect(plans).toHaveLength(2);
    expect(destinations).toEqual([]);
  });

  it.each([
    [" Trip ", "Lisbon", "Trip"],
    ["  ", "Lisbon", "Lisbon"],
    [null, null, "Untitled plan"],
  ])("names a plan with title %j and destination %j %j", async (title, destination, expected) => {
    repo.fetchPlanSummaries.mockResolvedValue([{ ...summary, title, destination }]);
    const { plans } = await serviceFor("owner").getUserDashboard();
    expect(plans[0].title).toBe(expected);
  });
});
