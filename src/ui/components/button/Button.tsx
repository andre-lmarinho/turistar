"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/ui/utils/cn";
import * as icons from "../display/lucide-icons";
import { Spinner } from "../display/Spinner";
import { buttonStyles } from "./buttonStyles";

export type ButtonProps = ComponentProps<typeof BaseButton> &
  VariantProps<typeof buttonStyles> & {
    icon?: keyof typeof icons;
    iconClassName?: string;
    /** Shows progress and ignores clicks, but keeps the focus. */
    loading?: boolean;
  };

export function Button({
  children,
  icon,
  iconClassName,
  loading = false,
  disabled,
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
      {...props}
      type={type}
      disabled={disabled || loading}
      focusableWhenDisabled={loading}
      aria-busy={loading}
      className={cn(buttonStyles({ variant, typography }), className)}>
      {loading ? (
        <Spinner className="size-4" />
      ) : (
        Icon && <Icon className={cn("size-4", iconClassName)} aria-hidden="true" />
      )}
      {children}
    </BaseButton>
  );
}
