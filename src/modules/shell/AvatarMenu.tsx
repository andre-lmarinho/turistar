"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { buildLoginHref } from "@/lib/urls/paths";
import {
  type Account,
  AccountSettingsDialog,
} from "@/modules/shell/AccountSettingsDialog/AccountSettingsDialog";
import { signOut } from "@/modules/shell/signOut";
import { Button } from "@/ui/components/button";
import { Avatar } from "@/ui/components/display";
import { Popover, PopoverContent, PopoverTriggerButton, Tooltip } from "@/ui/components/overlays";

export function AvatarMenu(account: Account) {
  const { displayName, photoUrl } = account;
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      // If the session survived, /login sends the person back to the dashboard.
    }
    router.replace(buildLoginHref());
    router.refresh();
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <Tooltip content={t("accountMenu")} position="bottom">
          <PopoverTriggerButton
            render={<Button variant="ghost" className="rounded-full p-0" />}
            aria-label={t("accountMenu")}>
            <Avatar displayName={displayName} photoUrl={photoUrl} />
          </PopoverTriggerButton>
        </Tooltip>

        <PopoverContent
          aria-label={t("accountMenu")}
          className="w-48 max-w-[calc(100vw-2rem)] p-1"
          align="end">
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
            onClick={handleSignOut}
            className="w-full justify-start text-destructive-text hover:bg-destructive/10 hover:text-destructive-text">
            {t("signOut")}
          </Button>
        </PopoverContent>
      </Popover>

      <AccountSettingsDialog {...account} open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}
