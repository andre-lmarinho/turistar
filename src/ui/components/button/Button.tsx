"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type React from "react";
import { forwardRef } from "react";
import { cn } from "@/ui/utils/cn";

export const buttonVariants = cva(
  "inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-60",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
        accent: "bg-secondary text-secondary-foreground hover:bg-interactive-hover",
        ghost: "hover:bg-interactive-hover hover:text-foreground active:bg-interactive-active",
      },
    },
    defaultVariants: { variant: "primary" },
  }
);
type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];

type AnchorButtonProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
};

type NativeButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  href?: undefined;
  variant?: ButtonVariant;
};

type ButtonProps = (AnchorButtonProps | NativeButtonProps) & {
  className?: string;
  children?: React.ReactNode;
};

export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(
  ({ children, className, variant, href, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant: variant ?? "primary" }), className);
    if (href) {
      const anchorProps = props as React.AnchorHTMLAttributes<HTMLAnchorElement>;
      return (
        <Link
          {...anchorProps}
          href={href}
          ref={ref as React.ForwardedRef<HTMLAnchorElement>}
          className={classes}>
          {children}
        </Link>
      );
    }

    const buttonProps = props as React.ButtonHTMLAttributes<HTMLButtonElement>;
    return (
      <BaseButton
        data-slot="button"
        {...buttonProps}
        ref={ref as React.ForwardedRef<HTMLButtonElement>}
        type={buttonProps.type ?? "button"}
        className={classes}>
        {children}
      </BaseButton>
    );
  }
);

Button.displayName = "Button";
