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
import { Calendar, DollarSign, Kanban, Map as MapIcon, Share2, Trash2 } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading";
import { Tooltip } from "@/ui/components/tooltip";

import { usePlannerDocument } from "./hooks/usePlannerDocument";
import styles from "./planner.module.css";
import { TripView } from "./views/TripView";

const MapView = dynamic(() => import("@/modules/planner/views/MapView"), {
  ssr: false,
  loading: MapLoading,
});

type PlannerMode = "overview" | "kanban" | "map" | "budget";

const MODE_CONFIG = {
  overview: { labelKey: "itinerary", icon: Calendar },
  kanban: { labelKey: "modeBoard", icon: Kanban },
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
    <nav
      aria-label={t("plannerViews")}
      className="mx-auto flex w-full max-w-xs gap-1 rounded-full border bg-popover p-1 shadow-sm md:mx-0 md:w-auto md:max-w-none md:flex-col md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none">
      {modes.map((mode) => {
        const { icon: Icon, labelKey } = MODE_CONFIG[mode];
        return (
          <Button
            key={mode}
            variant="ghost"
            aria-pressed={value === mode}
            data-testid={`planner-mode-${mode}`}
            onClick={() => onChange(mode)}
            className="min-w-0 flex-1 flex-col gap-1 rounded-full px-2 py-1.5 text-xs text-muted-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary-hover md:flex-none md:rounded-lg md:px-1 md:py-2 md:aria-pressed:bg-interactive-active md:aria-pressed:text-foreground md:aria-pressed:hover:bg-interactive-active">
            <Icon className="size-5 shrink-0" aria-hidden="true" />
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
  const [selection, setSelection] = useState<{ id: string } | { draft: Activity; dayId: string } | null>(
    null
  );
  const selectedDay =
    selection && "id" in selection
      ? days.find((day) => day.activities.some((activity) => activity.id === selection.id))
      : undefined;
  const selected =
    selection && "id" in selection
      ? selectedDay?.activities.find((activity) => activity.id === selection.id)
      : selection?.draft;
  const selectedDayId = selectedDay?.id ?? (selection && "dayId" in selection ? selection.dayId : "");
  const selectedActivity = useMemo(
    () => (selected ? { ...selected, dayId: selectedDayId } : null),
    [selected, selectedDayId]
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
    setSelection({ id: activity.id });
  }, []);
  const save = useCallback(
    (updates: Partial<Activity>) => {
      if (!selectedActivity || !selection) return false;
      if ("draft" in selection) {
        const activity = { ...selection.draft, ...updates };
        if (!activity.title.trim() || !createActivity(selection.dayId, activity)) {
          setSelection({ ...selection, draft: activity });
          return false;
        }
        setSelection({ id: activity.id });
      } else {
        updateActivity(selection.id, updates);
      }
      return true;
    },
    [selectedActivity, selection, createActivity, updateActivity]
  );
  const changeDay = useCallback(
    (toDayId: string) => {
      if (!selection) return;
      if ("draft" in selection) setSelection({ ...selection, dayId: toDayId });
      else moveActivity(selection.id, { toDayId });
    },
    [selection, moveActivity]
  );
  const changePosition = useCallback(
    (index: number) => {
      if (!selectedActivity || !selectedDay) return;
      const remaining = selectedDay.activities.filter((activity) => activity.id !== selectedActivity.id);
      moveActivity(selectedActivity.id, { toDayId: selectedDay.id, beforeActivityId: remaining[index]?.id });
    },
    [selectedActivity, selectedDay, moveActivity]
  );
  const deleteActivity = useCallback(() => {
    if (selection && "id" in selection) removeActivity(selection.id);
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
    setSelection({ draft: activity, dayId });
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
      className={`${styles.workspace} flex min-h-0 flex-1 flex-col overflow-hidden bg-background outline-none`}>
      <header className="mx-2 mb-2 flex min-w-0 shrink-0 items-center gap-2 px-1 pt-1 md:mx-3 md:px-2">
        <h1 aria-label={title} className="min-w-0 flex-1">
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
            className="field-sizing-content cursor-pointer max-w-full truncate rounded-md bg-transparent px-2 py-1 text-lg font-semibold tracking-tight md:text-xl transition-colors hover:bg-interactive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring read-only:cursor-wait"
          />
        </h1>
        <div className="flex shrink-0 items-center gap-1">
          {isDemo ? (
            <Tooltip content={t("demoActionUnavailable")}>
              <Button
                variant="ghost"
                aria-disabled="true"
                aria-label={`${t("sharePlanner")} — ${t("demoActionUnavailable")}`}
                className="h-8 cursor-not-allowed gap-1.5 px-2 py-0 text-muted-foreground md:border-border">
                <Share2 className="size-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">{t("shareButton")}</span>
              </Button>
            </Tooltip>
          ) : (
            <SharePlannerDialog
              planId={documentPlanId}
              canManageMembers={canManageMembers}
              viewerUserId={viewerUserId}
            />
          )}
          <DateRangePicker
            iconOnly
            value={currentRange}
            onChange={handleRangeChange}
            className="size-8 shrink-0 rounded-lg p-0"
          />
          {isOwner && isDemo ? (
            <Tooltip content={t("demoActionUnavailable")}>
              <Button
                variant="ghost"
                aria-disabled="true"
                aria-label={`${t("deletePlanner")} — ${t("demoActionUnavailable")}`}
                className="size-8 cursor-not-allowed p-0 text-muted-foreground">
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </Tooltip>
          ) : isOwner ? (
            <DeletePlanDialog
              planId={documentPlanId}
              isOwner={isOwner}
              isDemo={isDemo}
              className="size-8 rounded-lg p-0"
            />
          ) : null}
        </div>
      </header>

      {titleSaving ? <output className="sr-only">{t("savingChanges")}</output> : null}
      {titleError ? (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm md:px-5">
          <p id="planner-title-error" role="alert" className="text-destructive-text">
            {t("plannerTitleSaveFailed")}
          </p>
          <Button variant="ghost" onClick={() => void handleTitleBlur()}>
            {t("retry")}
          </Button>
        </div>
      ) : null}

      {syncError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm md:px-5">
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
      <div className="mx-2 mb-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card md:mx-3 md:mb-3 md:flex-row">
        {desktop ? <div className="w-20 shrink-0 border-e bg-muted p-1.5">{navigation}</div> : null}
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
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
        {!desktop ? (
          <div className="shrink-0 px-3 pt-2 pb-[max(.75rem,env(safe-area-inset-bottom))]">{navigation}</div>
        ) : null}
      </div>

      <ActivityDialog
        key={selectedActivity?.id}
        activity={selectedActivity}
        isNew={Boolean(selection && "draft" in selection)}
        days={days}
        onSave={save}
        onDelete={deleteActivity}
        onClose={closeDialog}
        onDayChange={changeDay}
        onPositionChange={changePosition}
        destCoords={destCoords}
        isDemo={isDemo}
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
