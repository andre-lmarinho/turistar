"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { useTranslations } from "next-intl";
import * as React from "react";
import { IconButton } from "@/ui/components/button";
import { popupStyles } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

const Popover = PopoverPrimitive.Root;
const PopoverClose = PopoverPrimitive.Close;

type PopoverContentProps = React.HTMLAttributes<HTMLDivElement> & {
  title?: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  anchor?: PopoverPrimitive.Positioner.Props["anchor"];
  keepMounted?: boolean;
};

function PopoverContent({
  className,
  title,
  children,
  align = "center",
  side = "bottom",
  sideOffset = 4,
  anchor,
  keepMounted,
  ...props
}: PopoverContentProps) {
  const t = useTranslations();
  const popupRef = React.useRef<HTMLDivElement>(null);

  return (
    <PopoverPrimitive.Portal keepMounted={keepMounted}>
      <PopoverPrimitive.Positioner
        anchor={anchor}
        align={align}
        side={side}
        sideOffset={sideOffset}
        positionMethod="fixed"
        collisionPadding={16}
        className="z-60">
        <PopoverPrimitive.Popup
          ref={popupRef}
          initialFocus={popupRef}
          data-slot="popover-content"
          className={cn(popupStyles({ placement: "anchored" }), className)}
          {...props}>
          {title ? (
            <div className="relative flex items-center gap-3 justify-between">
              <PopoverPrimitive.Title className="heading-compact min-w-0 wrap-anywhere text-balance">
                {title}
              </PopoverPrimitive.Title>
              <IconButton
                icon="X"
                render={<PopoverClose />}
                className="shrink-0 text-muted-foreground"
                label={t("close")}
              />
            </div>
          ) : null}

          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

type PopoverTriggerButtonProps = React.ComponentProps<typeof PopoverPrimitive.Trigger>;

const PopoverTriggerButton = React.forwardRef<HTMLButtonElement, PopoverTriggerButtonProps>(
  function PopoverTriggerButton({ type = "button", ...props }, ref) {
    return <PopoverPrimitive.Trigger ref={ref} type={type} {...props} />;
  }
);

export { Popover, PopoverClose, PopoverContent, PopoverTriggerButton };
