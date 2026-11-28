"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/config";
import type { UserPlannerSummary } from "@/features/plan/repositories/PlanRepository";
import type { CreatePlannerPlanResult } from "@/features/plan/services/PlanService";
import { PlannerCreationForm } from "@/modules/user/components/PlannerCreationForm";
import { Card } from "@/ui/components/card/Card";
import { Dialog, DialogContent, DialogHeader, DialogTriggerButton } from "@/ui/components/dialog";
import { ChevronLeft, ChevronRight, Plus } from "@/ui/components/icon";
import { Tooltip } from "@/ui/components/tooltip/Tooltip";

interface PlannersSectionProps {
  plans: UserPlannerSummary[];
}

export function CreateTripDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const t = useTranslations();

  function handlePlanCreated(plan: CreatePlannerPlanResult) {
    setOpen(false);
    router.push(`/p/${plan.planId}`);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!creating) setOpen(nextOpen);
      }}>
      <Tooltip content={t("createTrip")} position="left">
        <DialogTriggerButton
          data-testid="create-trip-trigger"
          aria-label={t("createTrip")}
          className="fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 inline-flex size-12 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 sm:right-8">
          <Plus className="size-5" aria-hidden="true" />
        </DialogTriggerButton>
      </Tooltip>
      <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-2xl">
        <DialogHeader
          title={t("createTrip")}
          description={t("createTripDescription")}
          closeDisabled={creating}
        />
        <PlannerCreationForm
          onPlanCreated={handlePlanCreated}
          onPendingChange={setCreating}
          onCancel={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function PlannersSection({ plans }: PlannersSectionProps) {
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
    <>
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
      <CreateTripDialog />
    </>
  );
}
