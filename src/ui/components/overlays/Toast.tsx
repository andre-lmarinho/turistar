"use client";

import { Toast as BaseToast } from "@base-ui/react/toast";

import { useTranslations } from "next-intl";
import { cn } from "@/ui/utils/cn";
import { IconButton } from "../button/IconButton";
import { popupStyles } from "./overlayStyles";

const toastManager = BaseToast.createToastManager();

export const toast = {
  // The id makes a repeated message replace itself.
  error: (message: string) => toastManager.add({ id: message, title: message, type: "error" }),
  info: (message: string) => toastManager.add({ id: message, title: message }),
};

function ToastList() {
  const t = useTranslations();
  const { toasts } = BaseToast.useToastManager();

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
