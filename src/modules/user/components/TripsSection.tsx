"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/config";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import { Card } from "@/ui/components/card";
import { ChevronLeft, ChevronRight } from "@/ui/components/icon";
import { Tooltip } from "@/ui/components/tooltip";

interface TripsSectionProps {
  plans: UserPlannerSummary[];
}

export function TripsSection({ plans }: TripsSectionProps) {
  const t = useTranslations();
  const rail = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = rail.current;
    if (!el || plans.length < 2) {
      setOverflows(false);
      return;
    }
    const measure = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [plans.length]);

  function scrollTrips(direction: number) {
    const el = rail.current;
    if (!el) return;
    const end = el.scrollWidth - el.clientWidth;
    if (direction > 0 && el.scrollLeft >= end - 2) el.scrollLeft = 0;
    else if (direction < 0 && el.scrollLeft <= 2) el.scrollLeft = end;
    else el.scrollBy({ left: direction * el.clientWidth });
  }

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{t("yourTrips")}</h2>
        {overflows && (
          <div className="flex gap-1">
            {(
              [
                [-1, "previousTrips", ChevronLeft],
                [1, "nextTrips", ChevronRight],
              ] as const
            ).map(([direction, key, Icon]) => (
              <Tooltip key={key} content={t(key)}>
                <button
                  type="button"
                  aria-label={t(key)}
                  onClick={() => scrollTrips(direction)}
                  className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-interactive-hover focus-visible:outline-2">
                  <Icon className="size-4" aria-hidden="true" />
                </button>
              </Tooltip>
            ))}
          </div>
        )}
      </div>
      {plans.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-muted-foreground">{t("firstTripHint")}</p>
      ) : (
        <div
          ref={rail}
          className="-mx-1 flex snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto overscroll-x-contain px-1 pt-1 pb-3 motion-safe:scroll-smooth">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              href={`/p/${plan.id}`}
              className="w-[min(80vw,19rem)] shrink-0 snap-start"
              title={plan.destination ?? plan.title}
              description={plan.destination && plan.destination !== plan.title ? plan.title : undefined}
              image={plan.coverImage ?? DEFAULT_PLAN_COVER_IMAGE}
            />
          ))}
        </div>
      )}
    </section>
  );
}
