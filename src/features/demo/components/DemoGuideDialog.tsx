"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/ui/components/button";
import { Link2, Map as MapIcon, Upload } from "@/ui/components/display";
import { Dialog, DialogContent, DialogHeader } from "@/ui/components/overlays";

// Both the dashboard and the planner show this dialog, so one answer covers the whole visit.
let dismissed = false;

/** Tells visitors of the shared demo account that the database resets what they change. */
export function DemoGuideDialog() {
  const t = useTranslations();
  const [open, setOpen] = useState(!dismissed);

  function close() {
    dismissed = true;
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="w-[min(92vw,30rem)] max-h-[min(90vh,40rem)] overflow-y-auto p-6 sm:p-7">
        <DialogHeader visuallyHidden title={t("demoTitle")} description={t("demoDescription")} />

        <div className="flex items-center gap-2">
          <MapIcon className="text-primary-text size-6 shrink-0" aria-hidden="true" />
          <h2 className="font-heading min-w-0 wrap-anywhere text-balance text-2xl/8 font-semibold tracking-tight">
            {t("demoWelcome")} <span className="text-primary-text">{t("demoTuristar")}</span>
          </h2>
        </div>

        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">{t("demoExplanation")}</p>

        <section className="bg-muted border-border mt-6 rounded-xl border p-4">
          <h3 className="text-base/6 font-semibold">{t("demoWhatIs")}</h3>
          <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">{t("demoWhatIsDescription")}</p>
        </section>

        <section className="mt-6">
          <h3 className="text-base/6 font-semibold">{t("demoFreeAccountTitle")}</h3>
          <ul className="mt-3 space-y-3">
            <li className="flex items-start gap-3">
              <Upload className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="text-sm">{t("demoUploadFeature")}</span>
            </li>
            <li className="flex items-start gap-3">
              <Link2 className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="text-sm">{t("demoShareFeature")}</span>
            </li>
          </ul>
        </section>

        <Button onClick={close} typography="prominent" className="mt-7 w-full">
          {t("demoGotIt")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
