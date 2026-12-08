import type { ReactNode } from "react";
import { AccessWorldMap } from "@/modules/auth/components/AccessWorldMap";
import { LanguageSelect } from "@/modules/auth/components/LanguageSelect";
import { Logo, surfaceStyles } from "@/ui/components/display";

type AccessShellProps = {
  title: string;
  footer: ReactNode;
  children: ReactNode;
};

export function AccessShell({ title, footer, children }: AccessShellProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative isolate grid min-h-dvh place-items-center overflow-clip px-4 py-20 outline-none">
      <AccessWorldMap />
      <LanguageSelect />
      <div className={surfaceStyles({ elevation: "raised", className: "w-full max-w-md overflow-hidden" })}>
        <div className="px-6 py-9 sm:px-10">
          <header className="mb-7 text-center">
            <Logo href="/" />
            <h1 className="font-heading mt-3 text-balance text-2xl/8 font-semibold tracking-tight">
              {title}
            </h1>
          </header>
          {children}
        </div>
        <p className="border-t bg-muted px-6 py-5 text-center text-sm">{footer}</p>
      </div>
    </main>
  );
}
