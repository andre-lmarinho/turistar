"use client";

import { cn } from "@/ui/utils/cn";
import { Tooltip } from "../overlays/Tooltip";
import { Button } from "./Button";
import type { IconButtonProps } from "./types";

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
