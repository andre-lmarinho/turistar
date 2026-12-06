import type { Activity } from "../types";

export function generateActivityId(): string {
  return `act-${crypto.randomUUID()}`;
}

export function createBlankActivity(): Activity {
  return {
    id: generateActivityId(),
    title: "",
    description: "",
    duration: 0,
    budget: 0,
    category: "",
  };
}

export function sanitizeTitle(title: string | null | undefined, fallback = "Untitled activity"): string {
  const trimmed = title?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}
