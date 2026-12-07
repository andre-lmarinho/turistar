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
        <div className="mx-auto h-full w-full max-w-[1200px] border-x px-3 group-first/section:pt-24">
          <div
            className={cn(
              "relative",
              variant === "card" && surfaceStyles({ elevation: "raised", className: "overflow-hidden" })
            )}>
            <section
              className={cn(
                "mx-auto w-full max-w-[1048px]",
                variant !== "flush" && "space-y-12 py-[clamp(48px,5vw,96px)]"
              )}>
              {children}
            </section>
          </div>
        </div>
      </div>

      <PlusDivider />
    </>
  );
}
