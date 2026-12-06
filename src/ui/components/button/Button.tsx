"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import { cn } from "@/ui/utils/cn";
import { buttonStyles } from "./buttonStyles";
import type { ButtonProps } from "./types";

export function Button({ className, variant, type = "button", ...props }: ButtonProps) {
  return (
    <BaseButton
      data-slot="button"
      {...props}
      type={type}
      className={cn(buttonStyles({ variant: variant ?? "primary" }), className)}
    />
  );
}

Button.displayName = "Button";
