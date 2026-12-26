import { isToday } from "date-fns";
import { useFormatter, useTranslations } from "next-intl";

import { CloudOff } from "@/ui/components/display";

interface OfflineNoticeProps {
  /** When the server last confirmed the itinerary. */
  syncedAt: number;
  hasPendingChanges: boolean;
}

export function OfflineNotice({ syncedAt, hasPendingChanges }: OfflineNoticeProps) {
  const t = useTranslations();
  const format = useFormatter();
  const time = format.dateTime(syncedAt, {
    ...(!isToday(syncedAt) && { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
    // The app formats dates in the time zone of the server unless it gets another one.
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

  return (
    <output className="flex items-start gap-2 px-5 pb-2 text-sm text-muted-foreground md:px-7">
      <CloudOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 text-pretty">
        {t("offlineUpdated", { time })} {hasPendingChanges ? t("offlinePending") : null}
      </span>
    </output>
  );
}
