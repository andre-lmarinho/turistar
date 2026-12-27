"use client";

import type { ComponentProps } from "react";

import { cn } from "@/ui/utils/cn";
import type * as icons from "../display/lucide-icons";
import { Tooltip } from "../overlays/Tooltip";
import { Button, type ButtonProps } from "./Button";

type IconButtonProps = Omit<
  ButtonProps,
  "aria-label" | "children" | "className" | "typography" | "variant"
> & {
  icon: keyof typeof icons;
  label: string;
  tooltip?: string;
  position?: ComponentProps<typeof Tooltip>["position"];
  className?: string;
};

export function IconButton({ label, tooltip = label, position, className, ...props }: IconButtonProps) {
  return (
    <Tooltip content={tooltip} position={position}>
      <Button
        {...props}
        variant="ghost"
        aria-label={label}
        className={cn("shrink-0 p-0 focus-visible:-outline-offset-2", className)}
      />
    </Tooltip>
  );
}
