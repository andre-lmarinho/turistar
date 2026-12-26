import type { Locale } from "@/i18n/config";

/** A new trip starts with the currency that its creator most likely uses. */
export const DEFAULT_CURRENCY: Record<Locale, string> = { en: "USD", "pt-BR": "BRL" };
