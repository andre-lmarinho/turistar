"use client";

import { useTranslations } from "next-intl";
import { memo, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ACTIVITY_KINDS, type ActivityKind, activityKind } from "@/features/activity/lib/activityKind";
import { activityGroups } from "@/features/activity/lib/dayOperations";
import { routeOf } from "@/features/activity/lib/route";
import { firstAfter, isInOrder } from "@/features/activity/lib/schedule";
import { isStay, nextStay } from "@/features/activity/lib/stays";
import { type Activity, IDEAS_ID, TRANSPORT_KINDS } from "@/features/activity/types";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import { usePlaceSelection } from "@/features/search/hooks/usePlaceSelection";
import { type PlaceValues, placeValues } from "@/features/search/lib/placeValues";
import type { AutocompletePlace } from "@/features/search/types";
import type { Coordinates } from "@/lib/coordinates";
import { useMoney } from "@/modules/planner/hooks/useMoney";
import type { usePlannerDocument } from "@/modules/planner/hooks/usePlannerDocument";
import { Button, toggleStyles } from "@/ui/components/button";
import { Spinner } from "@/ui/components/display";
import { InputError, InputField, inputStyles, Label } from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  createDialog,
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { ActivityPhoto } from "./ActivityPhoto";
import { ActivityWhen } from "./ActivityWhen";
import {
  type ActivityDraft,
  createDraft,
  draftChanges,
  draftError,
  NO_KIND,
  trimDraft,
} from "./activityDraft";
import { StayDates } from "./StayDates";
import { TransportRoute } from "./TransportRoute";

type ActivityDialogPayload = { activityId: string } | { dayId: string };

export const { handle: activityDialogHandle, Trigger: ActivityDialogTrigger } =
  createDialog<ActivityDialogPayload>();

type ActivityDialogProps = Pick<
  ReturnType<typeof usePlannerDocument>,
  "days" | "ideas" | "createActivity" | "updateActivity" | "deleteActivity" | "moveActivity"
> & {
  planId: string;
  /** Visitors share the demo account, so a photo there would show to strangers. */
  isDemo: boolean;
  /** Places near the destination come first in the search. */
  destCoords: Coordinates | null;
  /** The city of the trip. The first transport goes there, and the last one leaves from there. */
  destination: string;
  /** Called with the day, or `IDEAS_ID`, that an activity was added or moved to. */
  onActivityDay: (dayId: string) => void;
};
type CloseGuard = (isEscape: boolean) => boolean;

const KINDS = {
  activity: {
    icon: "MapPin",
    add: "addActivity",
    edit: "editActivity",
    remove: "deleteActivity",
    confirmRemove: "deleteActivityConfirm",
    wherePlaceholder: "activityWherePlaceholder",
    start: "startTime",
    end: "endTime",
  },
  stay: {
    icon: "Hotel",
    add: "addStay",
    edit: "editStay",
    remove: "deleteStay",
    confirmRemove: "deleteStayConfirm",
    wherePlaceholder: "stayWherePlaceholder",
    start: "checkInTime",
    end: "checkOutTime",
  },
  transport: {
    icon: "Bus",
    add: "addTransport",
    edit: "editTransport",
    remove: "deleteTransport",
    confirmRemove: "deleteTransportConfirm",
    wherePlaceholder: "transportPlaceholder",
    start: "departureTime",
    end: "arrivalTime",
  },
} as const satisfies Record<ActivityKind, unknown>;

export const ActivityDialog = memo(function ActivityDialog(props: ActivityDialogProps) {
  const [open, setOpen] = useState(false);
  const guard = useRef<CloseGuard>(null);
  return (
    <Dialog
      handle={activityDialogHandle}
      open={open}
      onOpenChange={(next, details) => {
        if (
          !next &&
          details.reason !== "imperative-action" &&
          guard.current?.(details.reason === "escape-key") === false
        ) {
          details.cancel();
          return;
        }
        setOpen(next);
      }}>
      {({ payload }) =>
        open && payload ? (
          "dayId" in payload ? (
            <ActivityEditor
              key={`new:${payload.dayId}`}
              {...props}
              saved={null}
              openedDay={payload.dayId}
              guard={guard}
            />
          ) : (
            <SavedActivityEditor
              key={payload.activityId}
              {...props}
              activityId={payload.activityId}
              guard={guard}
            />
          )
        ) : null
      }
    </Dialog>
  );
});

function SavedActivityEditor({
  activityId,
  ...props
}: ActivityDialogProps & { activityId: string; guard: Ref<CloseGuard> }) {
  const group = activityGroups(props).find(({ activities }) =>
    activities.some(({ id }) => id === activityId)
  );
  const activity = group?.activities.find(({ id }) => id === activityId);
  // Base UI opens with the previous payload for one render, and that activity may be gone.
  const hadActivity = useRef(false);
  // biome-ignore lint/plugin/no-use-effect: closes the dialog when someone else deletes the activity.
  useEffect(() => {
    if (activity) hadActivity.current = true;
    else if (hadActivity.current) activityDialogHandle.close();
  }, [activity]);
  if (!group || !activity) return null;
  return <ActivityEditor {...props} saved={activity} openedDay={group.id} />;
}

function ActivityEditor({
  planId,
  isDemo,
  days,
  ideas,
  destCoords,
  destination,
  createActivity,
  updateActivity,
  deleteActivity,
  moveActivity,
  onActivityDay,
  saved,
  openedDay,
  guard,
}: ActivityDialogProps & {
  /** Null for a new activity. */
  saved: Activity | null;
  /** The day of the activity, or the one that a new activity starts on. It can be `IDEAS_ID`. */
  openedDay: string;
  guard: Ref<CloseGuard>;
}) {
  const isNew = saved === null;
  const [blank] = useState<Activity>(() => ({ id: crypto.randomUUID(), title: "" }));
  const activity = saved ?? blank;
  const [draftDay, setDraftDay] = useState(openedDay);
  const dayId = isNew ? draftDay : openedDay;
  const groups = activityGroups({ days, ideas });
  const onClose = () => activityDialogHandle.close();
  const t = useTranslations();
  const { symbol } = useMoney();
  const [draft, setDraft] = useState(() => createDraft(activity));
  const [detailsOpen, setDetailsOpen] = useState(Boolean(draft.budget || draft.description));
  const [saveError, setSaveError] = useState<"title" | "number" | "save" | null>(null);
  const [isSelectingPlace, setIsSelectingPlace] = useState(false);
  // Text a place filled in. Anything else in those fields was written by the traveler and is kept.
  const placeText = useRef({ title: "", description: "" });
  const lastSubmitted = useRef(draft);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { selectPlace, cancelSelection } = usePlaceSelection();

  const kind = activityKind(draft);
  const text = KINDS[kind];
  const isTransport = kind === "transport";
  const stopPlaceSelection = () => {
    cancelSelection();
    setIsSelectingPlace(false);
  };
  const keepsTitle =
    draft.title.trim() !== "" && draft.title !== (isTransport ? routeOf(draft) : placeText.current.title);
  const keepsNotes = draft.description.trim() !== "" && draft.description !== placeText.current.description;
  const updateDraft = (patch: Partial<ActivityDraft>) => {
    stopPlaceSelection();
    setSaveError(null);
    setDraft((previous) => ({ ...previous, ...patch }));
  };

  // A stay shows on all its days, so the person can keep looking at the one they were on.
  const followTo = (day: string) => {
    if (kind !== "stay") onActivityDay(day);
  };
  // The check-in time of a stay says nothing about the order of the day.
  const orderOf = (day: string) =>
    groups.find((group) => group.id === day)?.activities.filter((item) => !isStay(item)) ?? [];
  const beforeIn = (day: string, startTime: string) => {
    if (!isTransport || !startTime) return undefined;
    return firstAfter(
      orderOf(day).filter(({ id }) => id !== activity.id),
      startTime
    )?.id;
  };
  const changeDay = (day: string) => {
    if (isNew) setDraftDay(day);
    else if (day !== dayId) {
      moveActivity(activity.id, { toDayId: day, beforeActivityId: beforeIn(day, draft.startTime) });
      followTo(day);
    }
  };

  const commit = (next = draft) => {
    const values = trimDraft(next);
    setDraft(values);
    const error = draftError(values);
    setSaveError(error);
    if (error) return false;
    const changes = draftChanges(lastSubmitted.current, values);
    if (!changes) return true;
    if (isNew) {
      if (!createActivity(dayId, { ...activity, ...changes }, beforeIn(dayId, values.startTime))) {
        setSaveError("save");
        return false;
      }
      followTo(dayId);
    } else {
      updateActivity(activity.id, changes);
      const { startTime } = changes;
      if (isTransport && startTime && !isInOrder(orderOf(dayId), activity.id, startTime)) {
        moveActivity(activity.id, { toDayId: dayId, beforeActivityId: beforeIn(dayId, startTime) });
      }
    }
    lastSubmitted.current = values;
    return true;
  };
  const autosave = () => {
    if (!isNew) commit();
  };
  const commitAndClose = () => {
    stopPlaceSelection();
    if (commit()) onClose();
    else if (!draft.title.trim()) titleInputRef.current?.focus();
  };
  const revert = () => {
    stopPlaceSelection();
    setSaveError(null);
    setDraft(lastSubmitted.current);
  };
  const handlePlaceChange = async (value: string | AutocompletePlace) => {
    if (typeof value === "string") {
      updateDraft({ address: value, latitude: undefined, longitude: undefined });
      return;
    }
    const withPlace = (place: PlaceValues): ActivityDraft => {
      const description = place.description ?? "";
      placeText.current = { title: place.title, description };
      return {
        ...draft,
        ...place,
        title: keepsTitle ? draft.title : place.title,
        description: keepsNotes ? draft.description : description,
        // A photo always belongs to its place.
        imageUrl: place.imageUrl ?? "",
      };
    };
    setDraft(withPlace(placeValues(value)));
    setSaveError(null);
    setIsSelectingPlace(true);
    const place = await selectPlace(value);
    if (!place) return;
    setIsSelectingPlace(false);
    const next = withPlace(place);
    if (next.description) setDetailsOpen(true);
    if (isNew) setDraft(next);
    else commit(next);
  };

  useImperativeHandle(guard, () => (isEscape) => {
    stopPlaceSelection();
    if (isNew) return true;
    if (isEscape) {
      if (!draftChanges(lastSubmitted.current, draft)) return true;
      revert();
      return false;
    }
    const valid = commit();
    if (!valid && !draft.title.trim()) titleInputRef.current?.focus();
    return valid;
  });

  const changeKind = (next: ActivityKind) => {
    const stay = next === "stay" ? nextStay(days) : null;
    // A stay picks its own day, so leaving it goes back to the one the person opened.
    const day = stay?.checkIn ?? (kind === "stay" ? openedDay : dayId);
    setDraftDay(day);
    const patch: Partial<ActivityDraft> = { ...NO_KIND, nights: stay ? String(stay.nights) : "" };
    // A transport has two places, so the one place of the other kinds does not fit it.
    if (isTransport || next === "transport") {
      Object.assign(patch, { address: "", latitude: undefined, longitude: undefined, imageUrl: "" });
      if (!keepsTitle) patch.title = "";
      if (!keepsNotes) patch.description = "";
    }
    if (next === "transport") {
      patch.transport = TRANSPORT_KINDS[0];
      if (day === days[0]?.id) patch.destination = destination;
      else if (day === days.at(-1)?.id) patch.address = destination;
      if (!keepsTitle) patch.title = routeOf(patch);
    }
    updateDraft(patch);
  };
  const changeRoute = (route: Partial<Pick<ActivityDraft, "address" | "destination">>) => {
    updateDraft({ ...route, ...(!keepsTitle && { title: routeOf({ ...draft, ...route }) }) });
  };
  const changeStayDates = (checkIn: string, nights: number) => {
    stopPlaceSelection();
    if (isNew) updateDraft({ nights: String(nights) });
    // Without a title nothing is saved, and a move alone would change the check-out.
    else if (!commit({ ...draft, nights: String(nights) })) return;
    changeDay(checkIn);
  };

  const isIdea = dayId === IDEAS_ID;
  const addLabel = t(isIdea ? "addIdea" : text.add);

  return (
    <DialogContent
      ref={contentRef}
      initialFocus={isNew ? titleInputRef : contentRef}
      className="scrollbar-thin [scrollbar-color:var(--border)_transparent] flex max-w-xl flex-col scroll-pb-20 max-md:w-[calc(100%-1rem)]"
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.nativeEvent.isComposing || event.key !== "Enter") return;
        const target = event.target;
        if (
          target instanceof HTMLInputElement ||
          (target instanceof HTMLTextAreaElement && (event.ctrlKey || event.metaKey))
        ) {
          event.preventDefault();
          commitAndClose();
        }
      }}>
      <DialogHeader
        title={isNew ? addLabel : t(text.edit)}
        description={t(isNew ? "newActivityDescription" : "editActivityDescription")}>
        <input
          id="title"
          ref={titleInputRef}
          data-testid="activity-title"
          name="title"
          aria-label={t("activityTitle")}
          value={draft.title}
          onChange={(event) => updateDraft({ title: event.target.value })}
          onBlur={autosave}
          onKeyDown={(event) => {
            if (isNew || event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              event.stopPropagation();
              if (isSelectingPlace) commitAndClose();
              else commit();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              setSaveError(null);
              setDraft((previous) => ({ ...previous, title: lastSubmitted.current.title }));
            }
          }}
          placeholder={t(isNew && kind === "activity" ? "activityTitleHint" : "activityTitle")}
          required
          aria-invalid={saveError === "title" || undefined}
          aria-describedby={saveError === "title" ? "activity-save-error" : undefined}
          className="heading-compact block min-w-0 flex-1 cursor-pointer truncate rounded-md bg-transparent p-1.5 -ml-1.5 transition-colors hover:bg-interactive-hover focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring"
        />
      </DialogHeader>

      {saveError === "title" ? (
        <div className="px-4 sm:px-5">
          <InputError id="activity-save-error" message={t("activityTitleRequired")} />
        </div>
      ) : null}

      <div className="@container grid gap-5 px-4 pt-2 pb-4 sm:px-5">
        {isNew && openedDay !== IDEAS_ID && (
          <fieldset aria-label={t("addKind")} className="flex min-w-0 flex-wrap gap-1 max-sm:[&_svg]:hidden">
            {ACTIVITY_KINDS.map((option) => (
              <Button
                key={option}
                icon={KINDS[option].icon}
                variant="ghost"
                aria-pressed={option === kind}
                onClick={() => option !== kind && changeKind(option)}
                className={cn(toggleStyles, "text-muted-foreground")}>
                {t(option)}
              </Button>
            ))}
          </fieldset>
        )}

        {draft.transport ? (
          <TransportRoute
            kind={draft.transport}
            from={draft.address}
            to={draft.destination}
            destCoords={destCoords}
            onKindChange={(transport) => {
              if (isNew) updateDraft({ transport });
              else commit({ ...draft, transport });
            }}
            onRouteChange={changeRoute}
            onBlur={autosave}
          />
        ) : (
          <section>
            <Label htmlFor="activity-place">{t("activityWhere")}</Label>
            <PlaceSearchInput
              id="activity-place"
              name="place"
              placeholder={t(text.wherePlaceholder)}
              value={draft.address}
              onChange={handlePlaceChange}
              onBlur={() => !isSelectingPlace && autosave()}
              near={destCoords}
              source="search"
            />
            {isSelectingPlace ? (
              <output className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner className="size-4" />
                {t("loadingPlaceDetails")}
              </output>
            ) : null}
          </section>
        )}

        {kind === "stay" ? (
          <StayDates
            days={days}
            checkIn={dayId}
            nights={Number(draft.nights)}
            checkInTime={draft.startTime}
            checkOutTime={draft.checkOutTime}
            onDatesChange={changeStayDates}
            onTimesChange={updateDraft}
            onBlur={autosave}
          />
        ) : (
          <ActivityWhen
            days={days}
            dayId={dayId}
            startTime={draft.startTime}
            startLabel={t(text.start)}
            endLabel={t(text.end)}
            duration={draft.duration}
            onDayChange={changeDay}
            onTimesChange={updateDraft}
            onBlur={autosave}
          />
        )}

        {kind !== "activity" && (
          <InputField
            id="booking-code"
            name="bookingCode"
            label={t("bookingCode")}
            value={draft.bookingCode}
            onChange={(event) => updateDraft({ bookingCode: event.target.value })}
            onBlur={autosave}
            autoComplete="off"
          />
        )}

        <details
          open={detailsOpen || saveError === "number"}
          onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
          className="group">
          <summary
            data-testid="activity-details"
            className="cursor-pointer rounded-md py-1 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            {t("activityDetails")}
          </summary>
          <div className="mt-3 grid gap-4">
            <section>
              <InputField
                id="budget"
                name="budget"
                label={t("budgetLabel")}
                addOnPrefix={symbol}
                type="number"
                value={draft.budget}
                onChange={(event) => updateDraft({ budget: event.target.value })}
                onBlur={autosave}
                aria-label={t("budgetAmount")}
                aria-invalid={saveError === "number" || undefined}
                aria-describedby={saveError === "number" ? "activity-budget-error" : undefined}
                min={0}
                step="any"
                inputMode="decimal"
                className="tabular-nums"
              />
              {saveError === "number" ? (
                <InputError id="activity-budget-error" message={t("activityNumberInvalid")} />
              ) : null}
              {isIdea && Number(draft.budget) > 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t("ideaBudgetHint")}</p>
              ) : null}
            </section>

            <section>
              <Label htmlFor="activity-notes">{t("activityNotes")}</Label>
              <textarea
                id="activity-notes"
                data-testid="activity-notes"
                name="notes"
                value={draft.description}
                onChange={(event) => updateDraft({ description: event.target.value })}
                onBlur={autosave}
                placeholder={t("addNotesPlaceholder")}
                rows={3}
                className={cn(inputStyles, "min-h-20 resize-y py-2")}
              />
            </section>
          </div>
        </details>

        {!isNew && kind === "activity" && (
          <ActivityPhoto
            planId={planId}
            activity={activity}
            canChange={!isDemo}
            onChange={(photo) => updateActivity(activity.id, { photo })}
          />
        )}
      </div>

      {saveError === "save" ? (
        <div className="px-4 pt-2">
          <InputError id="activity-save-error" message={t("activitySaveFailed")} />
        </div>
      ) : null}
      <div className="sticky bottom-0 z-10 flex shrink-0 items-center gap-2 border-t bg-popover p-4">
        {!isNew ? (
          <ConfirmationDialog
            title={t("deleteAction")}
            description={t(text.confirmRemove)}
            confirmLabel={t("deleteAction")}
            errorMessage={t("activitySaveFailed")}
            onConfirm={() => deleteActivity(activity.id)}
            trigger={
              <Button
                icon="Trash2"
                data-testid="activity-delete-trigger"
                variant="ghost"
                className="text-muted-foreground">
                {t(text.remove)}
              </Button>
            }
          />
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              revert();
              onClose();
            }}>
            {t("cancel")}
          </Button>
          <Button data-testid="activity-submit" onClick={commitAndClose}>
            {isNew ? addLabel : t("done")}
          </Button>
        </div>
      </div>
    </DialogContent>
  );
}
