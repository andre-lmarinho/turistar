import { useLocale } from "next-intl";
import { useState, useTransition } from "react";

import { setLocale } from "@/i18n/actions";
import { isLocale, localeLabels, locales } from "@/i18n/config";

export const languages = locales.map((value) => ({ value, label: localeLabels[value], lang: value }));

export function useLanguage() {
  const locale = useLocale();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function changeLanguage(value: string | null) {
    if (pending || !isLocale(value) || value === locale) return;
    setFailed(false);
    startTransition(async () => {
      try {
        await setLocale(value);
      } catch {
        setFailed(true);
      }
    });
  }

  return { locale, pending, failed, changeLanguage };
}
