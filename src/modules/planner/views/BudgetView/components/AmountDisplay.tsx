"use client";

import { useFormatter } from "next-intl";

import { CURRENCY_SYMBOL } from "../../../lib/currency";
import { formatAmount } from "../lib/money";

interface AmountDisplayProps {
  value: number;
  label: string;
  variant?: "hero" | "compact";
}

export function AmountDisplay({ value, label, variant = "compact" }: AmountDisplayProps) {
  const format = useFormatter();
  const formatted = formatAmount(format, value);

  const isHero = variant === "hero";

  return (
    <span
      className={
        isHero
          ? "inline-flex min-w-0 items-baseline gap-1 text-3xl/tight font-semibold tracking-tight tabular-nums sm:text-5xl/tight"
          : "inline-flex min-w-0 items-baseline gap-1 text-base/6 font-semibold tabular-nums"
      }>
      <span className="sr-only">{`${label}: ${CURRENCY_SYMBOL}${formatted}`}</span>
      <span
        aria-hidden="true"
        className={
          isHero
            ? "text-xl font-medium text-muted-foreground sm:text-2xl"
            : "text-sm font-medium text-muted-foreground"
        }>
        {CURRENCY_SYMBOL}
      </span>
      <span aria-hidden="true" className="min-w-0 wrap-anywhere">
        {formatted}
      </span>
    </span>
  );
}
