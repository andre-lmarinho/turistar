import { cva, type VariantProps } from "class-variance-authority";

export const popupStyles = cva(
  [
    // Surface and border
    "bg-popover rounded-lg border border-border",

    // Text
    "text-sm text-popover-foreground",

    // Interaction states
    "outline-hidden",
    "focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring",
  ],
  {
    variants: {
      placement: {
        anchored: [
          // Position
          "origin-(--transform-origin) max-h-(--available-height) max-w-(--available-width)",
          "overflow-y-auto overscroll-contain shadow-md",

          // Transition
          "motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-open:zoom-in-[.98] motion-safe:data-open:duration-150 motion-safe:data-open:ease-out",
          "motion-safe:data-closed:animate-out motion-safe:data-closed:fade-out-0 motion-safe:data-closed:duration-100",
        ],
        modal: [
          // Position
          "fixed top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2",
          "rounded-2xl",
          "max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)]",
          "overflow-y-auto overscroll-contain shadow-xl",

          // Transition
          "motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-open:duration-150 motion-safe:data-open:ease-out",
          "motion-safe:data-closed:animate-out motion-safe:data-closed:fade-out-0 motion-safe:data-closed:duration-100",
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
        anchor: "min-w-[min(var(--anchor-width),var(--available-width))]",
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
  "fixed inset-0 bg-backdrop motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-open:duration-150 motion-safe:data-closed:animate-out motion-safe:data-closed:fade-out-0 motion-safe:data-closed:duration-100";

export const tooltipStyles = [
  // Layout
  "z-70 max-w-[min(18rem,calc(100vw-2rem))] origin-(--transform-origin) rounded-sm px-2 py-1 shadow-sm wrap-anywhere",

  // Surface (inverted colors)
  "bg-foreground text-background",

  // Text
  "text-xs",

  // Transition
  "motion-safe:data-open:animate-in motion-safe:data-open:fade-in-0 motion-safe:data-open:duration-150",
  "motion-safe:data-closed:animate-out motion-safe:data-closed:fade-out-0 motion-safe:data-closed:duration-100",
];
