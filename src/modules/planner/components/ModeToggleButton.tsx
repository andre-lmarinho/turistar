"use client";

import { useTranslations } from "next-intl";
import type { LucideIcon } from "@/ui/components/icon";
import { Calendar, DollarSign, List, Map as MapIcon } from "@/ui/components/icon";

export const modeOrder = ["overview", "kanban", "map", "budget"] as const;
export type PlannerMode = (typeof modeOrder)[number];

const MODE_CONFIG = {
  overview: { labelKey: "itinerary", icon: Calendar },
  kanban: { labelKey: "modeBoard", icon: List },
  map: { labelKey: "modeMap", icon: MapIcon },
  budget: { labelKey: "modeBudget", icon: DollarSign },
} as const satisfies Record<PlannerMode, { labelKey: string; icon: LucideIcon }>;

interface ModeToggleButtonProps {
  value: PlannerMode;
  onChange: (mode: PlannerMode) => void;
  modes?: readonly PlannerMode[];
}

export function ModeToggleButton({ value, onChange, modes = modeOrder }: ModeToggleButtonProps) {
  const t = useTranslations();
  return (
    <nav aria-label={t("plannerViews")} className="flex gap-1 md:border-s md:ps-3">
      {modes.map((mode) => {
        const { icon: Icon, labelKey } = MODE_CONFIG[mode];
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={value === mode}
            data-testid={`planner-mode-${mode}`}
            onClick={() => onChange(mode)}
            className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground md:flex-row md:gap-2 md:px-3 md:text-sm">
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {t(labelKey)}
          </button>
        );
      })}
    </nav>
  );
}
