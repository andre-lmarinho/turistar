"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { startTransition, useCallback, useMemo, useOptimistic, useState } from "react";
import { todayId } from "@/features/activity/lib/dayOperations";
import { splitStays } from "@/features/activity/lib/stays";
import { IDEAS_ID } from "@/features/activity/types";
import type { ActivityMove } from "@/features/events/lib/planOperations";
import type { PlannerExperience } from "@/features/plan/types";
import { useDestinationCoordinates } from "@/features/search/hooks/useDestinationCoordinates";
import { shortPlaceName } from "@/features/search/lib/shortPlaceName";
import { KeepTrip } from "@/modules/shell/components/KeepTrip";
import type { ButtonProps } from "@/ui/components/button";
import { Button, IconButton, toggleStyles } from "@/ui/components/button";
import { Spinner, surfaceStyles } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";
import { ConfirmationDialog, Tooltip, toast } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { ActivityDialog, activityDialogHandle } from "./components/ActivityDialog/ActivityDialog";
import { DayNavigation } from "./components/DayNavigation";
import { ExploreCard } from "./components/ExploreCard";
import { ExploreDialog } from "./components/ExploreDialog";
import { OfflineNotice } from "./components/OfflineNotice";
import { PlannerTitle } from "./components/PlannerTitle";
import { ShareDialog } from "./components/ShareDialog";
import { TripMembers } from "./components/TripMembers";
import { TripSettingsDialog } from "./components/TripSettingsDialog";
import { TripCurrency } from "./hooks/useMoney";
import { useOffline } from "./hooks/useOffline";
import { usePlannerDocument } from "./hooks/usePlannerDocument";
import { useToday } from "./hooks/useToday";
import { useVoting } from "./hooks/useVoting";

import { BoardView } from "./views/BoardView";
import { BudgetView } from "./views/BudgetView/BudgetView";
import { ITINERARY_PANEL_ID, TripView } from "./views/TripView";

const loadMap = () =>
  import("./views/MapView").then(
    ({ MapView }) => MapView,
    () => MapUnavailable
  );

const MapView = dynamic(loadMap, {
  ssr: false,
  loading: MapLoading,
});

type PlannerMode = "overview" | "kanban" | "map" | "budget";

const MODE_CONFIG = {
  overview: { labelKey: "itinerary", icon: "Calendar", visibility: "" },
  kanban: { labelKey: "modeBoard", icon: "Kanban", visibility: "max-md:hidden" },
  map: { labelKey: "modeMap", icon: "Map", visibility: "md:hidden" },
  budget: { labelKey: "modeBudget", icon: "Wallet", visibility: "" },
} as const satisfies Record<
  PlannerMode,
  { labelKey: string; icon: NonNullable<ButtonProps["icon"]>; visibility: string }
>;

const MODES = Object.keys(MODE_CONFIG) as PlannerMode[];

function PlannerNavigation({
  value,
  onChange,
}: {
  value: PlannerMode;
  onChange: (mode: PlannerMode) => void;
}) {
  const t = useTranslations();
  return (
    <nav
      aria-label={t("plannerViews")}
      className="mx-auto flex w-full max-w-xs gap-1 rounded-full border bg-popover p-1 shadow-sm md:mx-0 md:w-auto md:max-w-none md:flex-col md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none">
      {MODES.map((mode) => {
        const { icon, labelKey, visibility } = MODE_CONFIG[mode];
        return (
          <Button
            key={mode}
            icon={icon}
            iconClassName="size-5 shrink-0"
            variant="ghost"
            aria-pressed={value === mode}
            data-testid={`planner-mode-${mode}`}
            onClick={() => onChange(mode)}
            className={cn(
              toggleStyles,
              "min-w-0 flex-1 flex-col gap-1 rounded-full px-2 py-1.5 text-xs text-muted-foreground md:flex-none md:rounded-md md:px-1 md:py-2",
              visibility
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

/** Without internet, the code of the map may not be on the device. */
function MapUnavailable() {
  const t = useTranslations();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-muted/30 p-6 text-center">
      <p className="text-sm text-muted-foreground">{t("mapNeedsInternet")}</p>
      <Button variant="accent" onClick={() => window.location.reload()}>
        {t("tryAgain")}
      </Button>
    </div>
  );
}

const openActivity = (activityId: string) => activityDialogHandle.openWithPayload({ activityId });

export function PlannerView({ experience }: { experience: PlannerExperience }) {
  const { planId } = experience;
  const [trip, applyMetadata] = useOptimistic(experience, (current, patch: Partial<PlannerExperience>) => ({
    ...current,
    ...patch,
  }));
  const [openDialog, setOpenDialog] = useState<"settings" | "sharing" | null>(null);
  const router = useRouter();
  const [mode, changeMode] = useState<PlannerMode>("overview");
  const today = useToday();
  // A day, or the ideas. Undefined until the traveler chooses: today during the trip, every day otherwise.
  const [chosenDayId, chooseDay] = useState<string | null>();
  const storageKey = `planner:${experience.viewerUserId}:${planId}`;
  const remember = useCallback(
    (key: "mode" | "day", value: string) => {
      try {
        sessionStorage.setItem(`${storageKey}:${key}`, value);
      } catch {
        // Navigation still works when browser storage is blocked.
      }
    },
    [storageKey]
  );
  const setChosenDayId = useCallback(
    (day: string | null) => {
      chooseDay(day);
      remember("day", day ?? "all");
    },
    [remember]
  );
  function setMode(next: PlannerMode) {
    changeMode(next);
    remember("mode", next);
  }
  const initialDays = experience.initialItinerary.days;
  const restoreView = useCallback(() => {
    // During travel always start with today's itinerary.
    const current = todayId();
    if (initialDays.some((day) => day.id === current)) return toast.closeUndo;
    try {
      const day = sessionStorage.getItem(`${storageKey}:day`);
      if (day === IDEAS_ID || initialDays.some((item) => item.id === day)) chooseDay(day);
      const view = sessionStorage.getItem(`${storageKey}:mode`);
      if (view === "budget") changeMode(view);
      const desktop = window.matchMedia("(min-width: 48rem)").matches;
      if ((view === "map" && !desktop) || (view === "kanban" && desktop)) changeMode(view);
    } catch {
      // Start on the itinerary when browser storage is blocked.
    }
    return toast.closeUndo;
  }, [initialDays, storageKey]);
  const t = useTranslations();
  const {
    days: savedDays,
    ideas: savedIdeas,
    createActivity,
    updateActivity,
    deleteActivity,
    moveActivity,
    moveActivities,
    error: syncError,
    retryPending,
    discardPending,
    hasPendingChanges,
    isPending,
    isLoading,
    syncedAt,
    range,
    changeRange,
  } = usePlannerDocument(experience);
  const { days, stays } = useMemo(() => splitStays(savedDays), [savedDays]);
  const offline = useOffline();
  const { ideas, voting } = useVoting({
    planId,
    viewerId: experience.viewerUserId,
    ideas: savedIdeas,
    updateActivity,
  });
  const syncing = isPending || isLoading;
  const destinationCoordinates = useDestinationCoordinates(trip.coordinates ? undefined : trip.destination);
  const destCoords = trip.coordinates ?? destinationCoordinates;
  const destination = shortPlaceName(trip.destination);
  const dayId = chosenDayId === undefined ? today : chosenDayId;
  const selectedDayId = dayId === IDEAS_ID || days.some((day) => day.id === dayId) ? dayId : null;
  // The view follows an activity to its new place. Otherwise it would disappear. Every day has no ideas.
  const followActivity = useCallback(
    (dayId: string) => {
      if (selectedDayId !== null || dayId === IDEAS_ID) setChosenDayId(dayId);
    },
    [selectedDayId, setChosenDayId]
  );

  const planIdeas = useCallback(
    (moves: ActivityMove[]) => {
      const putBack = moveActivities(moves);
      if (!putBack) return;
      // The selected list can be the ideas, which are leaving it.
      setChosenDayId(null);
      toast.undoable(t("ideasPlanned", { count: moves.length }), () => {
        putBack();
        setChosenDayId(IDEAS_ID);
      });
    },
    [moveActivities, t, setChosenDayId]
  );

  return (
    <main
      ref={restoreView}
      id="main-content"
      tabIndex={-1}
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background outline-none">
      <div className="mx-2 mb-2 flex min-w-0 shrink-0 items-center gap-2 px-1 pt-1 md:mx-3 md:px-2">
        <PlannerTitle planId={planId} initialTitle={experience.title} />
        <div className="flex shrink-0 items-center gap-1">
          <TripMembers planId={planId} onOpen={() => setOpenDialog("sharing")} />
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
              range={range}
              datesBusy={syncing || hasPendingChanges || !!syncError}
              onRangeChange={changeRange}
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

      {days.some((day) => day.id === today) ? <KeepTrip planId={planId} /> : null}
      {offline ? <OfflineNotice syncedAt={syncedAt} hasPendingChanges={hasPendingChanges} /> : null}
      {syncError && !offline ? (
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm md:px-5">
          <InputError message={hasPendingChanges ? t("unsyncedChanges") : t("syncFailed")} />
          <Button variant="ghost" loading={syncing} onClick={() => void retryPending()}>
            {t("retry")}
          </Button>
          {hasPendingChanges ? (
            <ConfirmationDialog
              trigger={
                <Button variant="ghost" disabled={syncing} className="underline">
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
            "relative isolate mx-2 mb-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:mx-3 md:mb-3 md:flex-row",
        })}>
        <div className="order-last shrink-0 px-3 pt-2 pb-[max(.75rem,env(safe-area-inset-bottom))] md:order-0 md:border-e md:bg-muted md:p-1.5">
          <PlannerNavigation value={mode} onChange={setMode} />
        </div>
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {mode === "overview" ? (
            <>
              <TripView
                days={days}
                ideas={ideas}
                stays={stays}
                voting={voting}
                emptyState={
                  <ExploreCard
                    destination={destination}
                    destCoords={destCoords}
                    dayId={selectedDayId ?? IDEAS_ID}
                  />
                }
                onActivityMove={moveActivity}
                onIdeasPlan={planIdeas}
                selectedDayId={selectedDayId}
                onSelectDay={setChosenDayId}
              />
              <div className="hidden min-w-0 flex-1 md:block">
                <MapView
                  days={days}
                  ideas={ideas}
                  stays={stays}
                  destCoords={destCoords}
                  selectedDayId={selectedDayId}
                  coveredById={ITINERARY_PANEL_ID}
                  onOpenActivity={openActivity}
                />
              </div>
            </>
          ) : null}
          {mode === "kanban" || mode === "map" ? (
            <>
              <div className="hidden min-h-0 min-w-0 flex-1 md:flex">
                <BoardView
                  days={days}
                  ideas={ideas}
                  stays={stays}
                  voting={voting}
                  onActivityMove={moveActivity}
                  onIdeasPlan={planIdeas}
                />
              </div>
              <div className="flex min-h-0 min-w-0 flex-1 flex-col md:hidden">
                <DayNavigation
                  days={days}
                  ideaCount={ideas.length}
                  selectedDayId={selectedDayId}
                  onSelectDay={setChosenDayId}
                />
                <div className="min-h-0 flex-1">
                  <MapView
                    days={days}
                    ideas={ideas}
                    stays={stays}
                    destCoords={destCoords}
                    selectedDayId={selectedDayId}
                    onOpenActivity={openActivity}
                  />
                </div>
              </div>
            </>
          ) : null}
          <div className={mode === "budget" ? "min-h-0 min-w-0 flex-1" : "hidden"}>
            <TripCurrency value={trip.currency}>
              <BudgetView
                active={mode === "budget"}
                planId={planId}
                days={savedDays}
                initialEntries={experience.initialEntries}
                loadedAt={experience.loadedAt}
                hasPendingChanges={hasPendingChanges}
              />
            </TripCurrency>
          </div>
        </div>
      </div>

      <TripCurrency value={trip.currency}>
        <ActivityDialog
          planId={planId}
          isDemo={experience.isDemo}
          days={savedDays}
          ideas={ideas}
          createActivity={createActivity}
          updateActivity={updateActivity}
          moveActivity={moveActivity}
          deleteActivity={deleteActivity}
          destCoords={destCoords}
          destination={destination}
          onActivityDay={followActivity}
        />
      </TripCurrency>
      <ExploreDialog
        days={savedDays}
        ideas={ideas}
        destination={destination}
        destCoords={destCoords}
        createActivity={createActivity}
        deleteActivity={deleteActivity}
        onActivityDay={followActivity}
      />
    </main>
  );
}
