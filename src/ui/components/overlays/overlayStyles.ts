import { cva, type VariantProps } from "class-variance-authority";

export const popupStyles = cva(
  [
    // Surface and border
    "bg-popover rounded-lg border border-border",

    // Text
    "text-sm text-popover-foreground",

    // Interaction states
    "outline-hidden",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  ],
  {
    variants: {
      placement: {
        anchored: [
          // Position
          "z-50 origin-(--transform-origin) max-h-(--available-height) max-w-(--available-width)",
          "overflow-y-auto overscroll-contain shadow-md",

          // Transition
          "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
          "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          "motion-reduce:animate-none",
        ],
        modal: [
          // Position
          "fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
          "rounded-2xl",
          "max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)]",
          "overflow-y-auto overscroll-contain shadow-xl",

          // Transition
          "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
          "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          "motion-reduce:animate-none",
        ],
        toast: [
          // Layout
          "w-80 max-w-[calc(100vw-2rem)] p-4 shadow-md",

          // Transition
          "transition-opacity motion-reduce:transition-none",
          "data-starting-style:opacity-0 data-ending-style:opacity-0",
        ],
      },
      width: {
        anchor: "min-w-(--anchor-width)",
        sm: "w-72",
        auto: "",
      },
      padding: {
        none: "",
        menu: "p-1",
        content: "p-4",
      },
    },
    defaultVariants: {
      placement: "anchored",
      width: "auto",
      padding: "none",
    },
  }
);

export type PopupStyleProps = VariantProps<typeof popupStyles>;

export const backdropStyles =
  "bg-backdrop data-open:animate-in data-closed:animate-out data-open:fade-in data-closed:fade-out fixed inset-0 z-40 backdrop-blur-sm motion-reduce:animate-none";

export const tooltipStyles = [
  // Layout
  "z-70 origin-(--transform-origin) rounded-sm px-2 py-1 shadow-sm",

  // Surface (inverted colors)
  "bg-foreground text-background",

  // Text
  "text-xs",

  // Transition
  "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
  "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
  "motion-reduce:animate-none",
];
