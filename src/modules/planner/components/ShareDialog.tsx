"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { type UseFormReturn, useController, useForm, useWatch } from "react-hook-form";
import { validEmail } from "@/features/auth/lib/validEmail";
import { usePlanMembers } from "@/features/members/hooks/usePlanMembers";
import { type MemberRowPolicyInput, resolveMemberRowPolicy } from "@/features/members/lib/memberPolicy";
import { type ShareTier, ShareTierSchema } from "@/features/members/types";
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
} as const;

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
  const members = usePlanMembers(planId, !isDemo);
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
          {isDemo || !canManageMembers ? (
            <p className="text-sm text-muted-foreground">
              {t(isDemo ? "demoActionUnavailable" : "onlyAdminsInvite")}
            </p>
          ) : (
            <div className="space-y-4">
              <InviteLink planId={planId} members={members} />
              {emailOpen ? (
                <InviteForm planId={planId} members={members} form={inviteForm} />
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
          {!isDemo && (
            <MembersSection
              planId={planId}
              canManageMembers={canManageMembers}
              viewerUserId={viewerUserId}
              members={members}
            />
          )}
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

function InviteLink({ planId, members }: { planId: string; members: ReturnType<typeof usePlanMembers> }) {
  const t = useTranslations();
  const { data, isMutating, createInviteLink, deleteInviteLink } = members;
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
        typography="prominent"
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

function InviteForm({
  planId,
  members,
  form,
}: {
  planId: string;
  members: ReturnType<typeof usePlanMembers>;
  form: UseFormReturn<InviteFormValues>;
}) {
  const t = useTranslations();
  const { addMember, isLoading, isMutating } = members;
  const emailId = useId();
  const {
    register,
    resetField,
    setError,
    formState: { isSubmitting, isSubmitSuccessful },
  } = form;
  const tierField = useController({ control: form.control, name: "tier" });
  const busy = addMember.isPending || isSubmitting;
  const disabled = isLoading || isMutating || busy;
  const tierOptions = ShareTierSchema.options.map((value) => ({
    value,
    label: t(MEMBER_ACTION_LABELS[value]),
  }));

  const onSubmit = async ({ email, tier }: InviteFormValues) => {
    if (disabled) return;
    try {
      await addMember.mutateAsync({ planId, email: email.trim(), tier });
      resetField("email");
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
      <Form
        form={form}
        onSubmit={onSubmit}
        className="grid grid-cols-[1fr_auto] items-start gap-2 sm:grid-cols-[1fr_auto_auto]"
        noValidate
        aria-busy={busy}>
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <EmailField
            id={emailId}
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
        <Select
          options={tierOptions}
          name={tierField.field.name}
          value={tierField.field.value}
          onValueChange={(value) => {
            if (value !== null) tierField.field.onChange(value);
          }}
          disabled={disabled}
          aria-label={t("selectMemberRole")}
          className="w-32 shrink-0"
          triggerProps={{ ref: tierField.field.ref, onBlur: tierField.field.onBlur }}
        />
        <Button type="submit" variant="accent" loading={busy} disabled={disabled}>
          {t("shareButton")}
        </Button>
      </Form>
      {isSubmitSuccessful && addMember.isSuccess && !busy ? (
        <output className="text-foreground block text-xs" aria-live="polite">
          {t("memberAdded")}
        </output>
      ) : null}
    </div>
  );
}

type ShareMemberRowProps = MemberRowPolicyInput & {
  planId: string;
  mutations: ReturnType<typeof usePlanMembers>;
};

function ShareMemberRow({
  member,
  planId,
  ownerId,
  adminCount,
  viewerUserId,
  canManageMembers,
  mutations,
}: ShareMemberRowProps) {
  const t = useTranslations();
  const { isMutating } = mutations;
  const policy = resolveMemberRowPolicy({ member, ownerId, adminCount, viewerUserId, canManageMembers });
  const { canRemove, canSelfLeave, canSelect, canManageMember, tierOptions } = policy;
  const actions = [
    ...tierOptions,
    ...(canSelfLeave ? (["leave"] as const) : []),
    ...(canRemove ? (["remove"] as const) : []),
  ];
  const displayName = member.displayName ?? (policy.isOwner ? t("ownerFallback") : t("userFallback"));
  const displayLabel = policy.isOwner ? `${displayName} ${t("ownerSuffix")}` : displayName;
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
          disabled={!canSelect || isMutating}
          onValueChange={(value) => {
            if (value === "leave" || value === "remove") setConfirmation(value);
            else if (value !== null && canManageMember)
              mutations.updateTier.mutate(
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
            : t(mutations.data?.inviteToken ? "removeMemberLinkConfirm" : "removeMemberConfirm", {
                name: displayName,
              })
        }
        confirmLabel={t(confirmation === "leave" ? "leavePlanner" : "removeMember")}
        errorMessage={t("unableToUpdateMembers")}
        onConfirm={async () => {
          if (confirmation === "leave") await mutations.leave.mutateAsync({ planId });
          else await mutations.removeMember.mutateAsync({ planId, userId: member.userId });
        }}
      />
    </div>
  );
}

function MembersSection({
  planId,
  canManageMembers,
  viewerUserId,
  members: query,
}: {
  planId: string;
  canManageMembers: boolean;
  viewerUserId: string;
  members: ReturnType<typeof usePlanMembers>;
}) {
  const t = useTranslations();
  const { data, isLoading, error, leave, isMutating, isFetching, refetch } = query;
  const isLeaving = leave.isPending;

  const ownerId = data?.ownerId ?? null;
  const members = data?.members ?? [];
  const adminCount = members.filter((member) => member.tier === "admin").length;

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
          <Button variant="ghost" disabled={isFetching} loading={isFetching} onClick={() => void refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : null}
      {data && !error ? (
        <div aria-busy={isMutating} className={cn("space-y-2", isLeaving && "opacity-50")}>
          {members.map((member) => (
            <ShareMemberRow
              key={member.userId}
              planId={planId}
              member={member}
              ownerId={ownerId}
              adminCount={adminCount}
              viewerUserId={viewerUserId}
              canManageMembers={canManageMembers}
              mutations={query}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
