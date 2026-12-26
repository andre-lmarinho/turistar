"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useTranslations } from "next-intl";
import * as React from "react";
import { cn } from "@/ui/utils/cn";
import { IconButton } from "../button/IconButton";
import { backdropStyles, popupStyles } from "./overlayStyles";

const Dialog = DialogPrimitive.Root;

type DialogHeaderProps = {
  title: string;
  description: string;
  /** Takes the place of the visible title. */
  children?: React.ReactNode;
  visuallyHidden?: boolean;
  closeDisabled?: boolean;
};

function DialogHeader({
  title,
  description,
  children,
  visuallyHidden = false,
  closeDisabled = false,
}: DialogHeaderProps) {
  const t = useTranslations();
  return (
    <>
      {visuallyHidden ? (
        <DialogPrimitive.Title render={<span />} className="sr-only">
          {title}
        </DialogPrimitive.Title>
      ) : (
        <div className="relative flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <DialogPrimitive.Title
            className={children ? "sr-only" : "heading-compact min-w-0 wrap-anywhere text-balance"}>
            {title}
          </DialogPrimitive.Title>
          {children}
          <IconButton
            icon="X"
            render={<DialogPrimitive.Close />}
            disabled={closeDisabled}
            className="shrink-0 text-muted-foreground"
            label={t("close")}
          />
        </div>
      )}
      <DialogPrimitive.Description className="sr-only">{description}</DialogPrimitive.Description>
    </>
  );
}

type DialogContentProps = DialogPrimitive.Popup.Props & { className?: string };

function DialogContent({ className, children, ...props }: DialogContentProps) {
  const popupRef = React.useRef<HTMLDivElement>(null);
  return (
    <DialogPrimitive.Portal className="relative z-50">
      <DialogPrimitive.Backdrop className={backdropStyles} />
      <DialogPrimitive.Popup
        initialFocus={popupRef}
        className={cn(popupStyles({ placement: "modal" }), "w-[calc(100%-2rem)]", className)}
        {...props}>
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function createDialog<Payload>() {
  const handle = DialogPrimitive.createHandle<Payload>();

  // biome-ignore lint/correctness/noComponentHookFactories: the factory runs once at module scope, so Trigger keeps its identity.
  function Trigger(props: Omit<DialogPrimitive.Trigger.Props<Payload>, "handle">) {
    return <DialogPrimitive.Trigger type="button" {...props} handle={handle} />;
  }

  return { handle, Trigger };
}

export { createDialog, Dialog, DialogContent, DialogHeader };
