"use client";

import { useFormatter, useTranslations } from "next-intl";
import { memo, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { activityGroups } from "@/features/activity/lib/dayOperations";
import { routeOf } from "@/features/activity/lib/route";
import {
  firstAfter,
  getActivityDuration,
  getActivityEndTime,
  isInOrder,
} from "@/features/activity/lib/schedule";
import { isStay, nextStay } from "@/features/activity/lib/stays";
import { type Activity, IDEAS_ID, TRANSPORT_KINDS, type TransportKind } from "@/features/activity/types";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import { usePlaceSelection } from "@/features/search/hooks/usePlaceSelection";
import { type PlaceValues, placeValues } from "@/features/search/lib/placeValues";
import type { AutocompletePlace } from "@/features/search/types";
import type { Coordinates } from "@/lib/coordinates";
import { Button, toggleStyles } from "@/ui/components/button";
import { ArrowRight, Spinner } from "@/ui/components/display";
import {
  Input,
  InputError,
  InputField,
  inputStyles,
  Label,
  labelStyles,
  Select,
} from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  createDialog,
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";
import { useGroupOptions } from "../hooks/useGroupOptions";
import { useMoney } from "../hooks/useMoney";
import type { usePlannerDocument } from "../hooks/usePlannerDocument";
import { formatTripDay } from "../lib/tripDay";
import { ActivityPhoto } from "./ActivityPhoto";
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

type ActivityDraft = Pick<Activity, "title" | "latitude" | "longitude"> & {
  description: string;
  address: string;
  imageUrl: string;
  startTime: string;
  duration: string;
  budget: string;
  /** Empty when it is not a stay. */
  nights: string;
  checkOutTime: string;
  bookingCode: string;
  /** Empty when it is not a transport. */
  transport: TransportKind | "";
  destination: string;
};

const KINDS = {
  activity: {
    icon: "MapPin",
    label: "activity",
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
    label: "stay",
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
    label: "transport",
    add: "addTransport",
    edit: "editTransport",
    remove: "deleteTransport",
    confirmRemove: "deleteTransportConfirm",
    wherePlaceholder: "transportPlaceholder",
    start: "departureTime",
    end: "arrivalTime",
  },
} as const;

type Kind = (typeof KINDS)[keyof typeof KINDS];

function kindOf({ transport, nights }: ActivityDraft): Kind {
  if (transport) return KINDS.transport;
  return nights ? KINDS.stay : KINDS.activity;
}

/** What does not carry over when the person changes the kind of a new activity. */
const NO_KIND = {
  nights: "",
  startTime: "",
  duration: "",
  checkOutTime: "",
  bookingCode: "",
  transport: "",
  destination: "",
} as const;
const NUMBER_FIELDS = ["duration", "budget", "nights"];

function createDraft(activity: Activity | null): ActivityDraft {
  return {
    title: activity?.title ?? "",
    latitude: activity?.latitude,
    longitude: activity?.longitude,
    description: activity?.description ?? "",
    address: activity?.address ?? "",
    imageUrl: activity?.imageUrl ?? "",
    startTime: activity?.startTime ?? "",
    duration: activity?.duration ? String(activity.duration) : "",
    budget: activity?.budget != null ? String(activity.budget) : "",
    nights: activity?.nights ? String(activity.nights) : "",
    checkOutTime: activity?.checkOutTime ?? "",
    bookingCode: activity?.bookingCode ?? "",
    transport: activity?.transport ?? "",
    destination: activity?.destination ?? "",
  };
}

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
          <ActivityEditor
            key={"dayId" in payload ? `new:${payload.dayId}` : payload.activityId}
            {...props}
            payload={payload}
            guard={guard}
          />
        ) : null
      }
    </Dialog>
  );
});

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
  payload,
  guard,
}: ActivityDialogProps & {
  payload: Parameters<typeof activityDialogHandle.openWithPayload>[0];
  guard: Ref<CloseGuard>;
}) {
  const isNew = "dayId" in payload;
  const [blank] = useState<Activity>(() => ({ id: `act-${crypto.randomUUID()}`, title: "" }));
  const payloadDay = isNew ? payload.dayId : "";
  const [draftDay, setDraftDay] = useState(payloadDay);
  const groups = activityGroups({ days, ideas });
  const currentGroup = isNew
    ? groups.find((group) => group.id === draftDay)
    : groups.find((group) => group.activities.some((item) => item.id === payload.activityId));
  const activity = isNew
    ? blank
    : (currentGroup?.activities.find((item) => item.id === payload.activityId) ?? null);
  // Base UI opens with the previous payload for one render, and that activity may be gone.
  const hadActivity = useRef(false);
  // biome-ignore lint/plugin/no-use-effect: closes the dialog when someone else deletes the activity.
  useEffect(() => {
    if (activity) hadActivity.current = true;
    else if (!isNew && hadActivity.current) activityDialogHandle.close();
  }, [isNew, activity]);
  const onClose = () => activityDialogHandle.close();
  const t = useTranslations();
  const format = useFormatter();
  const { symbol } = useMoney();
  const groupOptions = useGroupOptions(days);
  const [draft, setDraft] = useState(() => createDraft(activity));
  const [saveError, setSaveError] = useState<"title" | "number" | "save" | null>(null);
  const [isSelectingPlace, setIsSelectingPlace] = useState(false);
  // Text a place filled in. Anything else in those fields was written by the traveler and is kept.
  const placeText = useRef({ title: "", description: "" });
  const lastSubmitted = useRef(draft);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { selectPlace, cancelSelection } = usePlaceSelection();

  const kind = kindOf(draft);
  const isTransport = kind === KINDS.transport;
  const endTime = getActivityEndTime(draft.startTime, draft.duration);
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
  const followTo = (dayId: string) => {
    if (kind !== KINDS.stay) onActivityDay(dayId);
  };
  // The check-in time of a stay says nothing about the order of the day.
  const orderOf = (dayId: string) =>
    groups.find((group) => group.id === dayId)?.activities.filter((item) => !isStay(item)) ?? [];
  /** A transport goes where its time says. Anything else goes last. */
  const beforeIn = (dayId: string, startTime: string) => {
    if (!isTransport || !startTime) return undefined;
    return firstAfter(
      orderOf(dayId).filter(({ id }) => id !== activity?.id),
      startTime
    )?.id;
  };
  const changeDay = (dayId: string) => {
    if (isNew) setDraftDay(dayId);
    else if (activity && dayId !== currentGroup?.id) {
      moveActivity(activity.id, { toDayId: dayId, beforeActivityId: beforeIn(dayId, draft.startTime) });
      followTo(dayId);
    }
  };

  const commit = (next = draft) => {
    const values = {
      ...next,
      title: next.title.trim(),
      address: next.address.trim(),
      destination: next.destination.trim(),
    };
    setDraft(values);
    if (!values.title) {
      setSaveError("title");
      return false;
    }
    if (
      [values.duration, values.budget].some((value) => !Number.isFinite(Number(value)) || Number(value) < 0)
    ) {
      setSaveError("number");
      return false;
    }
    setSaveError(null);
    if (JSON.stringify(values) === JSON.stringify(lastSubmitted.current)) return true;
    const patch: Partial<Activity> = Object.fromEntries(
      Object.entries(values)
        .filter(([key, value]) => value !== lastSubmitted.current[key as keyof ActivityDraft])
        .map(([key, value]) => [key, NUMBER_FIELDS.includes(key) ? Number(value) : value])
    );
    if (!activity) return false;
    if (isNew && !createActivity(draftDay, { ...activity, ...patch }, beforeIn(draftDay, values.startTime))) {
      setSaveError("save");
      return false;
    }
    if (isNew) followTo(draftDay);
    else {
      updateActivity(activity.id, patch);
      const { startTime } = patch;
      const dayId = currentGroup?.id;
      if (isTransport && startTime && dayId && !isInOrder(orderOf(dayId), activity.id, startTime)) {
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
    if (isNew) setDraft(next);
    else commit(next);
  };

  useImperativeHandle(guard, () => (isEscape) => {
    stopPlaceSelection();
    if (isNew) return true;
    if (isEscape) {
      if (JSON.stringify(draft) === JSON.stringify(lastSubmitted.current)) return true;
      revert();
      return false;
    }
    const valid = commit();
    if (!valid && !draft.title.trim()) titleInputRef.current?.focus();
    return valid;
  });
  if (!activity) return null;

  const changeKind = (next: Kind) => {
    const stay = next === KINDS.stay ? nextStay(days) : null;
    // A stay picks its own day, so leaving it goes back to the one the person opened.
    const day = stay?.checkIn ?? (kind === KINDS.stay ? payloadDay : draftDay);
    setDraftDay(day);
    const patch: Partial<ActivityDraft> = { ...NO_KIND, nights: stay ? String(stay.nights) : "" };
    // A transport has two places, so the one place of the other kinds does not fit it.
    if (isTransport || next === KINDS.transport) {
      Object.assign(patch, { address: "", latitude: undefined, longitude: undefined, imageUrl: "" });
      if (!keepsTitle) patch.title = "";
      if (!keepsNotes) patch.description = "";
    }
    if (next === KINDS.transport) {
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

  const isIdea = currentGroup?.id === IDEAS_ID;
  let dayLabel = t(isIdea ? "ideas" : "changeDay");
  if (currentGroup && !isIdea) {
    dayLabel = formatTripDay(format, currentGroup.id, { weekday: "long", day: "numeric", month: "long" });
  }
  const addLabel = t(isIdea ? "addIdea" : kind.add);

  return (
    <DialogContent
      ref={contentRef}
      initialFocus={isNew ? titleInputRef : contentRef}
      className="scrollbar-thin [scrollbar-color:var(--border)_transparent] flex max-w-xl flex-col max-md:w-[calc(100%-1rem)]"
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
        title={isNew ? addLabel : t(kind.edit)}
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
          placeholder={t("activityTitle")}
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
        {isNew && payloadDay !== IDEAS_ID && (
          <fieldset aria-label={t("addKind")} className="flex min-w-0 flex-wrap gap-1 max-sm:[&_svg]:hidden">
            {Object.values(KINDS).map((option) => (
              <Button
                key={option.label}
                icon={option.icon}
                variant="ghost"
                aria-pressed={option === kind}
                onClick={() => option !== kind && changeKind(option)}
                className={cn(toggleStyles, "text-muted-foreground")}>
                {t(option.label)}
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
              placeholder={t(kind.wherePlaceholder)}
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

        {kind === KINDS.stay && currentGroup ? (
          <StayDates
            days={days}
            checkIn={currentGroup.id}
            nights={Number(draft.nights)}
            checkInTime={draft.startTime}
            checkOutTime={draft.checkOutTime}
            onDatesChange={changeStayDates}
            onTimesChange={updateDraft}
            onBlur={autosave}
          />
        ) : (
          <fieldset className="min-w-0">
            <legend className={labelStyles}>{t("activityWhen")}</legend>
            <div className="rounded-md border border-border bg-input-background @md:flex">
              <Select
                options={groupOptions}
                value={currentGroup?.id ?? ""}
                onValueChange={(dayId) => dayId !== null && changeDay(dayId)}
                aria-label={`${t("changeDay")}: ${dayLabel}`}
                className="border-transparent bg-transparent @md:w-auto @md:flex-1"
                positionerProps={{ align: "start", sideOffset: 8 }}
              />
              <div className="flex items-center border-t border-border @md:border-t-0 @md:border-s">
                <Input
                  id="start-time"
                  name="startTime"
                  aria-label={t(kind.start)}
                  type="time"
                  step={60}
                  value={draft.startTime}
                  onChange={(event) => {
                    const startTime = event.target.value;
                    updateDraft({ startTime, ...(!startTime ? { duration: "" } : {}) });
                  }}
                  onBlur={autosave}
                  className="w-auto border-transparent bg-transparent tabular-nums"
                />
                {draft.startTime ? (
                  <>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <Input
                      id="end-time"
                      name="endTime"
                      aria-label={t(kind.end)}
                      type="time"
                      step={60}
                      value={endTime}
                      onChange={(event) =>
                        updateDraft({ duration: getActivityDuration(draft.startTime, event.target.value) })
                      }
                      onBlur={autosave}
                      className="w-auto border-transparent bg-transparent tabular-nums"
                    />
                  </>
                ) : null}
              </div>
            </div>
          </fieldset>
        )}

        {kind !== KINDS.activity && (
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

        {!isNew && kind === KINDS.activity && (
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
      <div className="flex shrink-0 items-center gap-2 p-4">
        {!isNew ? (
          <ConfirmationDialog
            title={t("deleteAction")}
            description={t(kind.confirmRemove)}
            confirmLabel={t("deleteAction")}
            errorMessage={t("activitySaveFailed")}
            onConfirm={() => deleteActivity(activity.id)}
            trigger={
              <Button
                icon="Trash2"
                data-testid="activity-delete-trigger"
                variant="ghost"
                className="text-muted-foreground">
                {t(kind.remove)}
              </Button>
            }
          />
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              revert();
              onClose();
            }}>
            {t("cancel")}
          </Button>
          <Button type="button" data-testid="activity-submit" onClick={commitAndClose}>
            {isNew ? addLabel : t("done")}
          </Button>
        </div>
      </div>
    </DialogContent>
  );
}
