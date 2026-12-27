"use client";

import { routeOf } from "@/features/activity/lib/route";
import { getActivityEndTime } from "@/features/activity/lib/schedule";
import type { Activity } from "@/features/activity/types";
import { PlacePhoto } from "@/features/search/components/PlacePhoto";
import { cn } from "@/ui/utils/cn";
import { activityImage } from "../lib/activityImage";
import { TRANSPORT_ICONS } from "../lib/transportKinds";

/** What a list shows of an activity, in the planner and in an invite. */
export function ActivityContent({
  activity,
  label,
  past = false,
}: {
  activity: Activity;
  label?: string;
  past?: boolean;
}) {
  const { title, startTime, duration, address, transport } = activity;
  const route = transport && routeOf(activity);
  // The title of a transport is its route until someone writes another one.
  const where = route === title ? undefined : (route ?? address);
  const endTime = startTime && duration ? getActivityEndTime(startTime, String(duration)) : "";
  const time = endTime ? `${startTime}–${endTime}` : startTime;

  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 items-center gap-3",
        past && "text-muted-foreground [&_img]:opacity-50"
      )}>
      <PlacePhoto {...activityImage(activity)} icon={transport && TRANSPORT_ICONS[transport]} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {label && <span className="text-xs font-semibold">{label}</span>}
        <span className="line-clamp-2 text-sm/5 font-medium" title={title}>
          {title}
        </span>
        {(where || time) && (
          <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            {time && (
              <span className={cn("shrink-0 font-medium tabular-nums", !past && "text-foreground")}>
                {time}
              </span>
            )}
            {where && (
              <span className="min-w-0 truncate" title={where}>
                {where}
              </span>
            )}
          </span>
        )}
      </span>
    </span>
  );
}
