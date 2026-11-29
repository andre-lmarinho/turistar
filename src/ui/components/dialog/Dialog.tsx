"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useTranslations } from "next-intl";
import type * as React from "react";

import { X } from "@/ui/components/icon";
import { Tooltip } from "@/ui/components/tooltip/Tooltip";
import { cn } from "@/ui/utils/cn";

const Dialog = DialogPrimitive.Root;

const createDialogHandle = DialogPrimitive.createHandle;

type DialogHeaderProps = {
  title: string;
  description: string;
  visuallyHidden?: boolean;
  closeLabel?: string;
  closeDisabled?: boolean;
};

function DialogHeader({
  title,
  description,
  visuallyHidden = false,
  closeLabel,
  closeDisabled = false,
}: DialogHeaderProps) {
  const t = useTranslations();
  return (
    <>
      {visuallyHidden ? (
        <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
      ) : (
        <div className="relative flex items-center justify-between px-4 py-3">
          <DialogPrimitive.Title className="text-lg font-semibold">{title}</DialogPrimitive.Title>
          <Tooltip content={closeLabel ?? t("close")}>
            <DialogPrimitive.Close
              disabled={closeDisabled}
              className="text-muted-foreground hover:bg-interactive-hover hover:text-foreground inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
              aria-label={closeLabel ?? t("close")}>
              <X className="size-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </Tooltip>
        </div>
      )}
      <DialogPrimitive.Description className="sr-only">{description}</DialogPrimitive.Description>
    </>
  );
}

type DialogContentProps = React.HTMLAttributes<HTMLDivElement>;

function DialogContent({ className, children, ...props }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="bg-backdrop data-open:animate-in data-closed:animate-out data-open:fade-in data-closed:fade-out fixed inset-0 z-40 backdrop-blur-sm motion-reduce:animate-none" />
      <DialogPrimitive.Popup
        className={cn(
          "bg-popover text-popover-foreground fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl border shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          className
        )}
        {...props}>
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

type DialogTriggerButtonProps = React.ComponentProps<typeof DialogPrimitive.Trigger>;

function DialogTriggerButton({ type = "button", ...props }: DialogTriggerButtonProps) {
  return <DialogPrimitive.Trigger type={type} {...props} />;
}

export { createDialogHandle, Dialog, DialogContent, DialogHeader, DialogTriggerButton };
