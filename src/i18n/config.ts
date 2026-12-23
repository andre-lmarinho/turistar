export const locales = ["en", "pt-BR"] as const;
export type Locale = (typeof locales)[number];
/** Each language in its own words. */
export const localeLabels: Record<Locale, string> = {
  en: "English",
  "pt-BR": "Português (Brasil)",
};

export const localeCookie = "turistar_locale";
export function isLocale(value: unknown): value is Locale {
  return locales.some((locale) => locale === value);
}

export function resolveLocale(cookie: unknown, acceptLanguage: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  const preferences = (acceptLanguage ?? "")
    .split(",")
    .map((entry) => {
      const [tag, ...parameters] = entry.trim().split(";");
      const quality = parameters.find((parameter) => parameter.trim().toLowerCase().startsWith("q="));
      const weight = quality === undefined ? 1 : Number(quality.trim().slice(2));
      return { tag: tag.toLowerCase(), weight };
    })
    .filter(({ weight }) => Number.isFinite(weight) && weight > 0 && weight <= 1)
    .sort((a, b) => b.weight - a.weight);
  for (const { tag } of preferences) {
    const match = locales.find((locale) => locale.split("-")[0] === tag.split("-")[0]);
    if (match) return match;
  }
  return locales[0];
}
