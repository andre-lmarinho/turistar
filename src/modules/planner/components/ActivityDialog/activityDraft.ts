import type { Activity, TransportKind } from "@/features/activity/types";

/** An activity while someone edits it. An empty text means that the activity has no such thing. */
export type ActivityDraft = Pick<Activity, "title" | "latitude" | "longitude"> & {
  description: string;
  address: string;
  imageUrl: string;
  startTime: string;
  duration: string;
  budget: string;
  nights: string;
  checkOutTime: string;
  bookingCode: string;
  transport: TransportKind | "";
  destination: string;
};

/** What does not carry over when the person changes the kind of a new activity. */
export const NO_KIND = {
  nights: "",
  startTime: "",
  duration: "",
  checkOutTime: "",
  bookingCode: "",
  transport: "",
  destination: "",
} as const;

const NUMBER_FIELDS = ["duration", "budget", "nights"];

export function createDraft(activity: Activity): ActivityDraft {
  return {
    title: activity.title,
    latitude: activity.latitude,
    longitude: activity.longitude,
    description: activity.description ?? "",
    address: activity.address ?? "",
    imageUrl: activity.imageUrl ?? "",
    startTime: activity.startTime ?? "",
    duration: activity.duration ? String(activity.duration) : "",
    budget: activity.budget != null ? String(activity.budget) : "",
    nights: activity.nights ? String(activity.nights) : "",
    checkOutTime: activity.checkOutTime ?? "",
    bookingCode: activity.bookingCode ?? "",
    transport: activity.transport ?? "",
    destination: activity.destination ?? "",
  };
}

export const trimDraft = (draft: ActivityDraft): ActivityDraft => ({
  ...draft,
  title: draft.title.trim(),
  address: draft.address.trim(),
  destination: draft.destination.trim(),
});

/** The field that keeps a draft from being saved. */
export function draftError({ title, duration, budget }: ActivityDraft): "title" | "number" | null {
  if (!title.trim()) return "title";
  const isAmount = (value: string) => Number.isFinite(Number(value)) && Number(value) >= 0;
  return isAmount(duration) && isAmount(budget) ? null : "number";
}

/** What changed since the last save, as the activity stores it. Null when nothing did. */
export function draftChanges(saved: ActivityDraft, draft: ActivityDraft): Partial<Activity> | null {
  const changed = Object.entries(draft).filter(([key, value]) => value !== saved[key as keyof ActivityDraft]);
  if (!changed.length) return null;
  return Object.fromEntries(
    changed.map(([key, value]) => [key, NUMBER_FIELDS.includes(key) ? Number(value) : value])
  );
}
