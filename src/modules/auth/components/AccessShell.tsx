import type { ReactNode } from "react";
import { AccessWorldMap } from "@/modules/auth/components/AccessWorldMap/AccessWorldMap";
import { LanguageSelect } from "@/modules/shell/components/LanguageSelect";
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
      className="relative isolate grid min-h-dvh grid-rows-[auto_1fr] gap-4 overflow-clip p-4 pb-8 outline-none sm:pb-16">
      <AccessWorldMap />
      <LanguageSelect className="items-end justify-self-end" />
      <div
        className={surfaceStyles({
          elevation: "raised",
          className: "w-full max-w-md place-self-center overflow-hidden",
        })}>
        <div className="px-6 py-9 sm:px-10">
          <header className="mb-7 text-center">
            <h1>
              <Logo href="/" />
            </h1>
            <p className="mt-2 text-pretty text-base leading-relaxed text-muted-foreground">{title}</p>
          </header>
          {children}
        </div>
        <footer className="border-t bg-muted px-6 py-5 text-center text-sm [&_a]:font-medium [&_a]:text-foreground [&_a]:underline-offset-4 [&_a]:hover:underline">
          {footer}
        </footer>
      </div>
    </main>
  );
}
