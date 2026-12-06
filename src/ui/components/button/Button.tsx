"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import * as icons from "@/ui/components/display/lucide-icons";
import { Spinner } from "@/ui/components/display/Spinner";
import { cn } from "@/ui/utils/cn";
import { buttonStyles } from "./buttonStyles";
import type { ButtonProps } from "./types";

export function Button({
  children,
  icon,
  iconClassName,
  loading = false,
  className,
  variant,
  typography,
  type = "button",
  ...props
}: ButtonProps) {
  // biome-ignore lint/performance/noDynamicNamespaceImportAccess: this local catalog exports only the app's selected icons.
  const Icon = icon && icons[icon];
  return (
    <BaseButton
      data-slot="button"
      {...props}
      type={type}
      aria-busy={props["aria-busy"] ?? loading}
      className={cn(buttonStyles({ variant: variant ?? "primary", typography }), className)}>
      {loading ? (
        <Spinner className="size-4" />
      ) : (
        Icon && <Icon className={cn("size-4", iconClassName)} aria-hidden="true" />
      )}
      {children}
    </BaseButton>
  );
}

Button.displayName = "Button";
