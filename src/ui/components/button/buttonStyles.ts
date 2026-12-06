import { cva } from "class-variance-authority";

export const buttonStyles = cva(
  [
    // Layout
    "inline-flex min-h-9 min-w-9 items-center justify-center gap-2 px-3 py-2",

    // Shape and border
    "rounded-lg border border-transparent",

    // Typography
    "text-sm font-medium",

    // Interaction states
    "cursor-pointer",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "disabled:cursor-not-allowed disabled:opacity-50",
    "aria-disabled:opacity-60",

    // Transition
    "transition-colors",
  ],
  {
    variants: {
      variant: {
        primary: ["bg-primary text-primary-foreground", "hover:bg-primary-hover"],
        accent: ["bg-secondary text-secondary-foreground", "hover:bg-interactive-hover"],
        ghost: ["hover:bg-interactive-hover hover:text-foreground", "active:bg-interactive-active"],
      },
    },
    defaultVariants: {
      variant: "primary",
    },
  }
);
