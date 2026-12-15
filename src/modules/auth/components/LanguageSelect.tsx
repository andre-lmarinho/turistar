"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { isLocale } from "@/i18n/config";
import { Globe2, Spinner } from "@/ui/components/display";
import { InputError, Select } from "@/ui/components/inputs";
import { cn } from "@/ui/utils/cn";

export const languages = [
  { value: "en", label: "English", lang: "en" },
  { value: "pt-BR", label: "Português (Brasil)", lang: "pt-BR" },
];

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

export function LanguageSelect({ className }: { className?: string }) {
  const { locale, pending, failed, changeLanguage } = useLanguage();
  const t = useTranslations();
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Select
        options={languages}
        value={locale}
        valueLang={locale}
        readOnly={pending}
        modal={false}
        onValueChange={changeLanguage}
        aria-label={t("language")}
        className="w-auto max-w-full gap-2.5 rounded-md text-sm font-medium"
        leadingIcon={<Globe2 className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />}
        endAdornment={pending ? <Spinner className="size-3.5 shrink-0" /> : undefined}
        triggerProps={{
          "aria-busy": pending,
          "aria-describedby": failed ? `${id}-error` : undefined,
        }}
        positionerProps={{ sideOffset: 8, align: "end", alignItemWithTrigger: false }}
      />
      {failed ? <InputError id={`${id}-error`} message={t("languageError")} /> : null}
    </div>
  );
}
