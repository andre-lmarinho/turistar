"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { type UseFormReturn, useController, useForm, useWatch } from "react-hook-form";
import { validEmail } from "@/features/auth/utils/validEmail";
import { usePlanMembers } from "@/features/members/hooks/usePlanMembers";
import { type MemberRowPolicyInput, resolveMemberRowPolicy } from "@/features/members/lib/memberPolicy";
import { SHARE_TIER_OPTIONS, type ShareTier } from "@/features/members/types";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import { isRecord } from "@/lib/typeGuards";
import { Button } from "@/ui/components/button";
import { Avatar, Spinner } from "@/ui/components/display";
import { EmailField, Form, InputError, Select } from "@/ui/components/inputs";
import { ConfirmationDialog, Dialog, DialogContent, DialogHeader } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

type InviteFormValues = { email: string; tier: ShareTier };

type ShareDialogProps = {
  trip: Pick<PlannerExperience, "planId" | "canManageMembers" | "viewerUserId" | "isDemo">;
  onClose: () => void;
};

export function ShareDialog({ trip, onClose }: ShareDialogProps) {
  const { planId, canManageMembers, viewerUserId, isDemo } = trip;
  const t = useTranslations();
  const [discardOpen, setDiscardOpen] = useState(false);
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
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain">
        <DialogHeader
          title={t("sharePlanner")}
          description={t("sharePlannerDescription")}
          closeDisabled={members.isMutating}
        />
        <div className="grid gap-4 p-4 sm:p-5">
          {isDemo || !canManageMembers ? (
            <p className="text-sm text-muted-foreground">
              {t(isDemo ? "demoActionUnavailable" : "onlyAdminsInvite")}
            </p>
          ) : (
            <InviteForm
              planId={planId}
              canManageMembers={canManageMembers}
              members={members}
              form={inviteForm}
            />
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
      <ConfirmationDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={t("discardSettingsTitle")}
        description={t("discardInvite")}
        confirmLabel={t("discardAction")}
        onConfirm={onClose}
      />
    </Dialog>
  );
}

function InviteForm({
  planId,
  canManageMembers,
  members,
  form,
}: {
  planId: string;
  canManageMembers: boolean;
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
    clearErrors,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = form;
  const tierField = useController({ control: form.control, name: "tier" });
  const busy = addMember.isPending || isSubmitting;
  const disabled = !canManageMembers || isLoading || isMutating || busy;
  const rootErrorMessage = errors.root?.message;
  const tierOptions = SHARE_TIER_OPTIONS.map(({ value, label }) => ({ value, label: t(label) }));

  const onSubmit = async ({ email, tier }: InviteFormValues) => {
    if (disabled) return;
    try {
      await addMember.mutateAsync({ planId, email: email.trim(), tier });
      resetField("email");
    } catch (error) {
      if (isRecord(error) && isRecord(error.data) && error.data.reason === "USER_NOT_REGISTERED") {
        setError("email", { message: "userNotRegistered" });
      } else {
        setError("root", { message: t("addMemberFailed") });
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
            label=""
            aria-label={t("emailAddressPlaceholder")}
            required
            spellCheck={false}
            placeholder={t("emailAddressPlaceholder")}
            disabled={disabled}
            {...register("email", {
              validate: (value) => validEmail(value) || "enterValidEmail",
              onChange: () => {
                if (errors.root) clearErrors("root");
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
        <Button type="submit" loading={busy} disabled={disabled}>
          {t("shareButton")}
        </Button>
      </Form>
      {isSubmitSuccessful && addMember.isSuccess && !busy ? (
        <output className="text-foreground block text-xs" aria-live="polite">
          {t("memberAdded")}
        </output>
      ) : null}
      {rootErrorMessage ? <InputError message={rootErrorMessage} /> : null}
    </div>
  );
}

const LEAVE_OPTION = {
  value: "leave",
  label: "leavePlanner",
} as const;
const REMOVE_OPTION = {
  value: "remove",
  label: "removeMember",
} as const;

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
  const updateFailed = mutations.updateTier.error && mutations.updateTier.variables?.userId === member.userId;
  const policy = resolveMemberRowPolicy({ member, ownerId, adminCount, viewerUserId, canManageMembers });
  const { canRemove, canSelfLeave, canSelect, canManageMember, tierOptions } = policy;
  const menuOptions = [
    ...tierOptions,
    ...(canSelfLeave ? [LEAVE_OPTION] : []),
    ...(canRemove ? [REMOVE_OPTION] : []),
  ];
  const displayName = member.displayName ?? (policy.isOwner ? t("ownerFallback") : t("userFallback"));
  const displayLabel = policy.isOwner ? `${displayName} ${t("ownerSuffix")}` : displayName;
  const [confirmation, setConfirmation] = useState<"leave" | "remove" | null>(null);
  const selectItems = menuOptions.map(({ value, label }) => ({ value, label: t(label) }));

  return (
    <div className="flex items-center justify-between gap-3 rounded-md py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar displayName={displayName} />
        <div className="min-w-0">
          <p className="text-foreground truncate text-sm font-medium">{displayLabel}</p>
          {updateFailed ? <InputError message={t("unableToUpdateMembers")} /> : null}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Select
          options={selectItems}
          value={member.tier}
          disabled={!canSelect || isMutating}
          onValueChange={(value) => {
            if (value === null) return;
            if (!canSelect || isMutating) return;
            const option = menuOptions.find((item) => item.value === value);
            if (!option) return;
            if (option.value === "leave" || option.value === "remove") setConfirmation(option.value);
            else if (canManageMember)
              mutations.updateTier.mutate({ planId, userId: member.userId, tier: option.value });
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
            : t("removeMemberConfirm", { name: displayName })
        }
        confirmLabel={t(confirmation === "leave" ? "leavePlanner" : "removeMember")}
        cancelLabel={t("cancel")}
        closeLabel={t("close")}
        errorMessage={t("unableToUpdateMembers")}
        isPending={isMutating}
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
  viewerUserId: string | null;
  members: ReturnType<typeof usePlanMembers>;
}) {
  const t = useTranslations();
  const { data, isLoading, error, leave, isMutating, isFetching, refetch } = query;
  const isLeaving = leave.isPending;

  const ownerId = data?.ownerId ?? null;
  const members = data?.members ?? [];
  const adminCount = members.filter((member) => member.tier === "admin").length;
  const hasMembers = members.length > 0;
  const isReady = !isLoading && !error;
  const shouldShowEmpty = isReady && !hasMembers;
  const shouldShowList = isReady && hasMembers;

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
      {shouldShowEmpty ? <p className="text-muted-foreground text-xs">{t("noMembersYet")}</p> : null}
      {shouldShowList ? (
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
