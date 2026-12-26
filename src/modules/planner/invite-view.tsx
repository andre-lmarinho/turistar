"use client";

import { useMutation } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import type { PlanInvite } from "@/features/members/types";
import { buildSignupHref, invitePath, joinedPlanPath } from "@/lib/urls/paths";
import { LanguageSelect } from "@/modules/shell/LanguageSelect";
import { supabase } from "@/supabase/client";
import { useTRPC } from "@/trpc/client";
import { Button } from "@/ui/components/button";
import { Logo } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";

import { ActivityContent } from "./components/ActivityDrag";
import { DayCard } from "./components/DaySection";
import { formatTripDay } from "./lib/tripDay";

const MapView = dynamic(() => import("./views/MapView").then(({ MapView }) => MapView), { ssr: false });

/**
 * Remembers that the person asked to join, so they do not have to ask again after signing up.
 * It outlives the tab because the confirmation email opens another one.
 */
const PENDING_INVITE_KEY = "turistar.pendingInvite";

type InviteViewProps = {
  invite: PlanInvite;
  token: string;
  /** The demo account is shared, so it cannot join. Its visitors sign up like anyone else. */
  account: "none" | "demo" | "own";
};

export function InviteView({ invite, token, account }: InviteViewProps) {
  const t = useTranslations();
  const format = useFormatter();
  const router = useRouter();
  const accept = useMutation(useTRPC().viewer.members.acceptInvite.mutationOptions());
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  const { title, destination, startDate, endDate, inviterName, days } = invite;
  const plannedDays = days
    .map((day, index) => ({ ...day, number: index + 1 }))
    .filter((day) => day.activities.length > 0);
  // A range formatted in one call gets different spaces on the server and in the browser.
  const dates =
    startDate && endDate
      ? `${formatTripDay(format, startDate, { day: "numeric", month: "short" })} – ${formatTripDay(format, endDate, { day: "numeric", month: "short", year: "numeric" })}`
      : null;

  async function join() {
    setLeaving(true);
    setFailed(false);
    try {
      if (account === "own") {
        window.localStorage.removeItem(PENDING_INVITE_KEY);
        const { planId } = await accept.mutateAsync({ token });
        router.push(joinedPlanPath(planId));
        return;
      }

      if (account === "demo") await supabase.auth.signOut({ scope: "local" });
      window.localStorage.setItem(PENDING_INVITE_KEY, token);
      router.push(buildSignupHref(invitePath(token)));
    } catch {
      setLeaving(false);
      setFailed(true);
      // The link may be off by now, or the session over. Then the page shows what the person can do.
      router.refresh();
    }
  }

  function resumeJoin(node: HTMLElement | null) {
    if (!node || started.current || account !== "own") return;
    started.current = true;
    if (window.localStorage.getItem(PENDING_INVITE_KEY) === token) void join();
  }

  return (
    <main
      ref={resumeJoin}
      id="main-content"
      tabIndex={-1}
      className="min-h-0 flex-1 overflow-y-auto outline-none md:grid md:grid-cols-[clamp(20rem,32vw,28rem)_1fr] md:grid-rows-[auto_auto_minmax(0,1fr)_auto] md:overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <Logo href="/" />
        <LanguageSelect className="items-end" />
      </header>

      <div className="px-4 pt-2 pb-4">
        <p className="text-sm text-muted-foreground">
          {inviterName ? t("inviteFrom", { name: inviterName }) : t("inviteFromSomeone")}
        </p>
        <h1 className="mt-1 wrap-anywhere text-balance font-heading text-2xl/8 font-semibold tracking-tight">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {[destination === title ? null : destination, dates].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="mx-4 h-52 overflow-hidden rounded-lg md:col-start-2 md:row-span-4 md:row-start-1 md:mx-0 md:h-auto md:rounded-none md:border-s">
        <MapView days={days} destCoords={invite.coordinates} inviteToken={token} />
      </div>

      <section
        aria-label={t("itinerary")}
        className="p-4 md:col-start-1 md:row-start-3 md:overflow-y-auto md:pt-0">
        {plannedDays.length > 0 ? (
          <ol aria-label={t("daysLabel")} className="space-y-3">
            {plannedDays.map((day) => (
              <li key={day.id}>
                <DayCard day={day} dayNumber={day.number}>
                  <ul className="divide-y">
                    {day.activities.map((activity) => (
                      <li key={activity.id} className="flex px-3 py-2">
                        <ActivityContent activity={activity} />
                      </li>
                    ))}
                  </ul>
                </DayCard>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-pretty text-sm text-muted-foreground">{t("inviteEmptyItinerary")}</p>
        )}
      </section>

      <div className="sticky bottom-0 z-10 border-t bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:static md:col-start-1 md:row-start-4">
        {failed && <InputError message={t("joinFailed")} />}
        <Button
          typography="prominent"
          className="min-h-11 w-full"
          loading={leaving}
          disabled={leaving}
          onClick={join}>
          {t("joinTrip")}
        </Button>
        <p className="mt-2 text-pretty text-center text-sm text-muted-foreground">
          {t(account === "own" ? "joinHint" : "joinSignupHint")}
        </p>
        <p role="status" className="sr-only">
          {leaving ? t("joiningTrip") : ""}
        </p>
      </div>
    </main>
  );
}
