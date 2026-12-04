import "server-only";

import { isAfter, isValid } from "date-fns";
import type { Viewer } from "@/features/auth/lib/session";
import type { BudgetEntryRow } from "@/features/budget/repositories/BudgetRepository";
import { BudgetRepository } from "@/features/budget/repositories/BudgetRepository";
import type { Entry } from "@/features/budget/types";
import { isDemoUser } from "@/features/demo/lib/demo";
import type { ProfileRepository } from "@/features/profile/repositories/ProfileRepository";
import { fetchGeoapifyPlaceDetails } from "@/features/search/services/GeoapifyService";
import { fetchWikidataImage } from "@/features/search/services/WikidataService";
import type { SnapshotsService } from "@/features/snapshots/services/SnapshotsService";
import { ApplicationError } from "@/lib/errors";
import { isUuid } from "@/lib/uuid";
import { buildDaysFromRange } from "../lib/helpers";
import type {
  PlanMemberRecord,
  PlanRepository,
  UserDestination,
  UserPlannerSummary,
} from "../repositories/PlanRepository";
import type { TripUpdate } from "../types";

interface PlannerDestination {
  name: string;
  latitude?: number;
  longitude?: number;
  country?: string;
  placeId?: string;
}

export interface CreateUserPlanInput {
  title: string;
  destination: PlannerDestination;
  startDate: string;
  endDate: string;
}

export interface CreateUserPlanResult {
  planId: string;
}

export type CreatePlannerPlanResult = CreateUserPlanResult;

export interface PlannerExperience {
  planId: string;
  slug?: string;
  destination: string;
  title?: string;
  coverImage?: string | null;
  description?: string | null;
  coordinates?: { lat: number; lng: number } | null;
  viewerUserId: string | null;
  isDemo: boolean;
  isOwner: boolean;
  canManageMembers: boolean;
  initialDays?: import("@/features/activity/types").DayPlan[];
  initialBudget?: number;
  initialEntries?: Entry[];
}

interface GetPlannerExperienceArgs {
  identifier: string;
  dest?: string;
}

function mapBudgetEntry(entry: BudgetEntryRow): Entry {
  return BudgetRepository.mapEntries([entry])[0];
}

function requireValidDateRange(from: Date, to: Date, operation: string): void {
  if (isValid(from) && isValid(to) && !isAfter(from, to)) return;
  throw new ApplicationError("BAD_REQUEST", `${operation}: start date must be on or before end date.`);
}

export class PlanService {
  constructor(
    private readonly repo: PlanRepository,
    private readonly budgetRepo: BudgetRepository,
    private readonly profileRepo: ProfileRepository,
    private readonly snapshots: SnapshotsService,
    private readonly viewer: Viewer | null = null
  ) {}

  async getPlannerExperience({ identifier, dest }: GetPlannerExperienceArgs): Promise<PlannerExperience> {
    const trimmed = identifier?.trim();
    if (!trimmed) {
      throw new ApplicationError("NOT_FOUND", "Planner not found.");
    }

    const bySlug = !isUuid(trimmed);
    const viewer = this.requireViewer("view a plan");
    const plan = bySlug
      ? await this.repo.fetchPlanBySlug(trimmed)
      : await this.repo.fetchPlanByIdWithMembers(trimmed);
    if (!plan) {
      throw new ApplicationError("NOT_FOUND", "Planner not found.");
    }

    const members: PlanMemberRecord[] = "members" in plan ? (plan.members as PlanMemberRecord[]) : [];
    const isOwner = Boolean(viewer && plan.ownerId && viewer.id === plan.ownerId);
    const memberRow = members.find((member) => member.userId === viewer.id);
    if (!isOwner && !memberRow) {
      throw new ApplicationError("FORBIDDEN", "You don't have access to this planner.");
    }

    const isAdmin = isOwner || memberRow?.tier === "admin";
    const [snapshot, entryRows] = await Promise.all([
      this.snapshots.fetchSnapshot(plan.id),
      this.fetchBudgetEntries(plan.id),
    ]);
    const snapshotDays = snapshot.days;

    return {
      planId: plan.id,
      slug: bySlug ? trimmed : undefined,
      destination: plan.destinationName ?? dest ?? "Destination TBD",
      title: plan.title ?? undefined,
      description: plan.description,
      coverImage: plan.coverImage,
      coordinates:
        plan.latitude != null && plan.longitude != null ? { lat: plan.latitude, lng: plan.longitude } : null,
      viewerUserId: viewer.id,
      isDemo: isDemoUser(viewer?.email),
      isOwner,
      canManageMembers: isAdmin,
      initialDays: snapshotDays.length > 0 ? snapshotDays : buildDaysFromRange(plan.startDate, plan.endDate),
      initialBudget: plan.budget ?? undefined,
      initialEntries: entryRows.length > 0 ? entryRows.map(mapBudgetEntry) : undefined,
    };
  }

  async getUserDashboard(): Promise<{ plans: UserPlannerSummary[]; destinations: UserDestination[] }> {
    this.requireViewer("view dashboard");
    const summaries = await this.repo.fetchUserPlanSummaries();
    // Cards show the latest 50 plans; the map includes the full travel history.
    const plans = summaries.slice(0, 50).map((row) => ({
      id: row.id,
      title: row.title ?? row.destination ?? "Untitled plan",
      destination: row.destination,
      startDate: row.startDate,
      endDate: row.endDate,
      updatedAt: row.updatedAt,
      coverImage: row.coverImage,
    }));
    const destinations = summaries.flatMap((row) => {
      const name = row.destination?.trim();
      return name
        ? [
            {
              planId: row.id,
              planTitle: row.title?.trim() || "Untitled trip",
              startDate: row.startDate,
              endDate: row.endDate,
              name,
              country: row.country,
              lat: row.latitude,
              lng: row.longitude,
              activityCount: row.activityCount,
            },
          ]
        : [];
    });
    return { plans, destinations };
  }

  async update(input: TripUpdate) {
    await this.requireMember(input.planId);

    const hasMetadata = input.destination !== undefined || input.description !== undefined;
    if (input.title !== undefined) await this.repo.updatePlanTitle(input.planId, input.title);
    if (hasMetadata) await this.repo.update(input);
  }

  async createUserPlan(input: CreateUserPlanInput): Promise<CreateUserPlanResult> {
    const user = this.requireViewer("create a plan");
    const { title, destination, startDate, endDate } = input;
    requireValidDateRange(new Date(startDate), new Date(endDate), "createUserPlan");

    const coverImage = destination.placeId
      ? fetchGeoapifyPlaceDetails(destination.placeId)
          .then((details) => (details.wikidataId ? fetchWikidataImage(details.wikidataId) : undefined))
          .catch((error) => {
            console.error("Failed to fetch cover image metadata", {
              placeId: destination.placeId,
              error,
            });
            return undefined;
          })
      : undefined;

    const { id } = await this.repo.createPlan({
      title,
      destName: destination.name,
      destLat: destination.latitude,
      destLong: destination.longitude,
      destCountry: destination.country,
      startDate: startDate.slice(0, 10),
      endDate: endDate.slice(0, 10),
      userId: user.id,
      coverImage: await coverImage,
    });

    return { planId: id };
  }

  async deletePlan(planId: string): Promise<string> {
    const normalizedPlanId = planId.trim();
    if (!normalizedPlanId) {
      throw new ApplicationError("BAD_REQUEST", "deletePlan: missing planId.");
    }

    const user = this.requireViewer("delete a plan");
    const plan = await this.repo.fetchPlanByIdWithMembers(normalizedPlanId);

    if (!plan) {
      throw new ApplicationError(
        "NOT_FOUND",
        `Unable to delete plan: operation=deletePlan planId=${normalizedPlanId} userId=${user.id} reason=not-found`
      );
    }

    const isOwner = plan.ownerId === user.id;
    if (!isOwner) {
      throw new ApplicationError(
        "FORBIDDEN",
        `Unable to delete plan: operation=deletePlan planId=${normalizedPlanId} userId=${user.id} reason=unauthorized`
      );
    }

    await this.repo.delete(normalizedPlanId);

    const redirectTo = await this.resolvePlannerRedirect(user.id);
    return redirectTo;
  }

  private requireViewer(operation: string): Viewer {
    if (this.viewer) return this.viewer;
    throw new ApplicationError("UNAUTHORIZED", `Sign in to ${operation}.`);
  }

  private async resolvePlannerRedirect(userId: string): Promise<string> {
    try {
      const slug = await this.profileRepo.fetchProfileSlugByUserId(userId);
      return slug ? `/u/${slug}` : "/";
    } catch (error) {
      console.error("resolvePlannerRedirect failed", {
        userId,
        message: error instanceof Error ? error.message : "Unknown error",
      });
      return "/";
    }
  }

  private async requireMember(planId: string): Promise<void> {
    const user = this.requireViewer("modify a plan");

    const plan = await this.repo.fetchPlanByIdWithMembers(planId);
    if (!plan) {
      throw new ApplicationError("NOT_FOUND", `Plan [${planId}] not found`);
    }
    const isOwner = Boolean(plan.ownerId && user.id === plan.ownerId);
    const isMember = plan.members.some((m) => m.userId === user.id);
    if (!isOwner && !isMember) {
      throw new ApplicationError("FORBIDDEN", "You don't have access to this planner.");
    }
  }

  private async fetchBudgetEntries(planId: string): Promise<BudgetEntryRow[]> {
    return this.budgetRepo.fetchPlanBudgetEntries(planId);
  }
}
