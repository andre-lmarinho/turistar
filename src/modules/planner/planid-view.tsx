"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { FocusEvent } from "react";
import { startTransition, useCallback, useEffect, useMemo, useOptimistic, useRef, useState } from "react";

import { createBlankActivity } from "@/features/activity/lib/placeholders";
import type { Activity } from "@/features/activity/types";
import type { PlannerExperience } from "@/features/plan/services/PlanService";

import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button";
import { ConfirmationDialog } from "@/ui/components/dialog";
import type { LucideIcon } from "@/ui/components/icon";
import { Calendar, DollarSign, Kanban, Map as MapIcon, Settings, Share2 } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading";
import { Tooltip } from "@/ui/components/tooltip";

import { ActivityDialog } from "./components/ActivityDialog";
import { type SettingsSection, TripSettingsDialog } from "./components/TripSettingsDialog";
import { usePlannerDocument } from "./hooks/usePlannerDocument";

import { BoardView } from "./views/BoardView";
import { BudgetView } from "./views/BudgetView";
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
            data-mode-option={mode}
            onClick={() => onChange(mode)}
            className={`min-w-0 flex-1 flex-col gap-1 rounded-full px-2 py-1.5 text-xs text-muted-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary-hover md:flex-none md:rounded-lg md:px-1 md:py-2 md:aria-pressed:bg-interactive-active md:aria-pressed:text-foreground md:aria-pressed:hover:bg-interactive-active ${mode === "kanban" ? "max-md:hidden" : ""} ${mode === "map" ? "md:hidden" : ""}`}>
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
  const [section, setSection] = useState<SettingsSection | null>(null);
  const router = useRouter();
  const [mode, setMode] = useState<PlannerMode>("overview");
  const [dayId, setDayId] = useState<string | null>(null);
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
  } = usePlannerDocument({
    initialDays,
    planId,
    dest: trip.destination,
    coordinates: trip.coordinates,
    viewerUserId,
  });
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
  const updatePlanMutation = trpc.viewer.plan.update.useMutation();

  const handleFallbackAdd = useCallback((dayId: string) => {
    const activity = createBlankActivity();
    setSelection({ draft: activity, dayId });
  }, []);

  useEffect(() => {
    document.title = `${title}${t("turistarAppSuffix")}`;
  }, [title, t]);

  const saveTitle = async (value = title) => {
    if (titleRequestPending.current) return;
    const nextTitle = value.trim();
    if (!nextTitle) {
      setTitle(savedTitle.current);
      setTitleError(false);
      return;
    }
    if (nextTitle === savedTitle.current) {
      setTitle(nextTitle);
      return true;
    }
    titleRequestPending.current = true;
    setTitleSaving(true);
    setTitleError(false);
    try {
      await updatePlanMutation.mutateAsync({ planId: documentPlanId, title: nextTitle });
      setTitle(nextTitle);
      savedTitle.current = nextTitle;
      router.refresh();
      return true;
    } catch {
      setTitleError(true);
    } finally {
      titleRequestPending.current = false;
      setTitleSaving(false);
    }
  };

  const navigation = (
    <PlannerNavigation value={mode} modes={["overview", "kanban", "map", "budget"]} onChange={setMode} />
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
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background outline-none">
      <div className="mx-2 mb-2 flex min-w-0 shrink-0 items-center gap-2 px-1 pt-1 md:mx-3 md:px-2">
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
            onBlur={() => void saveTitle()}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) void saveTitle();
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
          <Tooltip content={t("sharePlanner")} className="md:hidden">
            <Button
              variant="ghost"
              aria-label={t("sharePlanner")}
              aria-haspopup="dialog"
              className="h-8 px-2"
              onClick={() => setSection("sharing")}>
              <Share2 className="size-4" />
              <span className="hidden md:inline">{t("shareButton")}</span>
            </Button>
          </Tooltip>
          <Tooltip content={t("tripSettings")}>
            <Button
              variant="ghost"
              aria-label={t("tripSettings")}
              aria-haspopup="dialog"
              className="size-8 p-0"
              onClick={() => setSection("general")}>
              <Settings className="size-4" />
            </Button>
          </Tooltip>
          {section && (
            <TripSettingsDialog
              trip={trip}
              initialSection={section}
              onClose={() => setSection(null)}
              title={savedTitle.current}
              titleSaving={titleSaving}
              saveTitle={saveTitle}
              range={currentRange}
              datesBusy={isPending || isLoading || hasPendingChanges || !!syncError}
              datesSyncFailed={!!syncError}
              onRangeChange={handleRangeChange}
              onSaved={(patch) => {
                startTransition(() => {
                  applyMetadata(patch);
                  router.refresh();
                });
              }}
            />
          )}
        </div>
      </div>

      {titleSaving ? <output className="sr-only">{t("savingChanges")}</output> : null}
      {titleError ? (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm md:px-5">
          <p id="planner-title-error" role="alert" className="text-destructive-text">
            {t("plannerTitleSaveFailed")}
          </p>
          <Button variant="ghost" onClick={() => void saveTitle()}>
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
                setSelection(null);
              }}
            />
          ) : null}
        </div>
      ) : null}
      {!syncError && isPending ? <output className="sr-only">{t("savingChanges")}</output> : null}
      <div className="mx-2 mb-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card md:mx-3 md:mb-3 md:flex-row">
        <div className="order-last shrink-0 px-3 pt-2 pb-[max(.75rem,env(safe-area-inset-bottom))] md:order-0 md:border-e md:bg-muted md:p-1.5">
          {navigation}
        </div>
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {mode === "overview" ? (
            <>
              <TripView {...activityActions} selectedDayId={dayId} onSelectDay={setDayId} />
              <div className="hidden min-w-0 flex-1 md:block">
                <MapView
                  days={days}
                  destCoords={destCoords}
                  onActivitySelect={selectActivity}
                  className="h-full"
                />
              </div>
            </>
          ) : null}
          {mode === "map" ? (
            <MapView
              days={days}
              destCoords={destCoords}
              onActivitySelect={selectActivity}
              className="h-full w-full"
            />
          ) : null}
          {mode === "kanban" ? (
            <>
              <div className="hidden min-h-0 min-w-0 flex-1 md:flex">
                <BoardView {...activityActions} />
              </div>
              <div className="min-h-0 min-w-0 flex-1 md:hidden">
                <MapView
                  days={days}
                  destCoords={destCoords}
                  onActivitySelect={selectActivity}
                  className="h-full"
                />
              </div>
            </>
          ) : null}
          <div className={mode === "budget" ? "min-h-0 min-w-0 flex-1" : "hidden"}>
            <BudgetView
              active={mode === "budget"}
              planId={documentPlanId}
              days={days}
              initialEntries={initialEntries}
            />
          </div>
        </div>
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
