"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { isLocale } from "@/i18n/config";
import { Globe2, Spinner } from "@/ui/components/display";
import { InputError, Select } from "@/ui/components/inputs";

const languages = [
  { value: "en", label: "English", lang: "en" },
  { value: "pt-BR", label: "Português (Brasil)", lang: "pt-BR" },
];
export function LanguageSelect({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <div className={className ?? "fixed top-4 right-4 z-50 flex flex-col items-end gap-2"}>
      <Select
        options={languages}
        value={locale}
        valueLang={locale}
        readOnly={pending}
        modal={false}
        onValueChange={(value) => {
          if (!isLocale(value) || value === locale) return;
          setFailed(false);
          startTransition(async () => {
            try {
              await setLocale(value);
            } catch {
              setFailed(true);
            }
          });
        }}
        aria-label={t("language")}
        className="w-auto min-w-44 gap-2.5 rounded-md px-3 text-sm font-medium"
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
