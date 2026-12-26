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
