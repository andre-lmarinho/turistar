"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useId } from "react";

import { languages, useLanguage } from "@/modules/auth/components/LanguageSelect";
import { InputError } from "@/ui/components/inputs";

/** These choices apply at once, so they need no save button. */
export function AccountPreferences() {
  const t = useTranslations();
  const { theme, setTheme } = useTheme();
  const { locale, pending, failed, changeLanguage } = useLanguage();

  return (
    <>
      <Choices
        legend={t("appearance")}
        value={theme ?? "system"}
        options={[
          { value: "system", label: t("themeSystem") },
          { value: "light", label: t("themeLight") },
          { value: "dark", label: t("themeDark") },
        ]}
        onChange={setTheme}
      />
      <Choices
        legend={t("language")}
        value={locale}
        options={languages}
        pending={pending}
        error={failed ? t("languageError") : undefined}
        onChange={changeLanguage}
      />
    </>
  );
}

type ChoicesProps = {
  legend: string;
  value: string;
  options: { value: string; label: string; lang?: string }[];
  pending?: boolean;
  error?: string;
  onChange: (value: string) => void;
};

function Choices({ legend, value, options, pending, error, onChange }: ChoicesProps) {
  const id = useId();

  return (
    <fieldset className="min-w-0" aria-busy={pending} aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="text-foreground mb-2 block text-sm/5 font-medium">{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              lang={option.lang}
              className="flex min-h-8.5 items-center justify-center rounded-md border px-2 py-1.5 text-center text-sm hover:border-foreground/25 peer-checked:border-foreground peer-checked:bg-muted peer-checked:font-semibold peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {error ? <InputError id={`${id}-error`} message={error} /> : null}
    </fieldset>
  );
}
