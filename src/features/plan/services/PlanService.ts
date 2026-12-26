import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { discardTripPhotos } from "@/features/activity/services/tripPhotos";
import type { Viewer } from "@/features/auth/lib/session";
import { BudgetRepository } from "@/features/budget/repositories/BudgetRepository";
import { isDemoUser } from "@/features/demo/lib/demo";
import { EventsRepository } from "@/features/events/repositories/EventsRepository";
import { fetchPlaceDetails } from "@/features/search/services/fetchPlaceDetails";
import { ApplicationError } from "@/lib/errors";
import { isUuid } from "@/lib/uuid";
import { createSupabaseServiceRoleClient } from "@/supabase/serviceRole";
import type { Database } from "@/supabase/types";

import { buildDaysFromRange } from "../lib/buildDaysFromRange";
import { displayTitle } from "../lib/displayTitle";
import { PlanRepository } from "../repositories/PlanRepository";
import type { NewTrip, PlannerExperience, TripChanges, UserDestination, UserPlannerSummary } from "../types";

export class PlanService {
  constructor(
    private readonly repo: PlanRepository,
    private readonly budgetRepo: BudgetRepository,
    private readonly eventsRepo: EventsRepository,
    private readonly viewer: Viewer
  ) {}

  /** Opens a planner by its ID or by its public slug. */
  async getPlannerExperience(identifier: string): Promise<PlannerExperience> {
    const { plan, isOwner, isAdmin } = await this.requireAccess(identifier);
    const [snapshot, initialEntries] = await Promise.all([
      this.eventsRepo.fetchSnapshot(plan.id),
      this.budgetRepo.fetchEntries(plan.id),
    ]);

    const isDemo = isDemoUser(this.viewer.email);
    return {
      planId: plan.id,
      title: displayTitle(plan),
      destination: plan.destination ?? "",
      description: plan.description,
      currency: plan.currency,
      coordinates:
        plan.latitude !== null && plan.longitude !== null
          ? { lat: plan.latitude, lng: plan.longitude }
          : null,
      viewerUserId: this.viewer.id,
      isDemo,
      isOwner,
      // Every visitor of the demo is the same account, so nobody there decides who is in the trip.
      canManageMembers: isAdmin && !isDemo,
      initialItinerary: {
        days: snapshot.days.length > 0 ? snapshot.days : buildDaysFromRange(plan.startDate, plan.endDate),
        ideas: snapshot.ideas,
        version: snapshot.version,
      },
      initialEntries,
      loadedAt: new Date().toISOString(),
    };
  }

  async getUserDashboard(): Promise<{ plans: UserPlannerSummary[]; destinations: UserDestination[] }> {
    const summaries = (await this.repo.fetchPlanSummaries()).map((summary) => ({
      ...summary,
      title: displayTitle(summary),
    }));

    return {
      // Cards show the latest 50 plans; the map includes the full travel history.
      plans: summaries.slice(0, 50).map(({ id, title, destination, startDate, endDate, coverImage }) => ({
        id,
        title,
        destination,
        startDate,
        endDate,
        coverImage,
      })),
      destinations: summaries
        .filter(({ destination }) => destination?.trim())
        .map(({ id, title, country, activityCount }) => ({
          planId: id,
          planTitle: title,
          country,
          activityCount,
        })),
    };
  }

  async createPlan(trip: NewTrip, currency: string): Promise<{ planId: string }> {
    if (trip.startDate > trip.endDate) {
      throw new ApplicationError("BAD_REQUEST", "createPlan: start date must be on or before end date.");
    }

    const { placeId } = trip.destination;
    const place = placeId
      ? await fetchPlaceDetails(placeId).catch((error: unknown) => {
          console.error("Failed to fetch cover image", { placeId, error });
          return null;
        })
      : null;

    return { planId: await this.repo.createPlan(this.viewer.id, trip, currency, place?.imageUrl) };
  }

  async updatePlan(planId: string, changes: TripChanges): Promise<void> {
    const { plan } = await this.requireAccess(planId);
    await this.repo.updatePlan(plan.id, changes);
  }

  async deletePlan(planId: string): Promise<void> {
    const { plan, isOwner } = await this.requireAccess(planId);
    if (!isOwner) throw new ApplicationError("FORBIDDEN", "Only the owner can delete this planner.");
    await this.repo.deletePlan(plan.id);
    await discardTripPhotos(createSupabaseServiceRoleClient(), plan.id);
  }

  private async requireAccess(identifier: string) {
    const plan = await this.repo.fetchPlan(isUuid(identifier) ? "id" : "public_slug", identifier);
    if (!plan) throw new ApplicationError("NOT_FOUND", "Planner not found.", { cause: { identifier } });

    const isOwner = plan.ownerId === this.viewer.id;
    const member = plan.members.find(({ userId }) => userId === this.viewer.id);
    if (!isOwner && !member) {
      throw new ApplicationError("FORBIDDEN", "You don't have access to this planner.");
    }

    return { plan, isOwner, isAdmin: isOwner || member?.tier === "admin" };
  }
}

export function createPlanService(client: SupabaseClient<Database>, viewer: Viewer): PlanService {
  return new PlanService(
    new PlanRepository(client),
    new BudgetRepository(client),
    new EventsRepository(client),
    viewer
  );
}
