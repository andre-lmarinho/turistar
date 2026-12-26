"use client";

import { useFormatter } from "next-intl";

import { CURRENCY_SYMBOL, formatAmount, formatMoney } from "../../../lib/currency";

interface AmountDisplayProps {
  value: number;
  label: string;
  variant?: "hero" | "compact";
}

export function AmountDisplay({ value, label, variant = "compact" }: AmountDisplayProps) {
  const format = useFormatter();
  const isHero = variant === "hero";

  return (
    <span
      className={
        isHero
          ? "inline-flex min-w-0 items-baseline gap-1 text-3xl/tight font-semibold tracking-tight tabular-nums sm:text-5xl/tight"
          : "inline-flex min-w-0 items-baseline gap-1 text-base/6 font-semibold tabular-nums"
      }>
      <span className="sr-only">{`${label}: ${formatMoney(format, value)}`}</span>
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
        {formatAmount(format, value)}
      </span>
    </span>
  );
}
