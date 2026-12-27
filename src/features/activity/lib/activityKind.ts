import type { Activity } from "../types";

/** A place to sleep, a way to get somewhere, or anything else that people do on a trip. */
export const ACTIVITY_KINDS = ["activity", "stay", "transport"] as const;

export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export function activityKind({
  transport,
  nights,
}: {
  transport?: Activity["transport"] | "";
  nights?: number | string;
}): ActivityKind {
  if (transport) return "transport";
  return nights ? "stay" : "activity";
}
