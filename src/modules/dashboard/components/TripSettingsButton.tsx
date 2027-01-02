"use client";

import { useQueryClient } from "@tanstack/react-query";
import { parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useChangeTripDates } from "@/features/events/hooks/useChangeTripDates";
import type { TripSettings, UserPlannerSummary } from "@/features/plan/types";
import { TripSettingsDialog } from "@/modules/shell/components/TripSettingsDialog";
import { useTRPC } from "@/trpc/client";
import { IconButton } from "@/ui/components/button";
import { toast } from "@/ui/components/overlays";

type TripSettingsButtonProps = {
  plan: Pick<UserPlannerSummary, "id" | "destination" | "startDate" | "endDate">;
  className?: string;
};

/** Changes a trip without opening it. Place it beside the link of the card, because a link cannot hold a button. */
export function TripSettingsButton({ plan, className }: TripSettingsButtonProps) {
  const { id: planId, destination, startDate, endDate } = plan;
  const t = useTranslations();
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const changeTripDates = useChangeTripDates(planId);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<TripSettings | null>(null);

  async function open() {
    setLoading(true);
    try {
      setSettings(
        await queryClient.fetchQuery(trpc.viewer.plan.settings.queryOptions({ planId }, { staleTime: 0 }))
      );
    } catch {
      toast.error(t("tripSettingsLoadFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <IconButton
        icon="Settings"
        label={t("tripSettingsFor", { destination })}
        tooltip={t("tripSettings")}
        aria-haspopup="dialog"
        loading={loading}
        onClick={open}
        className={className}
      />
      {settings ? (
        <TripSettingsDialog
          trip={settings}
          range={{ from: parseISO(startDate), to: parseISO(endDate) }}
          onRangeChange={async (range) => {
            try {
              await changeTripDates(range);
            } catch {
              return false;
            }
            router.refresh();
            return true;
          }}
          onSaved={() => router.refresh()}
          onDeleted={() => {
            setSettings(null);
            router.refresh();
          }}
          onClose={() => setSettings(null)}
        />
      ) : null}
    </>
  );
}
