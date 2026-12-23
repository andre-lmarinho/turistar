"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useRef, useState } from "react";

import { Button } from "../button/Button";
import { IconButton } from "../button/IconButton";
import { InputError } from "../inputs/InputError";
import { backdropStyles, popupStyles } from "./overlayStyles";

type ConfirmationDialogProps = {
  trigger?: ReactElement;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  isPending?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  pendingLabel?: string;
  errorMessage?: string;
};

function ConfirmationDialog({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  isPending = false,
  open: controlledOpen,
  onOpenChange,
  pendingLabel,
  errorMessage,
}: ConfirmationDialogProps) {
  const t = useTranslations();
  const [internalOpen, setInternalOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const pendingRef = useRef(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const open = controlledOpen ?? internalOpen;
  const busy = isPending || pending;

  // A new opening starts without the previous failure.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setFailed(false);
  }

  const setOpen = (value: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(value);
    onOpenChange?.(value);
  };
  const handleConfirm = async () => {
    if (pendingRef.current || isPending) return;
    pendingRef.current = true;
    setPending(true);
    setFailed(false);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!pendingRef.current && !isPending) setOpen(value);
      }}>
      {trigger ? <AlertDialog.Trigger render={trigger} /> : null}
      <AlertDialog.Portal className="relative z-50">
        <AlertDialog.Backdrop className={backdropStyles} />
        <AlertDialog.Popup
          initialFocus={cancelRef}
          className={popupStyles({ placement: "modal", width: "sm", padding: "content" })}>
          <div className="flex items-start justify-between gap-3">
            <AlertDialog.Title className="heading-compact min-w-0 wrap-anywhere text-balance">
              {title}
            </AlertDialog.Title>
            <IconButton
              icon="X"
              render={<AlertDialog.Close />}
              disabled={busy}
              className="shrink-0 text-muted-foreground"
              label={t("close")}
            />
          </div>
          <AlertDialog.Description className="mt-3 text-pretty text-sm/6 text-muted-foreground">
            {description}
          </AlertDialog.Description>
          {failed ? <InputError message={errorMessage ?? t("unexpectedError")} /> : null}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <AlertDialog.Close render={<Button variant="ghost" />} ref={cancelRef} disabled={busy}>
              {t("cancel")}
            </AlertDialog.Close>
            <Button variant="destructive" onClick={handleConfirm} loading={busy}>
              {confirmLabel}
            </Button>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {busy ? (pendingLabel ?? t("working")) : ""}
          </p>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export { ConfirmationDialog };
