"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { FocusEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createBlankActivity } from "@/features/activity/lib/placeholders";
import type { Activity, DayPlan } from "@/features/activity/types";
import type { Entry } from "@/features/budget/types";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import { ActivityDialog } from "@/modules/planner/components/ActivityDialog";
import { DeletePlanDialog } from "@/modules/planner/components/DeletePlanDialog";
import { SharePlannerDialog } from "@/modules/planner/components/SharePlannerDialog";
import { BoardView } from "@/modules/planner/views/BoardView";
import { BudgetView } from "@/modules/planner/views/BudgetView";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button/Button";
import { DateRangePicker } from "@/ui/components/calendar";
import type { LucideIcon } from "@/ui/components/icon";
import { Calendar, DollarSign, List, Map as MapIcon } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading/Spinner";

import { usePlannerDocument } from "./hooks/usePlannerDocument";
import styles from "./planner.module.css";
import { TripView } from "./views/TripView";

const MapView = dynamic(() => import("@/modules/planner/views/MapView"), {
  ssr: false,
  loading: () => <MapLoading />,
});

type PlannerMode = "overview" | "kanban" | "map" | "budget";

const MODE_CONFIG = {
  overview: { labelKey: "itinerary", icon: Calendar },
  kanban: { labelKey: "modeBoard", icon: List },
  map: { labelKey: "modeMap", icon: MapIcon },
  budget: { labelKey: "modeBudget", icon: DollarSign },
} as const satisfies Record<PlannerMode, { labelKey: string; icon: LucideIcon }>;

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

function MapLoading() {
  const t = useTranslations();
  return (
    <div className="bg-muted/30 flex h-full items-center justify-center gap-2 rounded-xl" role="status">
      <Spinner className="size-4" />
      <span className="text-muted-foreground text-sm">{t("loadingMap")}</span>
    </div>
  );
}

function PlannerContent({
  title: initialTitle,
  isDemo,
  initialEntries,
  planId,
  initialDays,
  destination,
  viewerUserId,
  isOwner,
  canManageMembers,
}: {
  title: string;
  isDemo: boolean;
  initialEntries?: Entry[];
  planId: string;
  initialDays?: DayPlan[];
  destination?: string;
  viewerUserId: string | null;
  isOwner: boolean;
  canManageMembers: boolean;
}) {
  const [mode, setMode] = useState<PlannerMode>("overview");
  const [desktop, setDesktop] = useState(false);
  const [dayId, setDayId] = useState<string | null>(null);
  const [budgetVisited, setBudgetVisited] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const sync = () => {
      setDesktop(media.matches);
      setMode((current) => (current === (media.matches ? "map" : "kanban") ? "overview" : current));
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const t = useTranslations();
  const {
    planId: documentPlanId,
    days,
    createActivity,
    updateActivity,
    deleteActivity: removeActivity,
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
  } = usePlannerDocument({ initialDays, planId, dest: destination, viewerUserId });
  const [selection, setSelection] = useState<{
    activity: Activity;
    dayId: string;
    isNew: boolean;
  } | null>(null);
  const selectedActivity = useMemo(
    () => (selection ? { ...selection.activity, dayId: selection.dayId } : null),
    [selection]
  );
  const [highlight, setHighlight] = useState<{ type: "day" | "activity"; id: string } | null>(null);
  const highlightDay = useCallback((dayId: string | null) => {
    setHighlight(dayId ? { type: "day", id: dayId } : null);
  }, []);
  const highlightActivity = useCallback((activityId: string | null) => {
    setHighlight(activityId ? { type: "activity", id: activityId } : null);
  }, []);
  const highlightedDayId = highlight?.type === "day" ? highlight.id : null;
  const highlightedActivityId = highlight?.type === "activity" ? highlight.id : null;
  const selectActivity = useCallback((activity: Activity, day: string) => {
    setDayId(day);
    setSelection({ activity, dayId: day, isNew: false });
  }, []);
  const save = useCallback(
    (updates: Partial<Activity>) => {
      if (!selection) return false;
      if (selection.isNew) {
        const activity = { ...selection.activity, ...updates };
        if (!activity.title.trim() || !createActivity(selection.dayId, activity)) {
          setSelection({ ...selection, activity });
          return false;
        }
        setSelection({ activity, dayId: selection.dayId, isNew: false });
      } else {
        updateActivity(selection.activity.id, updates);
      }
      return true;
    },
    [selection, createActivity, updateActivity]
  );
  const changeDay = useCallback(
    (toDayId: string) => {
      if (!selection) return;
      if (selection.isNew) setSelection({ ...selection, dayId: toDayId });
      else moveActivity(selection.activity.id, { toDayId });
    },
    [selection, moveActivity]
  );
  const changePosition = useCallback(
    (index: number) => {
      if (!selection || selection.isNew) return;
      const day = days.find((item) => item.id === selection.dayId);
      if (!day) return;
      const remaining = day.activities.filter((item) => item.id !== selection.activity.id);
      moveActivity(selection.activity.id, {
        toDayId: day.id,
        beforeActivityId: remaining[index]?.id,
      });
    },
    [selection, days, moveActivity]
  );
  const deleteActivity = useCallback(() => {
    if (selection && !selection.isNew) removeActivity(selection.activity.id);
    setSelection(null);
  }, [selection, removeActivity]);
  const closeDialog = useCallback(() => setSelection(null), []);
  const [title, setTitle] = useState(initialTitle);
  const savedTitle = useRef(initialTitle);
  const titleRequestPending = useRef(false);
  const [titleSaving, setTitleSaving] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const updateTitleMutation = trpc.viewer.plan.updateTitle.useMutation();

  const handleFallbackAdd = useCallback((dayId: string) => {
    const activity = createBlankActivity();
    setSelection({ activity, dayId, isNew: true });
  }, []);

  useEffect(() => {
    document.title = `${title}${t("turistarAppSuffix")}`;
  }, [title, t]);

  const handleTitleBlur = async () => {
    if (titleRequestPending.current) return;
    const nextTitle = title.trim();
    if (!nextTitle) {
      setTitle(savedTitle.current);
      setTitleError(false);
      return;
    }
    setTitle(nextTitle);
    if (nextTitle === savedTitle.current) return;
    titleRequestPending.current = true;
    setTitleSaving(true);
    setTitleError(false);
    try {
      await updateTitleMutation.mutateAsync({ planId: documentPlanId, title: nextTitle });
      savedTitle.current = nextTitle;
    } catch {
      setTitleError(true);
    } finally {
      titleRequestPending.current = false;
      setTitleSaving(false);
    }
  };

  const navigation = (
    <PlannerNavigation
      value={mode}
      modes={desktop ? ["overview", "kanban", "budget"] : ["overview", "map", "budget"]}
      onChange={(next) => {
        if (next === "budget") setBudgetVisited(true);
        highlightDay(null);
        setMode(next);
      }}
    />
  );
  const activityActions = {
    days,
    onActivitySelect: selectActivity,
    onActivityMove: moveActivity,
    onFallbackAdd: handleFallbackAdd,
  };
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={`${styles.workspace} outline-none flex flex-1 flex-col overflow-hidden bg-background`}>
      <header className="flex min-w-0 flex-wrap items-center gap-x-3 border-b px-3 py-2 md:px-5">
        <h1 aria-label={title} className="inline-flex min-w-0 max-w-full items-center">
          <input
            id="planner-title"
            name="title"
            aria-label={t("plannerTitleLabel")}
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleError(false);
            }}
            onBlur={() => void handleTitleBlur()}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) void handleTitleBlur();
              if (event.key === "Escape") {
                event.preventDefault();
                setTitle(savedTitle.current);
                setTitleError(false);
              }
            }}
            readOnly={titleSaving}
            aria-busy={titleSaving}
            aria-invalid={titleError || undefined}
            aria-describedby={titleError ? "planner-title-error" : undefined}
            onFocus={(event: FocusEvent<HTMLInputElement>) => event.target.select()}
            className="field-sizing-content min-w-[1ch] max-w-full cursor-pointer rounded-md border-2 border-transparent bg-transparent px-2 py-1 text-xl font-semibold whitespace-nowrap outline-none transition-colors hover:bg-interactive-hover focus:cursor-text focus:bg-background focus-visible:border-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
          />
        </h1>
        <div className="ms-auto flex flex-none items-center gap-1">
          <DateRangePicker iconOnly value={currentRange} onChange={handleRangeChange} />
          <DeletePlanDialog planId={documentPlanId} isOwner={isOwner} isDemo={isDemo} />
          {!isDemo ? (
            <SharePlannerDialog
              planId={documentPlanId}
              canManageMembers={canManageMembers}
              viewerUserId={viewerUserId}
            />
          ) : null}
        </div>
        {desktop ? navigation : null}
      </header>

      {titleSaving ? <output className="sr-only">{t("savingChanges")}</output> : null}
      {titleError ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <p id="planner-title-error" role="alert" className="text-destructive-text">
            {t("plannerTitleSaveFailed")}
          </p>
          <Button variant="ghost" onClick={() => void handleTitleBlur()}>
            {t("retry")}
          </Button>
        </div>
      ) : null}

      {syncError ? (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          <span>{hasPendingChanges ? t("unsyncedChanges") : t("syncFailed")}</span>
          <Button
            type="button"
            variant="ghost"
            disabled={isPending || isLoading}
            aria-busy={isPending || isLoading}
            onClick={() => void retryPending()}
            className="gap-2">
            {isPending || isLoading ? <Spinner className="size-4" /> : null}
            {t("retry")}
          </Button>
          {hasPendingChanges ? (
            <Button
              type="button"
              variant="ghost"
              disabled={isPending || isLoading}
              onClick={() => {
                if (window.confirm(t("discardConfirm"))) {
                  discardPending();
                  setSelection(null);
                }
              }}
              className="underline">
              {t("discardUnsynced")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {!syncError && isPending ? <output className="sr-only">{t("savingChanges")}</output> : null}
      <div className="flex min-h-0 min-w-0 flex-1">
        {mode === "overview" ? (
          <TripView
            {...activityActions}
            mobile={!desktop}
            selectedDayId={dayId}
            onSelectDay={setDayId}
            highlightedDayId={highlightedDayId}
            onDayHover={highlightDay}
            onActivityHover={highlightActivity}
          />
        ) : null}
        {mode === "map" || (desktop && mode === "overview") ? (
          <div className="min-w-0 flex-1">
            <MapView
              days={days}
              destCoords={destCoords}
              onActivitySelect={selectActivity}
              highlightedDayId={highlightedDayId}
              highlightedActivityId={highlightedActivityId}
              onDayHover={highlightDay}
              className="h-full"
            />
          </div>
        ) : null}
        {mode === "kanban" ? <BoardView {...activityActions} /> : null}
        {budgetVisited ? (
          <BudgetView
            active={mode === "budget"}
            mobile={!desktop}
            planId={documentPlanId}
            days={days}
            initialEntries={initialEntries}
          />
        ) : null}
      </div>

      <ActivityDialog
        key={selectedActivity?.id}
        activity={selectedActivity}
        isNew={selection?.isNew ?? false}
        days={days}
        onSave={save}
        onDelete={deleteActivity}
        onClose={closeDialog}
        onDayChange={changeDay}
        onPositionChange={changePosition}
        destCoords={destCoords}
        isDemo={isDemo}
      />

      {!desktop ? (
        <div className="shrink-0 border-t px-2 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))]">
          {navigation}
        </div>
      ) : null}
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

  return (
    <PlannerContent
      key={experience.planId}
      title={title}
      isDemo={experience.isDemo}
      initialEntries={experience.initialEntries}
      planId={experience.planId}
      initialDays={experience.initialDays}
      destination={experience.destination}
      viewerUserId={experience.viewerUserId}
      isOwner={experience.isOwner}
      canManageMembers={experience.canManageMembers}
    />
  );
}
