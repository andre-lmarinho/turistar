import type { Activity } from "../types";

/** Where a transport goes: "São Paulo → Rome". It is also its title until someone writes another one. */
export function routeOf({
  address = "",
  destination = "",
}: Pick<Activity, "address" | "destination">): string {
  const from = address.trim();
  const to = destination.trim();
  return from || to ? `${from} → ${to}`.trim() : "";
}
