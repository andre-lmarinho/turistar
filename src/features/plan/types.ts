import { z } from "zod";

import type { Entry } from "@/features/budget/types";
import type { Snapshot } from "@/features/events/types";
import type { Coordinates } from "@/lib/coordinates";

export const MAX_DESCRIPTION_LENGTH = 5000;

const TitleSchema = z.string().trim().min(1);

const DestinationSchema = z.object({
  name: z.string().trim().min(1).max(500),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  country: z.string().trim().optional(),
});

export const NewTripSchema = z.object({
  title: TitleSchema,
  destination: DestinationSchema.extend({ placeId: z.string().trim().optional() }),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
});

export type NewTrip = z.infer<typeof NewTripSchema>;

export const TripChangesSchema = z
  .object({
    title: TitleSchema.optional(),
    description: z.string().trim().max(MAX_DESCRIPTION_LENGTH).nullable().optional(),
    destination: DestinationSchema.optional(),
    /** An ISO 4217 code. */
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .optional(),
  })
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), {
    message: "At least one plan field must be provided.",
  });

export type TripChanges = z.infer<typeof TripChangesSchema>;

export type UserPlannerSummary = {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  coverImage: string | null;
};

/** The part of a trip that the travel map counts. */
export type UserDestination = {
  planId: string;
  planTitle: string;
  country: string | null;
  activityCount: number;
};

export type TripRange = { from: Date; to: Date };

/** What the settings of a trip show and change, besides its dates. */
export type TripSettings = Pick<
  PlannerExperience,
  "planId" | "title" | "destination" | "description" | "currency" | "isOwner"
>;

export type PlannerExperience = {
  planId: string;
  title: string;
  destination: string;
  description: string | null;
  currency: string;
  coordinates: Coordinates | null;
  viewerUserId: string;
  isDemo: boolean;
  isOwner: boolean;
  canManageMembers: boolean;
  initialItinerary: Snapshot;
  initialEntries: Entry[];
  /** An ISO date. The page can be a copy that the device kept, so it tells its age. */
  loadedAt: string;
};
