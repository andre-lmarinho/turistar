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
  imageUrl: z.string().optional(),
  budget: z.number().optional(),
  category: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  placeId: z.string().optional(),
});

export type Activity = z.infer<typeof ActivitySchema>;

export const DayPlanSchema = z.object({
  /** ISO date string (YYYY-MM-DD) */
  id: z.string(),
  /** Human-readable label, e.g. "Mon, 05 Jul" */
  label: z.string(),
  position: z.string().optional(),
  activities: z.array(ActivitySchema),
});

export type DayPlan = z.infer<typeof DayPlanSchema>;
