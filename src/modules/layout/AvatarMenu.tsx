"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { AccountSettingsDialog } from "@/modules/layout/AccountSettingsDialog";
import { supabase } from "@/supabase/client";
import { Button } from "@/ui/components/button";
import { Avatar } from "@/ui/components/display";
import { InputError } from "@/ui/components/inputs";
import { Popover, PopoverContent, PopoverTriggerButton, Tooltip } from "@/ui/components/overlays";

type AvatarMenuProps = {
  displayName: string | null;
  email: string | null;
  slug: string | null;
};

export function AvatarMenu({ displayName, email, slug }: AvatarMenuProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const signOutInFlight = useRef(false);
  const router = useRouter();

  async function handleSignOut() {
    if (signOutInFlight.current) return;
    signOutInFlight.current = true;
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } catch {
      signOutInFlight.current = false;
      setSigningOut(false);
      setSignOutFailed(true);
    }
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <Tooltip content={t("accountMenu")} position="bottom">
          <PopoverTriggerButton
            render={<Button variant="ghost" className="rounded-full p-0" />}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={t("accountMenu")}>
            <Avatar displayName={displayName} />
          </PopoverTriggerButton>
        </Tooltip>

        <PopoverContent
          className="w-48 max-w-[calc(100vw-2rem)] p-2"
          side="bottom"
          align="end"
          sideOffset={8}>
          <div className="px-3 pt-2 pb-1.5">
            <p className="text-muted-foreground truncate text-sm font-medium">
              {displayName ?? t("travelerFallback")}
            </p>
            {email ? <p className="text-muted-foreground/70 truncate text-xs">{email}</p> : null}
          </div>

          <Button
            icon="Settings"
            iconClassName="text-muted-foreground"
            variant="ghost"
            disabled={signingOut}
            onClick={() => {
              setOpen(false);
              setSettingsOpen(true);
            }}
            className="w-full justify-start">
            {t("settings")}
          </Button>

          <Button
            icon="LogOut"
            variant="ghost"
            loading={signingOut}
            aria-disabled={signingOut}
            aria-describedby={signOutFailed ? "sign-out-error" : undefined}
            onClick={handleSignOut}
            className="w-full justify-start text-destructive-text hover:bg-destructive/10 hover:text-destructive-text">
            {t("signOut")}
          </Button>
          {signOutFailed ? <InputError id="sign-out-error" message={t("signOutFailed")} /> : null}

          <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-2 text-[11px]">
            <Link
              href="/privacy"
              className="hover:text-foreground p-2 focus-visible:text-foreground inline-flex min-h-8 items-center underline-offset-2 hover:underline">
              {t("privacyPolicy")}
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              href="/terms"
              className="hover:text-foreground focus-visible:text-foreground inline-flex min-h-8 items-center underline-offset-2 hover:underline">
              {t("termsOfUse")}
            </Link>
          </div>
        </PopoverContent>
      </Popover>

      <AccountSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        displayName={displayName}
        slug={slug}
      />
    </>
  );
}
