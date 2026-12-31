"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { flushSync } from "react-dom";
import { type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { validEmail } from "@/features/auth/lib/validEmail";
import { usePlanMembers } from "@/features/members/hooks/usePlanMembers";
import { type MemberAction, memberActions } from "@/features/members/lib/memberPolicy";
import { type ShareMember, type ShareTier, ShareTierSchema } from "@/features/members/types";
import type { PlannerExperience } from "@/features/plan/types";
import { invitePath } from "@/lib/urls/paths";
import { getErrorCode } from "@/trpc/errorCode";
import { Button } from "@/ui/components/button";
import { Avatar, Spinner } from "@/ui/components/display";
import { EmailField, Form, InputError, InputField, Select } from "@/ui/components/inputs";
import {
  ConfirmationDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DiscardChangesDialog,
  toast,
} from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

const MEMBER_ACTION_LABELS = {
  admin: "roleAdmin",
  member: "roleMember",
  leave: "leavePlanner",
  remove: "removeMember",
} as const satisfies Record<MemberAction, string>;

type PlanMembers = ReturnType<typeof usePlanMembers>;

type InviteFormValues = { email: string; tier: ShareTier };

type ShareDialogProps = {
  trip: Pick<PlannerExperience, "planId" | "canManageMembers" | "viewerUserId" | "isDemo">;
  onClose: () => void;
};

export function ShareDialog({ trip, onClose }: ShareDialogProps) {
  const { planId, canManageMembers, viewerUserId, isDemo } = trip;
  const t = useTranslations();
  const [discardOpen, setDiscardOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const members = usePlanMembers(planId);
  const inviteForm = useForm<InviteFormValues>({ defaultValues: { email: "", tier: "member" } });
  const inviteEmail = useWatch({ control: inviteForm.control, name: "email" });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (open || members.isMutating) return;
        // A typed email that was not sent can look like an invitation.
        if (inviteEmail) setDiscardOpen(true);
        else onClose();
      }}>
      <DialogContent className="max-w-xl">
        <DialogHeader
          title={t("sharePlanner")}
          description={t("sharePlannerDescription")}
          closeDisabled={members.isMutating}
        />
        <div className="grid grid-cols-1 gap-8 p-4 sm:p-5">
          {!canManageMembers ? (
            <p className="text-sm text-muted-foreground">{t(isDemo ? "demoInvite" : "onlyAdminsInvite")}</p>
          ) : (
            <div className="space-y-4">
              <InviteLink members={members} secondary={emailOpen} />
              {emailOpen ? (
                <InviteForm members={members} form={inviteForm} />
              ) : (
                <Button
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    flushSync(() => setEmailOpen(true));
                    inviteForm.setFocus("email");
                  }}>
                  {t("inviteByEmail")}
                </Button>
              )}
            </div>
          )}
          <MembersSection canManageMembers={canManageMembers} viewerUserId={viewerUserId} members={members} />
        </div>
      </DialogContent>
      <DiscardChangesDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        description={t("discardInvite")}
        onConfirm={onClose}
      />
    </Dialog>
  );
}

function inviteUrl(token: string): string {
  return `${window.location.origin}${invitePath(token)}`;
}

function InviteLink({ members, secondary }: { members: PlanMembers; secondary: boolean }) {
  const t = useTranslations();
  const { planId, data, isMutating, createInviteLink, deleteInviteLink } = members;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastCopy, setLastCopy] = useState<{ token: string; copied: boolean } | null>(null);
  // Removing a member also turns the link off, and then the last copy no longer counts.
  const token = data?.inviteToken;
  const copy = lastCopy?.token === token ? lastCopy : null;

  async function copyLink() {
    setLastCopy(null);
    // The server answers with the current link. Another admin may have replaced the one loaded here.
    const created = createInviteLink.mutateAsync({ planId });
    let copied = true;
    try {
      // Safari accepts a copy only during the tap itself, so the clipboard gets the link as a promise.
      const text = created.then(
        ({ inviteToken }) => new Blob([inviteUrl(inviteToken)], { type: "text/plain" })
      );
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
    } catch {
      copied = false;
    }
    try {
      setLastCopy({ token: (await created).inviteToken, copied });
    } catch {
      toast.error(t("inviteLinkFailed"));
    }
  }

  return (
    <div className="space-y-2">
      <Button
        icon={copy?.copied ? "Check" : "Link2"}
        variant={secondary ? "ghost" : "primary"}
        typography={secondary ? undefined : "prominent"}
        className="w-full"
        loading={createInviteLink.isPending}
        disabled={!data || isMutating}
        onClick={() => void copyLink()}>
        {t("copyInviteLink")}
      </Button>
      <output className="block text-sm font-medium empty:hidden">
        {copy?.copied ? t("inviteLinkCopied") : ""}
      </output>
      {copy && !copy.copied && (
        <InputField
          label={t("inviteLinkManual")}
          value={inviteUrl(copy.token)}
          readOnly
          onFocus={(event) => event.target.select()}
        />
      )}
      <p className="text-pretty text-sm text-muted-foreground">
        {t("inviteLinkHint")}{" "}
        {token && (
          <button
            type="button"
            disabled={isMutating}
            className="cursor-pointer rounded-sm text-foreground underline underline-offset-2 focus-visible:outline-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => setConfirmOpen(true)}>
            {t("turnOffInviteLink")}
          </button>
        )}
      </p>
      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("turnOffInviteLink")}
        description={t("turnOffInviteLinkConfirm")}
        confirmLabel={t("turnOffInviteLink")}
        onConfirm={async () => {
          await deleteInviteLink.mutateAsync({ planId });
        }}
      />
    </div>
  );
}

function InviteForm({ members, form }: { members: PlanMembers; form: UseFormReturn<InviteFormValues> }) {
  const t = useTranslations();
  const { planId, addMember, isLoading, isMutating } = members;
  const {
    register,
    resetField,
    setError,
    formState: { isSubmitting, isSubmitSuccessful },
  } = form;
  const disabled = isLoading || isMutating || isSubmitting;
  const added = addMember.variables;

  const onSubmit = async ({ email, tier }: InviteFormValues) => {
    try {
      await addMember.mutateAsync({ planId, email: email.trim(), tier });
      resetField("email");
      resetField("tier");
    } catch (error) {
      if (getErrorCode(error) === "PRECONDITION_FAILED") {
        setError("email", { message: "userNotRegistered" });
      } else {
        toast.error(t("addMemberFailed"));
      }
    }
  };

  return (
    <div className="space-y-2">
      <Form form={form} onSubmit={onSubmit} className="grid gap-3" noValidate aria-busy={isSubmitting}>
        <div className="min-w-0">
          <EmailField
            label={t("inviteByEmail")}
            aria-label={t("emailAddressPlaceholder")}
            required
            spellCheck={false}
            placeholder={t("emailAddressPlaceholder")}
            disabled={disabled}
            {...register("email", {
              validate: (value) => validEmail(value) || "emailInvalid",
              onChange: () => {
                if (addMember.isSuccess) addMember.reset();
              },
            })}
          />
        </div>
        <fieldset disabled={disabled} className="grid gap-2">
          <legend className="sr-only">{t("selectMemberRole")}</legend>
          {(["member", "admin"] as const).map((tier) => (
            <label key={tier} className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="radio"
                value={tier}
                {...register("tier")}
                className="mt-1 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-ring"
              />
              <span>
                <span className="font-medium">{t(MEMBER_ACTION_LABELS[tier])}</span>
                <span className="block text-muted-foreground">
                  {t(tier === "admin" ? "adminAccess" : "memberAccess")}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <Button type="submit" loading={isSubmitting} disabled={disabled}>
          {t("shareButton")}
        </Button>
      </Form>
      {isSubmitSuccessful && addMember.isSuccess && !isSubmitting ? (
        <output className="text-foreground block text-xs" aria-live="polite">
          <span>{t("memberAdded")}</span>{" "}
          {added && (
            <span className="wrap-anywhere">
              {added.email} · {t(MEMBER_ACTION_LABELS[added.tier])}
            </span>
          )}
        </output>
      ) : null}
    </div>
  );
}

type ShareMemberRowProps = {
  member: ShareMember;
  isOwner: boolean;
  actions: MemberAction[];
  members: PlanMembers;
};

function ShareMemberRow({ member, isOwner, actions, members }: ShareMemberRowProps) {
  const t = useTranslations();
  const { planId, isMutating } = members;
  const displayName = member.displayName ?? (isOwner ? t("ownerFallback") : t("userFallback"));
  const displayLabel = isOwner ? `${displayName} ${t("ownerSuffix")}` : displayName;
  const [confirmation, setConfirmation] = useState<"leave" | "remove" | null>(null);
  const selectItems = actions.map((value) => ({ value, label: t(MEMBER_ACTION_LABELS[value]) }));

  return (
    <div className="flex items-center justify-between gap-3 rounded-md py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar displayName={displayName} photoUrl={member.photoUrl} />
        <div className="min-w-0">
          <p className="text-foreground truncate text-sm font-medium">{displayLabel}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Select
          options={selectItems}
          value={member.tier}
          disabled={actions.length === 1 || isMutating}
          onValueChange={(value) => {
            if (value === "leave" || value === "remove") setConfirmation(value);
            else if (value !== null && value !== member.tier)
              members.updateTier.mutate(
                { planId, userId: member.userId, tier: ShareTierSchema.parse(value) },
                { onError: () => toast.error(t("unableToUpdateMembers")) }
              );
          }}
          aria-label={t("memberRoleLabel", { name: displayName })}
          className="w-32 shrink-0"
        />
      </div>
      <ConfirmationDialog
        open={confirmation !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setConfirmation(null);
        }}
        title={t(confirmation === "leave" ? "leavePlanner" : "removeMember")}
        description={
          confirmation === "leave"
            ? t("leavePlannerConfirm")
            : t(members.data?.inviteToken ? "removeMemberLinkConfirm" : "removeMemberConfirm", {
                name: displayName,
              })
        }
        confirmLabel={t(confirmation === "leave" ? "leavePlanner" : "removeMember")}
        errorMessage={t("unableToUpdateMembers")}
        onConfirm={async () => {
          if (confirmation === "leave") await members.leave.mutateAsync({ planId });
          else await members.removeMember.mutateAsync({ planId, userId: member.userId });
        }}
      />
    </div>
  );
}

function MembersSection({
  canManageMembers,
  viewerUserId,
  members,
}: {
  canManageMembers: boolean;
  viewerUserId: string;
  members: PlanMembers;
}) {
  const t = useTranslations();
  const { data, isLoading, error, isMutating, isFetching, refetch } = members;
  const isLeaving = members.leave.isPending;
  const adminCount = data?.members.filter(({ tier }) => tier === "admin").length ?? 0;

  return (
    <div className="space-y-3">
      {isLeaving ? (
        <p className="text-muted-foreground text-xs" aria-live="polite">
          {t("leavingPlanner")}
        </p>
      ) : null}
      {isLoading ? (
        <output className="text-muted-foreground flex items-center gap-2 text-sm">
          <Spinner className="size-4" />
          {t("loadingMembers")}
        </output>
      ) : null}
      {error ? (
        <div className="space-y-2">
          <InputError message={t("unableToLoadMembers")} />
          <Button variant="ghost" loading={isFetching} onClick={() => void refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : null}
      {data && !error ? (
        <div aria-busy={isMutating} className={cn("space-y-2", isLeaving && "opacity-50")}>
          {data.members.map((member) => (
            <ShareMemberRow
              key={member.userId}
              member={member}
              isOwner={member.userId === data.ownerId}
              actions={memberActions({
                member,
                ownerId: data.ownerId,
                adminCount,
                viewerUserId,
                canManageMembers,
              })}
              members={members}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
