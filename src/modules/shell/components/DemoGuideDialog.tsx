"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/ui/components/button";
import { Calendar, Compass, Heart, Map as MapIcon } from "@/ui/components/display";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui/components/overlays";

const SUGGESTIONS = [
  [Heart, "demoTryVote"],
  [Calendar, "demoTryPlan"],
  [Compass, "demoTryExplore"],
] as const;

/** Tells visitors of the shared demo account that the database resets what they change. */
export function DemoGuideDialog() {
  const t = useTranslations();
  const [open, setOpen] = useState(true);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="w-[min(92vw,30rem)] max-h-[min(90vh,40rem)] p-6 sm:p-7">
        <div className="flex items-center gap-2">
          <MapIcon className="text-primary-text size-6 shrink-0" aria-hidden="true" />
          <DialogTitle className="font-heading min-w-0 wrap-anywhere text-balance text-2xl/8 font-semibold tracking-tight">
            {t("demoWelcome")} <span className="text-primary-text">{t("demoTuristar")}</span>
          </DialogTitle>
        </div>

        <DialogDescription className="text-muted-foreground mt-3 text-sm leading-relaxed">
          {t("demoDescription")}
        </DialogDescription>

        <section className="mt-6">
          <h3 className="text-base/6 font-semibold">{t("demoTryTitle")}</h3>
          <ul className="mt-3 space-y-3">
            {SUGGESTIONS.map(([Icon, label]) => (
              <li key={label} className="flex items-start gap-3">
                <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span className="text-sm">{t(label)}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-muted-foreground mt-6 text-sm leading-relaxed">{t("demoFreeAccount")}</p>

        <Button onClick={() => setOpen(false)} typography="prominent" className="mt-7 w-full">
          {t("demoGotIt")}
        </Button>

        <a
          href="https://github.com/andre-lmarinho/turistar"
          className="text-muted-foreground hover:text-primary-text mt-4 block text-center text-sm underline underline-offset-2"
          target="_blank"
          rel="noopener noreferrer">
          {t("demoSourceCode")}
        </a>
      </DialogContent>
    </Dialog>
  );
}
