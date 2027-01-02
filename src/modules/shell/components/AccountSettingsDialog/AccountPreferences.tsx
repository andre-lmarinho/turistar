"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useId } from "react";
import { languages, useLanguage } from "@/modules/shell/hooks/useLanguage";
import { Monitor, Moon, Sun } from "@/ui/components/display";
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
          { value: "system", label: t("themeSystem"), icon: Monitor },
          { value: "light", label: t("themeLight"), icon: Sun },
          { value: "dark", label: t("themeDark"), icon: Moon },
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
  options: { value: string; label: string; lang?: string; icon?: typeof Sun }[];
  pending?: boolean;
  error?: string;
  onChange: (value: string) => void;
};

function Choices({ legend, value, options, pending, error, onChange }: ChoicesProps) {
  const id = useId();

  return (
    <fieldset
      className="grid min-w-0 gap-2 sm:grid-cols-[7rem_1fr] sm:items-center"
      aria-labelledby={`${id}-legend`}
      aria-busy={pending}
      aria-describedby={error ? `${id}-error` : undefined}>
      {/* A legend cannot be on the row of its options. */}
      <p id={`${id}-legend`} className="text-sm/5 font-medium text-foreground">
        {legend}
      </p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,4.75rem),1fr))] gap-2">
        {options.map(({ icon: Icon, ...option }) => (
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
              className="flex min-h-11 items-center justify-center gap-2 rounded-md border px-2 py-1.5 text-center text-sm hover:border-foreground/25 peer-checked:border-foreground peer-checked:bg-muted peer-checked:font-semibold peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0 max-[22rem]:hidden" /> : null}
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <div className="sm:col-start-2">
          <InputError id={`${id}-error`} message={error} />
        </div>
      ) : null}
    </fieldset>
  );
}
