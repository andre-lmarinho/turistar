"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { FocusEvent } from "react";
import { startTransition, useCallback, useEffect, useOptimistic, useRef, useState } from "react";

import type { PlannerExperience } from "@/features/plan/services/PlanService";

import { trpc } from "@/trpc/react";
import type { ButtonProps } from "@/ui/components/button";
import { Button, IconButton } from "@/ui/components/button";
import { Spinner, surfaceStyles } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";
import { ConfirmationDialog, Tooltip } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

import { ActivityDialog, activityDialogHandle } from "./components/ActivityDialog";
import { DayNavigation } from "./components/DayNavigation";
import { ShareDialog } from "./components/ShareDialog";
import { TripSettingsDialog } from "./components/TripSettingsDialog";
import { usePlannerDocument } from "./hooks/usePlannerDocument";
import { useToday } from "./hooks/useToday";

import { BoardView } from "./views/BoardView";
import { BudgetView } from "./views/BudgetView";
import { ITINERARY_PANEL_ID, TripView } from "./views/TripView";

const MapView = dynamic(() => import("@/modules/planner/views/MapView"), {
  ssr: false,
  loading: MapLoading,
});

type PlannerMode = "overview" | "kanban" | "map" | "budget";

const MODE_CONFIG = {
  overview: { labelKey: "itinerary", icon: "Calendar" },
  kanban: { labelKey: "modeBoard", icon: "Kanban" },
  map: { labelKey: "modeMap", icon: "Map" },
  budget: { labelKey: "modeBudget", icon: "DollarSign" },
} as const satisfies Record<PlannerMode, { labelKey: string; icon: NonNullable<ButtonProps["icon"]> }>;

function PlannerNavigation({
  value,
  onChange,
  modes,
}: {
  value: PlannerMode;
  onChange: (mode: PlannerMode) => void;
  modes: readonly PlannerMode[];
}) {
  const t = useTranslations();
  return (
    <nav
      aria-label={t("plannerViews")}
      className="mx-auto flex w-full max-w-xs gap-1 rounded-full border bg-popover p-1 shadow-sm md:mx-0 md:w-auto md:max-w-none md:flex-col md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none">
      {modes.map((mode) => {
        const { icon, labelKey } = MODE_CONFIG[mode];
        return (
          <Button
            key={mode}
            icon={icon}
            iconClassName="size-5 shrink-0"
            variant="ghost"
            aria-pressed={value === mode}
            data-testid={`planner-mode-${mode}`}
            data-mode-option={mode}
            onClick={() => onChange(mode)}
            className={cn(
              "min-w-0 flex-1 flex-col gap-1 rounded-full px-2 py-1.5 text-xs text-muted-foreground aria-pressed:bg-selection aria-pressed:text-selection-foreground aria-pressed:hover:bg-selection-hover md:flex-none md:rounded-md md:py-2",
              "md:px-1",
              mode === "kanban" && "max-md:hidden",
              mode === "map" && "md:hidden"
            )}>
            {t(labelKey)}
          </Button>
        );
      })}
    </nav>
  );
}

function MapLoading() {
  const t = useTranslations();
  return (
    <div className="flex h-full items-center justify-center gap-2 bg-muted/30" role="status">
      <Spinner className="size-4" />
      <span className="text-muted-foreground text-sm">{t("loadingMap")}</span>
    </div>
  );
}

function PlannerContent({
  experience,
  title: initialTitle,
}: {
  experience: PlannerExperience;
  title: string;
}) {
  const { initialDays, planId, viewerUserId, initialEntries } = experience;
  const [trip, applyMetadata] = useOptimistic(experience, (current, patch: Partial<PlannerExperience>) => ({
    ...current,
    ...patch,
  }));
  const [openDialog, setOpenDialog] = useState<"settings" | "sharing" | null>(null);
  const router = useRouter();
  const [mode, setMode] = useState<PlannerMode>("overview");
  const today = useToday();
  // Undefined until the traveler chooses: today during the trip, every day otherwise.
  const [chosenDayId, setChosenDayId] = useState<string | null>();
  const t = useTranslations();
  const {
    planId: documentPlanId,
    days,
    createActivity,
    updateActivity,
    deleteActivity,
    moveActivity,
    error: syncError,
    retryPending,
    discardPending,
    hasPendingChanges,
    isPending,
    isLoading,
    currentRange,
    handleRangeChange,
    destCoords,
  } = usePlannerDocument({
    initialDays,
    planId,
    dest: trip.destination,
    coordinates: trip.coordinates,
    viewerUserId,
  });
  const dayId = chosenDayId === undefined ? today : chosenDayId;
  const selectedDayId = days.some((day) => day.id === dayId) ? dayId : null;
  // A single-day view follows an activity to its new day. Otherwise it would disappear.
  const followActivity = useCallback(
    (dayId: string) => {
      if (selectedDayId !== null) setChosenDayId(dayId);
    },
    [selectedDayId]
  );
  const [title, setTitle] = useState(initialTitle);
  const savedTitle = useRef(initialTitle);
  const titleRequestPending = useRef(false);
  const updatePlanMutation = trpc.viewer.plan.update.useMutation();
  const titleSaving = updatePlanMutation.isPending;
  const titleError = Boolean(updatePlanMutation.error);

  useEffect(() => {
    document.title = `${title}${t("turistarAppSuffix")}`;
  }, [title, t]);

  const saveTitle = async () => {
    if (titleRequestPending.current) return;
    const nextTitle = title.trim();
    if (!nextTitle) {
      setTitle(savedTitle.current);
      return;
    }
    if (nextTitle === savedTitle.current) {
      setTitle(nextTitle);
      return;
    }
    titleRequestPending.current = true;
    updatePlanMutation.reset();
    try {
      await updatePlanMutation.mutateAsync({ planId: documentPlanId, title: nextTitle });
      setTitle(nextTitle);
      savedTitle.current = nextTitle;
      router.refresh();
    } catch {
    } finally {
      titleRequestPending.current = false;
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background outline-none">
      <div className="mx-2 mb-2 flex min-w-0 shrink-0 items-center gap-2 px-1 pt-1 md:mx-3 md:px-2">
        <div className="min-w-0 flex-1">
          <h1 className="sr-only">{title.trim() || initialTitle || t("plannerTitleLabel")}</h1>
          <input
            id="planner-title"
            name="title"
            aria-label={t("plannerTitleLabel")}
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              updatePlanMutation.reset();
            }}
            onBlur={() => void saveTitle()}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) void saveTitle();
              if (event.key === "Escape") {
                event.preventDefault();
                setTitle(savedTitle.current);
                updatePlanMutation.reset();
              }
            }}
            readOnly={titleSaving}
            aria-busy={titleSaving}
            aria-invalid={titleError || undefined}
            aria-describedby={titleError ? "planner-title-error" : undefined}
            onFocus={(event: FocusEvent<HTMLInputElement>) => event.target.select()}
            className="heading-compact field-sizing-content cursor-text max-w-full truncate rounded-md bg-transparent px-2 py-1 md:text-xl/7 motion-safe:transition-colors hover:bg-interactive-hover focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring read-only:cursor-wait"
          />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Tooltip content={t("sharePlanner")} className="md:hidden">
            <Button
              icon="Share2"
              variant="ghost"
              aria-label={t("sharePlanner")}
              aria-haspopup="dialog"
              onClick={() => setOpenDialog("sharing")}>
              <span className="hidden md:inline">{t("shareButton")}</span>
            </Button>
          </Tooltip>
          <IconButton
            icon="Settings"
            label={t("tripSettings")}
            aria-haspopup="dialog"
            onClick={() => setOpenDialog("settings")}
          />
          {openDialog === "settings" ? (
            <TripSettingsDialog
              trip={trip}
              range={currentRange}
              datesBusy={isPending || isLoading || hasPendingChanges || !!syncError}
              onRangeChange={handleRangeChange}
              onSaved={(patch) => {
                startTransition(() => {
                  applyMetadata(patch);
                  router.refresh();
                });
              }}
              onClose={() => setOpenDialog(null)}
            />
          ) : null}
          {openDialog === "sharing" ? <ShareDialog trip={trip} onClose={() => setOpenDialog(null)} /> : null}
        </div>
      </div>

      {titleSaving ? <output className="sr-only">{t("savingChanges")}</output> : null}
      {titleError ? (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm md:px-5">
          <InputError id="planner-title-error" message={t("plannerTitleSaveFailed")} />
          <Button variant="ghost" onClick={() => void saveTitle()}>
            {t("retry")}
          </Button>
        </div>
      ) : null}

      {syncError ? (
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm md:px-5">
          <InputError message={hasPendingChanges ? t("unsyncedChanges") : t("syncFailed")} />
          <Button
            type="button"
            variant="ghost"
            disabled={isPending || isLoading}
            aria-busy={isPending || isLoading}
            loading={isPending || isLoading}
            onClick={() => void retryPending()}>
            {t("retry")}
          </Button>
          {hasPendingChanges ? (
            <ConfirmationDialog
              trigger={
                <Button type="button" variant="ghost" disabled={isPending || isLoading} className="underline">
                  {t("discardUnsynced")}
                </Button>
              }
              title={t("discardUnsynced")}
              description={t("discardConfirm")}
              confirmLabel={t("discardAction")}
              onConfirm={() => {
                discardPending();
                activityDialogHandle.close();
              }}
            />
          ) : null}
        </div>
      ) : null}
      {!syncError && isPending ? <output className="sr-only">{t("savingChanges")}</output> : null}
      <div
        className={surfaceStyles({
          className:
            "relative isolate mx-2 mb-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:mx-3 md:mb-3 md:flex-row md:[--itinerary-width:clamp(18rem,28vw,27rem)]",
        })}>
        <div className="order-last shrink-0 px-3 pt-2 pb-[max(.75rem,env(safe-area-inset-bottom))] md:order-0 md:border-e md:bg-muted md:p-1.5">
          <PlannerNavigation
            value={mode}
            modes={["overview", "kanban", "map", "budget"]}
            onChange={setMode}
          />
        </div>
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {mode === "overview" ? (
            <>
              <TripView
                days={days}
                onActivityMove={moveActivity}
                selectedDayId={selectedDayId}
                onSelectDay={setChosenDayId}
              />
              <div className="hidden min-w-0 flex-1 md:block">
                <MapView
                  days={days}
                  destCoords={destCoords}
                  selectedDayId={selectedDayId}
                  coveredById={ITINERARY_PANEL_ID}
                />
              </div>
            </>
          ) : null}
          {mode === "kanban" || mode === "map" ? (
            <>
              <div className="hidden min-h-0 min-w-0 flex-1 md:flex">
                <BoardView days={days} onActivityMove={moveActivity} />
              </div>
              <div className="flex min-h-0 min-w-0 flex-1 flex-col md:hidden">
                <DayNavigation days={days} selectedDayId={selectedDayId} onSelectDay={setChosenDayId} />
                <div className="min-h-0 flex-1">
                  <MapView days={days} destCoords={destCoords} selectedDayId={selectedDayId} />
                </div>
              </div>
            </>
          ) : null}
          <div className={mode === "budget" ? "min-h-0 min-w-0 flex-1" : "hidden"}>
            <BudgetView
              active={mode === "budget"}
              planId={documentPlanId}
              days={days}
              initialEntries={initialEntries}
              hasPendingChanges={hasPendingChanges}
            />
          </div>
        </div>
      </div>

      <ActivityDialog
        days={days}
        createActivity={createActivity}
        updateActivity={updateActivity}
        moveActivity={moveActivity}
        deleteActivity={deleteActivity}
        destCoords={destCoords}
        onActivityDay={followActivity}
      />
    </main>
  );
}

export function PlanIdView({ experience }: { experience: PlannerExperience }) {
  const router = useRouter();
  const search = useSearchParams();
  const title =
    experience.title?.trim() && experience.title.trim() !== experience.slug?.trim()
      ? experience.title
      : experience.destination;

  useEffect(() => {
    if (experience.slug && search.toString()) {
      router.replace(`/p/${experience.slug}`, { scroll: false });
    }
  }, [search, router, experience.slug]);

  return <PlannerContent key={experience.planId} experience={experience} title={title} />;
}
