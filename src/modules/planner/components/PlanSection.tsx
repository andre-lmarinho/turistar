import type { ReactNode } from "react";
import { surfaceStyles } from "@/ui/components/display";

type PlanSectionProps = {
  /** A day number or an icon. */
  badge: ReactNode;
  title: string;
  /** Something to do with the whole list. */
  action?: ReactNode;
  children: ReactNode;
};

export function PlanSection({ badge, title, action, children }: PlanSectionProps) {
  return (
    <section className={surfaceStyles({ className: "overflow-hidden" })}>
      <div className="flex min-w-0 items-center gap-2 bg-secondary/50 px-3 py-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-card text-xs font-semibold tabular-nums">
          {badge}
        </span>
        <h2 className="min-w-0 wrap-anywhere text-sm/5 font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
