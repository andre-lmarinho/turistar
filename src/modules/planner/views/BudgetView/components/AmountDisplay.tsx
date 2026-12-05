"use client";

import { useFormatter } from "next-intl";

const CURRENCY_SYMBOL = "$";

interface AmountDisplayProps {
  value: number;
  label: string;
  variant?: "hero" | "compact";
}

export function AmountDisplay({ value, label, variant = "compact" }: AmountDisplayProps) {
  const format = useFormatter();
  const formatted = format.number(value, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const isHero = variant === "hero";

  return (
    <span
      role="img"
      aria-label={`${label}: ${CURRENCY_SYMBOL}${formatted}`}
      className={
        isHero
          ? "inline-flex items-baseline gap-1 text-4xl font-semibold tracking-[-0.04em] tabular-nums sm:text-5xl"
          : "inline-flex items-baseline gap-1 text-base font-semibold tracking-[-0.02em] tabular-nums"
      }>
      <span
        className={isHero ? "text-xl font-medium opacity-60 sm:text-2xl" : "text-xs font-medium opacity-65"}>
        {CURRENCY_SYMBOL}
      </span>
      <span>{formatted}</span>
    </span>
  );
}
