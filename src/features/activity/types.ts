import { z } from "zod";

export const ActivitySchema = z.object({
  id: z.string(),
  title: z.string(),
  /** Gap ordering position; see lib/gapOrdering.ts. */
  position: z.string().optional(),
  description: z.string().optional(),
  address: z.string().optional(),
  duration: z.number().optional(),
  startTime: z.string().optional(),
  /** The photo that came with the place. */
  imageUrl: z.string().optional(),
  /** The path of a photo that someone added. It shows instead of `imageUrl`. Empty after its removal. */
  photo: z.string().optional(),
  budget: z.number().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  /** Whether each person, by user ID, wants this. An update changes only the people it names. */
  votes: z.record(z.string(), z.boolean()).optional(),
  /** Only a stay has nights. The first one is the night of the day it is in, and `startTime` is its check-in. */
  nights: z.number().optional(),
  checkOutTime: z.string().optional(),
  bookingCode: z.string().optional(),
});

export type Activity = z.infer<typeof ActivitySchema>;

/** The database reads `id` as a date and counts `activities` in the saved snapshot. */
export const DayPlanSchema = z.object({
  /** ISO date string (YYYY-MM-DD) */
  id: z.string(),
  /** Human-readable label, e.g. "Mon, 05 Jul" */
  label: z.string(),
  position: z.string().optional(),
  activities: z.array(ActivitySchema),
});

export type DayPlan = z.infer<typeof DayPlanSchema>;

/** Everything that a trip plans to do. */
export const ItinerarySchema = z.object({
  days: z.array(DayPlanSchema),
  /** Activities without a day. The database does not read them. A trip that never had one has no list. */
  ideas: z.array(ActivitySchema).default([]),
});

export type Itinerary = z.infer<typeof ItinerarySchema>;

/** Stands where a day ID would be, for the ideas. */
export const IDEAS_ID = "ideas";

/** A list that activities can move between: a day, or the ideas. */
export type ActivityGroup = Pick<DayPlan, "id" | "activities">;
