import { z } from "zod";

import { ActivitySchema, DayPlanSchema, type Itinerary } from "@/features/activity/types";

/**
 * Every change a plan can go through. `validate_plan_event_payload` in the database checks the same
 * shapes, so a change here needs a migration there. A day ID of an activity can also be `IDEAS_ID`.
 */
export const PlanOperationSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("activity.created"),
    payload: z.object({ dayId: z.string(), activity: ActivitySchema, position: z.string() }),
  }),
  z.object({
    type: z.literal("activity.updated"),
    payload: z.object({
      activityId: z.string(),
      // JSON drops undefined, so null is what clears coordinates.
      patch: ActivitySchema.partial().extend({
        latitude: z.number().nullish(),
        longitude: z.number().nullish(),
      }),
    }),
  }),
  z.object({
    type: z.literal("activity.deleted"),
    payload: z.object({ activityId: z.string() }),
  }),
  z.object({
    type: z.literal("activity.moved"),
    payload: z.object({
      activityId: z.string(),
      fromDayId: z.string(),
      toDayId: z.string(),
      position: z.string(),
    }),
  }),
  z.object({
    type: z.literal("day.created"),
    payload: z.object({ day: DayPlanSchema.extend({ position: z.string() }) }),
  }),
  z.object({
    type: z.literal("day.updated"),
    payload: z.object({ dayId: z.string(), patch: z.strictObject({ label: z.string().optional() }) }),
  }),
  z.object({
    type: z.literal("day.removed"),
    payload: z.object({ dayId: z.string(), moveRemainingTo: z.string().optional() }),
  }),
  z.object({
    type: z.literal("day.reordered"),
    payload: z.object({ dayId: z.string(), position: z.string() }),
  }),
]);

export type PlanOperation = z.infer<typeof PlanOperationSchema>;

/** An operation as the browser sends it. The ID lets the browser recognize it when it comes back. */
export const EventInsertSchema = z.object({ id: z.string().min(1) }).and(PlanOperationSchema);

export type EventInsert = z.infer<typeof EventInsertSchema>;

/** An operation the database accepted, at its place in the plan's history. */
export type EventRecord = EventInsert & { version: number };

/** The itinerary after every event up to `version`. */
export type Snapshot = Itinerary & { version: number };
