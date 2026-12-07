import { cva } from "class-variance-authority";

const buttonLayout =
  "inline-flex min-h-9 min-w-9 items-center justify-center gap-2 rounded-md border border-transparent px-3 py-2";

export const buttonStyles = cva(
  [
    // Interaction states
    "cursor-pointer",
    "active:scale-99 active:translate-y-px",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "disabled:cursor-not-allowed disabled:opacity-50",
    "aria-disabled:opacity-60",

    // Transition
    "transition-colors transition-transform",
    "motion-reduce:transition-none motion-reduce:active:scale-100",
  ],
  {
    variants: {
      layout: { button: buttonLayout, none: "" },
      typography: {
        default: "text-sm font-medium",
        prominent: "text-base font-semibold",
        none: "",
      },
      variant: {
        primary: ["bg-primary text-primary-foreground hover:bg-primary-hover"],
        accent: ["bg-secondary text-secondary-foreground hover:bg-interactive-hover"],
        destructive: ["bg-destructive text-destructive-foreground hover:bg-destructive-hover"],
        ghost: ["hover:bg-interactive-hover hover:text-foreground"],
      },
    },
    defaultVariants: {
      layout: "button",
      typography: "default",
      variant: "primary",
    },
  }
);
