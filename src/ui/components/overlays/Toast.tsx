"use client";

import { Toast as BaseToast } from "@base-ui/react/toast";

import { type Messages, useTranslations } from "next-intl";

import { popupStyles } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

// Toasts keep the key, so an open toast follows a language change.
type ToastData = { messageKey?: keyof Messages };

export const toastManager = BaseToast.createToastManager<ToastData>();

export const toast = {
  error: (messageKey?: keyof Messages) => toastManager.add({ data: { messageKey }, type: "error" }),
  message: (message: string) => toastManager.add({ title: message }),
  success: (message: string) => toastManager.add({ title: message, type: "success" }),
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
        "wrap-anywhere",
        "data-[type=error]:border-destructive data-[type=error]:text-destructive-text",
        "data-[type=success]:border-success data-[type=success]:text-success-text"
      )}>
      <BaseToast.Title className="font-medium">
        {item.title ?? t(item.data?.messageKey ?? "unexpectedError")}
      </BaseToast.Title>
      <BaseToast.Description className="text-muted-foreground" />
    </BaseToast.Root>
  ));
}

export function Toaster() {
  return (
    <BaseToast.Provider toastManager={toastManager}>
      <BaseToast.Portal>
        <BaseToast.Viewport className="fixed top-4 left-1/2 z-100 flex -translate-x-1/2 flex-col gap-2">
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}
