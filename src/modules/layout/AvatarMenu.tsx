"use client";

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
  slug: string | null;
  email: string | null;
};

export function AvatarMenu({ displayName, slug, email }: AvatarMenuProps) {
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
      // The default scope ends every session of the account, and all demo visitors share one account.
      const { error } = await supabase.auth.signOut({ scope: "local" });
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
          aria-label={t("accountMenu")}
          className="w-48 max-w-[calc(100vw-2rem)] p-1"
          side="bottom"
          align="end"
          sideOffset={8}>
          <p className="px-2 py-1.5 text-muted-foreground truncate text-xs">
            {displayName ?? t("travelerFallback")}
          </p>

          <Button
            icon="Settings"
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
        </PopoverContent>
      </Popover>

      <AccountSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        displayName={displayName}
        slug={slug}
        email={email}
      />
    </>
  );
}
