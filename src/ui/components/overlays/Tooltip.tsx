"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import type * as React from "react";
import { cn } from "@/ui/utils/cn";
import { tooltipStyles } from "./overlayStyles";

type TooltipPosition = "top" | "right" | "bottom" | "left";

type TooltipProps = {
  children: React.ReactElement;
  content: React.ReactNode;
  position?: TooltipPosition;
  className?: string;
};

export function Tooltip({ children, content, position = "top", className }: TooltipProps) {
  return (
    <TooltipPrimitive.Provider delay={100}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger render={children} />
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Positioner side={position} align="center" sideOffset={6} className="z-70">
            <TooltipPrimitive.Popup role="tooltip" className={cn(tooltipStyles, className)}>
              {content}
            </TooltipPrimitive.Popup>
          </TooltipPrimitive.Positioner>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
