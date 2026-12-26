"use client";

import { Toast as BaseToast } from "@base-ui/react/toast";

import { useTranslations } from "next-intl";
import { cn } from "@/ui/utils/cn";
import { Button } from "../button/Button";
import { IconButton } from "../button/IconButton";
import { popupStyles } from "./overlayStyles";

type ToastData = { onUndo?: () => void };

const toastManager = BaseToast.createToastManager<ToastData>();

/** Only the last change can be undone. */
const UNDO_ID = "undo";

export const toast = {
  // The id makes a repeated message replace itself.
  error: (message: string) => toastManager.add({ id: message, title: message, type: "error" }),
  info: (message: string) => toastManager.add({ id: message, title: message }),
  /** Stays longer, because the person needs time to look at the result before deciding. */
  undoable: (message: string, onUndo: () => void) =>
    toastManager.add({ id: UNDO_ID, title: message, timeout: 20_000, data: { onUndo } }),
  closeUndo: () => toastManager.close(UNDO_ID),
};

function ToastList() {
  const t = useTranslations();
  const { toasts } = BaseToast.useToastManager<ToastData>();

  return toasts.map((item) => (
    <BaseToast.Root
      key={item.id}
      toast={item}
      className={cn(
        popupStyles({ placement: "toast" }),
        "flex items-center justify-between gap-2 wrap-anywhere",
        "data-[type=error]:border-destructive data-[type=error]:text-destructive-text"
      )}>
      <BaseToast.Title className="font-medium text-balance">{item.title}</BaseToast.Title>
      {item.data?.onUndo && (
        <Button
          variant="accent"
          className="ms-auto shrink-0"
          onClick={() => {
            toast.closeUndo();
            item.data?.onUndo?.();
          }}>
          {t("undo")}
        </Button>
      )}
      <IconButton icon="X" render={<BaseToast.Close />} label={t("close")} />
    </BaseToast.Root>
  ));
}

export function Toaster() {
  return (
    <BaseToast.Provider toastManager={toastManager} timeout={6000}>
      <BaseToast.Portal>
        <BaseToast.Viewport
          className="fixed top-4 left-1/2 z-100 flex -translate-x-1/2 flex-col gap-2"
          // Escape here must not also close a dialog behind the toast.
          onKeyDown={(event) => {
            if (event.key === "Escape") event.stopPropagation();
          }}>
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}
