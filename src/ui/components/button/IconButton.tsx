"use client";

import { Tooltip } from "@/ui/components/overlays/Tooltip";
import { cn } from "@/ui/utils/cn";
import { Button } from "./Button";
import type { IconButtonProps } from "./types";

export function IconButton({
  label,
  tooltip = label,
  position,
  className,
  variant = "ghost",
  ...props
}: IconButtonProps) {
  return (
    <Tooltip content={tooltip} position={position}>
      <Button
        {...props}
        variant={variant}
        aria-label={label}
        className={cn("size-9 shrink-0 p-0 focus-visible:-outline-offset-2", className)}
      />
    </Tooltip>
  );
}
