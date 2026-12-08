"use client";

import { Logo } from "@/ui/components/display";
import { DesktopActions } from "./components/DesktopActions";

export function Navbar() {
  return (
    <header className="shrink-0 border-b bg-background">
      <nav className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-2 sm:px-6">
        <Logo href="/" />
        <DesktopActions />
      </nav>
    </header>
  );
}
