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
          data-slot="popover-content"
          className={cn(popupStyles({ placement: "anchored" }), className)}
          {...props}>
          {title ? (
            <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 p-2">
              <PopoverPrimitive.Title className="col-start-2 wrap-anywhere text-center text-sm/5 font-semibold">
                {title}
              </PopoverPrimitive.Title>
              <IconButton
                icon="X"
                render={<PopoverClose />}
                className="size-11 text-muted-foreground"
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
