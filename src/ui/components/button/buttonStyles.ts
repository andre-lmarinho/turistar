import { cva } from "class-variance-authority";

const buttonLayout =
  "inline-flex min-h-8.5 min-w-8.5 items-center justify-center gap-2 rounded-md border border-transparent px-2 py-1.5";

export const ghostStyles =
  "hover:bg-interactive-hover disabled:hover:bg-transparent aria-disabled:hover:bg-transparent";

export const interactionStyles = [
  "cursor-pointer",
  "motion-safe:not-disabled:not-aria-disabled:active:scale-99",
  "focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-disabled:opacity-60",
  "motion-safe:transition-[background-color,border-color,color,scale] motion-safe:duration-150",
];

export const buttonStyles = cva([buttonLayout, interactionStyles], {
  variants: {
    typography: {
      default: "text-sm font-medium",
      prominent: "text-base font-semibold",
    },
    variant: {
      primary: [
        "bg-primary text-primary-foreground hover:bg-primary-hover disabled:hover:bg-primary aria-disabled:hover:bg-primary",
      ],
      accent: [
        "bg-secondary text-secondary-foreground hover:bg-interactive-hover disabled:hover:bg-secondary aria-disabled:hover:bg-secondary",
      ],
      destructive: [
        "bg-destructive text-destructive-foreground hover:bg-destructive-hover disabled:hover:bg-destructive aria-disabled:hover:bg-destructive",
      ],
      ghost: ghostStyles,
    },
  },
  defaultVariants: {
    typography: "default",
    variant: "primary",
  },
});

export const toggleStyles =
  "aria-pressed:bg-selection aria-pressed:text-selection-foreground aria-pressed:hover:bg-selection-hover";
