"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { planPath } from "@/lib/urls/paths";
import { Button } from "@/ui/components/button";
import { Dialog, DialogContent, DialogHeader } from "@/ui/components/overlays";

/** Ends the invite flow: tells the new member that they are in, and what they can do now. */
export function JoinedDialog({ planId, title }: { planId: string; title: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(true);

  function close() {
    setOpen(false);
    // A reload must not welcome the same person again.
    router.replace(planPath(planId));
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="w-[min(92vw,26rem)] p-6">
        <DialogHeader
          visuallyHidden
          title={t("joinedTitle")}
          description={t("joinedDescription", { title })}
        />
        <h2 className="font-heading text-balance text-2xl/8 font-semibold tracking-tight">
          {t("joinedTitle")}
        </h2>
        <p className="mt-2 text-pretty text-sm/6 text-muted-foreground">
          {t("joinedDescription", { title })}
        </p>
        <Button typography="prominent" className="mt-6 w-full" onClick={close}>
          {t("joinedAction")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
