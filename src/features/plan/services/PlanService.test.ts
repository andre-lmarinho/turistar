import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Viewer } from "@/features/auth/lib/session";
import type { BudgetRepository } from "@/features/budget/repositories/BudgetRepository";
import type { ProfileRepository } from "@/features/profile/repositories/ProfileRepository";
import { fetchGeoapifyPlaceDetails } from "@/features/search/services/GeoapifyService";
import { fetchWikidataImage } from "@/features/search/services/WikidataService";
import type { SnapshotsService } from "@/features/snapshots/services/SnapshotsService";
import type { PlanRepository } from "../repositories/PlanRepository";
import { PlanService } from "./PlanService";

const { fetchProfileSlugByUserId } = vi.hoisted(() => ({ fetchProfileSlugByUserId: vi.fn() }));
vi.mock("@/features/search/services/GeoapifyService", () => ({
  fetchGeoapifyPlaceDetails: vi.fn(),
}));
vi.mock("@/features/search/services/WikidataService", () => ({
  fetchWikidataImage: vi.fn(),
}));

const SLUG = "abc123slug";

// Private plan where the only member is the owner.
const OWNED_PLAN = {
  id: "plan-1",
  ownerId: "owner-1",
  members: [{ userId: "owner-1", tier: "admin" }],
  destinationName: "Rome",
  title: "Trip",
  budget: null,
  startDate: null,
  endDate: null,
};

function makeService(repo: Partial<PlanRepository>, viewer: Viewer | null = { id: "owner-1" }) {
  const budgetRepo = {
    fetchPlanBudgetEntries: vi.fn().mockResolvedValue([]),
  } as unknown as BudgetRepository;
  const profileRepo = { fetchProfileSlugByUserId } as unknown as ProfileRepository;
  const snapshots = {
    fetchSnapshot: vi.fn().mockResolvedValue({ version: 0, days: [], updatedAt: new Date(0).toISOString() }),
  } as unknown as SnapshotsService;
  return new PlanService(repo as PlanRepository, budgetRepo, profileRepo, snapshots, viewer);
}

describe("PlanService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchProfileSlugByUserId).mockResolvedValue(null);
  });

  describe("getPlannerExperience — membership-only access", () => {
    it("throws NOT_FOUND when the plan does not exist", async () => {
      const service = makeService({
        fetchPlanBySlug: vi.fn().mockResolvedValue(null),
      });

      await expect(service.getPlannerExperience({ identifier: SLUG })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it("throws FORBIDDEN for a non-member", async () => {
      const service = makeService(
        { fetchPlanBySlug: vi.fn().mockResolvedValue({ ...OWNED_PLAN, members: [] }) },
        { id: "stranger" }
      );

      await expect(service.getPlannerExperience({ identifier: SLUG })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });
  });

  describe("deletePlan", () => {
    it("throws BAD_REQUEST for an empty id", async () => {
      const service = makeService({}, null);
      await expect(service.deletePlan("   ")).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("throws NOT_FOUND when the plan does not exist", async () => {
      const service = makeService({
        fetchPlanByIdWithMembers: vi.fn().mockResolvedValue(null),
      });

      await expect(service.deletePlan("plan-1")).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("throws FORBIDDEN for a non-owner", async () => {
      const service = makeService(
        { fetchPlanByIdWithMembers: vi.fn().mockResolvedValue(OWNED_PLAN) },
        { id: "other" }
      );

      await expect(service.deletePlan("plan-1")).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("deletes the plan and resolves a redirect to the user's public page", async () => {
      vi.mocked(fetchProfileSlugByUserId).mockResolvedValue("owner-slug");
      const deleteFn = vi.fn().mockResolvedValue(undefined);
      const service = makeService({
        fetchPlanByIdWithMembers: vi.fn().mockResolvedValue(OWNED_PLAN),
        delete: deleteFn,
      });

      await expect(service.deletePlan("plan-1")).resolves.toBe("/u/owner-slug");

      expect(deleteFn).toHaveBeenCalledWith("plan-1");
    });
  });

  describe("member mutations", () => {
    it("throws UNAUTHORIZED for an anonymous update caller without hitting the repo", async () => {
      const service = makeService({}, null);
      await expect(service.update({ planId: "plan-1", title: "New" })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
    });

    it("updates title and metadata through one authorized operation", async () => {
      const update = vi.fn().mockResolvedValue(undefined);
      const updatePlanTitle = vi.fn().mockResolvedValue(undefined);
      const service = makeService({
        fetchPlanByIdWithMembers: vi.fn().mockResolvedValue(OWNED_PLAN),
        update,
        updatePlanTitle,
      });

      await service.update({
        planId: "plan-1",
        title: "New title",
        description: "Travel notes",
      });

      expect(updatePlanTitle).toHaveBeenCalledWith("plan-1", "New title");
      expect(update).toHaveBeenCalledWith({
        planId: "plan-1",
        title: "New title",
        description: "Travel notes",
      });
    });

    it("allows demo users to update title and metadata", async () => {
      const updatePlanTitle = vi.fn().mockResolvedValue(undefined);
      const update = vi.fn().mockResolvedValue(undefined);
      const service = makeService(
        {
          fetchPlanByIdWithMembers: vi.fn().mockResolvedValue(OWNED_PLAN),
          update,
          updatePlanTitle,
        },
        { id: "owner-1", email: "demo@turistar.me" }
      );

      await service.update({ planId: "plan-1", title: "Demo title", description: "Notes" });
      expect(updatePlanTitle).toHaveBeenCalledWith("plan-1", "Demo title");
      expect(update).toHaveBeenCalledWith({
        planId: "plan-1",
        title: "Demo title",
        description: "Notes",
      });
    });
  });

  describe("createUserPlan", () => {
    it("rejects a reversed date range before looking up a cover or writing", async () => {
      const createPlan = vi.fn();
      const service = makeService({ createPlan });

      await expect(
        service.createUserPlan({
          title: "Paris trip",
          destination: { name: "Paris", placeId: "place-123" },
          startDate: "2024-01-15T00:00:00Z",
          endDate: "2024-01-10T00:00:00Z",
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });

      expect(fetchGeoapifyPlaceDetails).not.toHaveBeenCalled();
      expect(createPlan).not.toHaveBeenCalled();
    });

    it("requires a user and delegates to the repo, returning formatted output", async () => {
      const createPlan = vi.fn().mockResolvedValue({ id: "plan-123" });
      const service = makeService({ createPlan });

      const result = await service.createUserPlan({
        title: "Paris trip",
        destination: { name: "Paris", country: "FR" },
        startDate: "2024-01-10T00:00:00Z",
        endDate: "2024-01-15T00:00:00Z",
      });

      expect(result).toEqual({ planId: "plan-123" });
      expect(createPlan).toHaveBeenCalledWith({
        title: "Paris trip",
        destName: "Paris",
        destLat: undefined,
        destLong: undefined,
        destCountry: "FR",
        startDate: "2024-01-10",
        endDate: "2024-01-15",
        userId: "owner-1",
        coverImage: undefined,
      });
    });

    it("creates the plan with its resolved cover image", async () => {
      vi.mocked(fetchGeoapifyPlaceDetails).mockResolvedValue({
        formatted: "Paris, France",
        description: undefined,
        wikidataId: "Q90",
      });
      vi.mocked(fetchWikidataImage).mockResolvedValue("https://wikimedia.org/image.jpg");
      const createPlan = vi.fn().mockResolvedValue({ id: "plan-123" });
      const service = makeService({ createPlan });

      await service.createUserPlan({
        title: "Paris trip",
        destination: { name: "Paris", placeId: "place-123" },
        startDate: "2024-01-10T00:00:00Z",
        endDate: "2024-01-15T00:00:00Z",
      });

      expect(createPlan).toHaveBeenCalledWith(
        expect.objectContaining({ coverImage: "https://wikimedia.org/image.jpg" })
      );
    });

    it("creates the plan without a cover when image lookup fails", async () => {
      const error = new Error("provider unavailable");
      vi.mocked(fetchGeoapifyPlaceDetails).mockRejectedValue(error);
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const createPlan = vi.fn().mockResolvedValue({ id: "plan-123" });
      const service = makeService({ createPlan });

      await service.createUserPlan({
        title: "Paris trip",
        destination: { name: "Paris", placeId: "place-123" },
        startDate: "2024-01-10T00:00:00Z",
        endDate: "2024-01-15T00:00:00Z",
      });

      expect(createPlan).toHaveBeenCalledWith(expect.objectContaining({ coverImage: undefined }));
      expect(consoleSpy).toHaveBeenCalledWith("Failed to fetch cover image metadata", {
        placeId: "place-123",
        error,
      });
      consoleSpy.mockRestore();
    });
  });
});

describe("dashboard projection", () => {
  const summary = {
    id: "plan-1",
    title: "Trip",
    destination: " Lisbon ",
    country: "PT",
    latitude: null,
    longitude: null,
    startDate: null,
    endDate: null,
    updatedAt: null,
    coverImage: null,
    activityCount: 2,
  };

  it("limits cards to 50 without truncating the map, preserving query order", async () => {
    const rows = Array.from({ length: 55 }, (_, i) => ({ ...summary, id: `plan-${i}` }));
    const fetchUserPlanSummaries = vi.fn().mockResolvedValue(rows);
    const result = await makeService({ fetchUserPlanSummaries }).getUserDashboard();
    expect(result.plans.map((p) => p.id)).toEqual(rows.slice(0, 50).map((p) => p.id));
    expect(result.plans[0]).toEqual({
      id: "plan-0",
      title: "Trip",
      destination: " Lisbon ",
      startDate: null,
      endDate: null,
      updatedAt: null,
      coverImage: null,
    });
    expect(result.destinations).toHaveLength(55);
    expect(result.destinations.at(-1)).toEqual({
      planId: "plan-54",
      planTitle: "Trip",
      startDate: null,
      endDate: null,
      name: "Lisbon",
      country: "PT",
      lat: null,
      lng: null,
      activityCount: 2,
    });
    expect(fetchUserPlanSummaries).toHaveBeenCalledOnce();
  });

  it("keeps destination-less cards but excludes them from the map", async () => {
    const fetchUserPlanSummaries = vi.fn().mockResolvedValue([
      { ...summary, destination: null },
      { ...summary, id: "blank", destination: "  " },
    ]);
    const result = await makeService({ fetchUserPlanSummaries }).getUserDashboard();
    expect(result.plans).toHaveLength(2);
    expect(result.destinations).toEqual([]);
  });

  it("returns an empty dashboard when the user has no plans", async () => {
    const fetchUserPlanSummaries = vi.fn().mockResolvedValue([]);
    expect(await makeService({ fetchUserPlanSummaries }).getUserDashboard()).toEqual({
      plans: [],
      destinations: [],
    });
  });

  it.each([
    [null, "Lisbon", "Lisbon", "Untitled trip"],
    [null, null, "Untitled plan", undefined],
    ["  ", "Lisbon", "  ", "Untitled trip"],
    [" Trip ", "Lisbon", " Trip ", "Trip"],
  ])(
    "uses the expected titles for %j and destination %j",
    async (title, destination, cardTitle, mapTitle) => {
      const fetchUserPlanSummaries = vi.fn().mockResolvedValue([{ ...summary, title, destination }]);
      const result = await makeService({ fetchUserPlanSummaries }).getUserDashboard();
      expect(result.plans[0].title).toBe(cardTitle);
      expect(result.destinations[0]?.planTitle).toBe(mapTitle);
    }
  );

  it("preserves dates, coordinates, cover and zero activity counts", async () => {
    const fetchUserPlanSummaries = vi.fn().mockResolvedValue([
      {
        ...summary,
        startDate: "2026-09-01",
        endDate: "2026-09-03",
        updatedAt: "2026-09-01T12:00:00Z",
        coverImage: "https://example.com/cover.jpg",
        latitude: 0,
        longitude: 0,
        activityCount: 0,
      },
    ]);
    const result = await makeService({ fetchUserPlanSummaries }).getUserDashboard();
    expect(result.plans[0]).toMatchObject({
      startDate: "2026-09-01",
      endDate: "2026-09-03",
      updatedAt: "2026-09-01T12:00:00Z",
      coverImage: "https://example.com/cover.jpg",
    });
    expect(result.destinations[0]).toMatchObject({
      startDate: "2026-09-01",
      endDate: "2026-09-03",
      lat: 0,
      lng: 0,
      activityCount: 0,
    });
  });

  it("propagates read failures instead of returning an empty dashboard", async () => {
    const error = new Error("Dashboard unavailable");
    const fetchUserPlanSummaries = vi.fn().mockRejectedValue(error);
    await expect(makeService({ fetchUserPlanSummaries }).getUserDashboard()).rejects.toBe(error);
  });

  it("requires authentication before querying", async () => {
    const fetchUserPlanSummaries = vi.fn();
    await expect(makeService({ fetchUserPlanSummaries }, null).getUserDashboard()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(fetchUserPlanSummaries).not.toHaveBeenCalled();
  });
});
