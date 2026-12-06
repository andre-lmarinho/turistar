"use client";

import { Toast as BaseToast } from "@base-ui/react/toast";

import { useTranslations } from "next-intl";

import { cn } from "@/ui/utils/cn";

export const toastManager = BaseToast.createToastManager();

export const toast = {
  error: (message?: string) => toastManager.add({ title: message, type: "error" }),
  message: (message: string) => toastManager.add({ title: message }),
  success: (message: string) => toastManager.add({ title: message, type: "success" }),
};

function ToastList() {
  const t = useTranslations();
  const { toasts } = BaseToast.useToastManager();

  return toasts.map((item) => (
    <BaseToast.Root
      key={item.id}
      toast={item}
      className={cn(
        "bg-popover text-popover-foreground w-80 max-w-[calc(100vw-2rem)] rounded-lg border p-4 text-sm shadow-lg",
        "data-[type=error]:border-destructive data-[type=error]:text-destructive-text",
        "data-[type=success]:border-success data-[type=success]:text-success-text",
        "data-starting-style:opacity-0 data-ending-style:opacity-0 transition-opacity motion-reduce:transition-none"
      )}>
      <BaseToast.Title className="font-medium">{item.title ?? t("unexpectedError")}</BaseToast.Title>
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
