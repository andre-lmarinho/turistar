import type { ReactNode } from "react";
import { surfaceStyles } from "@/ui/components/display";
import { cn } from "@/ui/utils/cn";
import { PlusDivider } from "./Divider";

type SectionVariant = "transparent" | "card" | "flush";

interface SectionProps {
  children: ReactNode;
  variant?: SectionVariant;
  className?: string;
}

export function Section({ children, variant = "transparent" }: SectionProps) {
  return (
    <>
      <div className="group/section mx-3">
        <div className="mx-auto h-full w-full max-w-300 px-1 pt-4 sm:px-3 sm:pt-8">
          <div
            className={cn(
              "relative",
              variant === "card" && surfaceStyles({ elevation: "raised", className: "overflow-hidden" })
            )}>
            <section
              className={cn("mx-auto w-full max-w-262", variant !== "flush" && "space-y-12 py-4 sm:py-8")}>
              {children}
            </section>
          </div>
        </div>
      </div>

      <PlusDivider />
    </>
  );
}
