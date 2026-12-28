"use client";

import { useMoney } from "@/modules/planner/hooks/useMoney";

interface AmountDisplayProps {
  value: number;
  label: string;
  variant?: "hero" | "compact";
}

export function AmountDisplay({ value, label, variant = "compact" }: AmountDisplayProps) {
  const money = useMoney();
  const { symbol, amount } = money.split(value);
  const isHero = variant === "hero";

  return (
    <span
      className={
        isHero
          ? "inline-flex min-w-0 items-baseline gap-1 text-3xl/tight font-semibold tracking-tight tabular-nums sm:text-5xl/tight"
          : "inline-flex min-w-0 items-baseline gap-1 text-base/6 font-semibold tabular-nums"
      }>
      <span className="sr-only">{`${label}: ${money.format(value)}`}</span>
      <span
        aria-hidden="true"
        className={
          isHero
            ? "text-xl font-medium text-muted-foreground sm:text-2xl"
            : "text-sm font-medium text-muted-foreground"
        }>
        {symbol}
      </span>
      <span aria-hidden="true" className="min-w-0 wrap-anywhere">
        {amount}
      </span>
    </span>
  );
}
