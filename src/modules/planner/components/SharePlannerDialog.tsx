"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";

import { validEmail } from "@/features/auth/utils/validEmail";
import { usePlanMembers } from "@/features/members/hooks/usePlanMembers";
import { type MemberRowPolicyInput, resolveMemberRowPolicy } from "@/features/members/lib/memberPolicy";
import type { ShareTier } from "@/features/members/types";
import { SHARE_TIER_OPTIONS } from "@/features/members/types";
import { Avatar } from "@/ui/components/avatar";
import { Button, buttonVariants } from "@/ui/components/button";
import { Dialog, DialogContent, DialogHeader, DialogTriggerButton } from "@/ui/components/dialog";
import { ConfirmationDialog } from "@/ui/components/dialog/ConfirmationDialog";
import { Form } from "@/ui/components/form";
import { Share2 } from "@/ui/components/icon";
import { Spinner } from "@/ui/components/loading";
import { Tooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/utils/cn";

export function SharePlannerDialog({
  planId,
  canManageMembers,
  viewerUserId,
}: {
  planId: string;
  canManageMembers: boolean;
  viewerUserId: string | null;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const members = usePlanMembers(planId, open);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!members.isMutating) setOpen(nextOpen);
      }}>
      <Tooltip content={t("sharePlanner")}>
        <DialogTriggerButton
          type="button"
          aria-label={t("sharePlanner")}
          className={cn(buttonVariants({ variant: "ghost" }), "h-8 gap-1.5 px-2 py-0 md:border-border")}>
          <Share2 className="size-4 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">{t("shareButton")}</span>
        </DialogTriggerButton>
      </Tooltip>
      <DialogContent>
        <DialogHeader
          title={t("sharePlanner")}
          description={t("sharePlannerDescription")}
          closeDisabled={members.isMutating}
        />
        <div className="space-y-4 p-4">
          <InviteForm planId={planId} canManageMembers={canManageMembers} members={members} />
          <MembersSection
            planId={planId}
            canManageMembers={canManageMembers}
            viewerUserId={viewerUserId}
            members={members}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

const selectClassName =
  "border-input bg-background text-foreground min-h-11 w-32 shrink-0 rounded-md border px-3 py-2 text-base focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 md:min-h-9 md:text-sm";

type InviteFormValues = { email: string; tier: ShareTier };

function InviteForm({
  planId,
  canManageMembers,
  members,
}: {
  planId: string;
  canManageMembers: boolean;
  members: ReturnType<typeof usePlanMembers>;
}) {
  const t = useTranslations();
  const { addMember, isLoading, isMutating } = members;
  const emailId = useId();
  const form = useForm<InviteFormValues>({ defaultValues: { email: "", tier: "member" } });
  const {
    register,
    resetField,
    setError,
    clearErrors,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = form;
  const busy = addMember.isPending || isSubmitting;
  const disabled = !canManageMembers || isLoading || isMutating || busy;
  const errorMessage = errors.email?.message ?? errors.root?.message;

  const onSubmit = async ({ email, tier }: InviteFormValues) => {
    if (disabled) return;
    try {
      await addMember.mutateAsync({ planId, email: email.trim(), tier });
      resetField("email");
    } catch (error) {
      if (typeof error === "object" && error && "code" in error && error.code === "USER_NOT_REGISTERED") {
        setError("email", { message: t("userNotRegistered") });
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
        className="flex w-full flex-wrap items-center gap-2"
        noValidate
        aria-busy={busy}>
        <label htmlFor={emailId} className="sr-only">
          {t("emailAddressPlaceholder")}
        </label>
        <input
          id={emailId}
          type="email"
          required
          autoComplete="email"
          spellCheck={false}
          placeholder={t("emailAddressPlaceholder")}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errorMessage ? `${emailId}-error` : undefined}
          className="border-input bg-background text-foreground min-h-11 min-w-0 basis-full rounded-md border px-3 py-2 text-base md:min-h-9 md:flex-1 md:basis-auto md:text-sm"
          disabled={disabled}
          {...register("email", {
            validate: (value) => validEmail(value) || t("enterValidEmail"),
            onChange: () => {
              if (errors.root) clearErrors("root");
              if (addMember.isSuccess) addMember.reset();
            },
          })}
        />
        <select
          {...register("tier")}
          aria-label={t("selectMemberRole")}
          className={selectClassName}
          disabled={disabled}>
          {SHARE_TIER_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
        <Button type="submit" className="ml-auto shrink-0 gap-2" aria-busy={busy} disabled={disabled}>
          {busy ? <Spinner className="size-4" /> : null}
          {t("shareButton")}
        </Button>
      </Form>
      {!canManageMembers ? <p className="text-muted-foreground text-xs">{t("onlyAdminsInvite")}</p> : null}
      {isSubmitSuccessful && addMember.isSuccess && !busy ? (
        <output className="text-foreground block text-xs" aria-live="polite">
          {t("memberAdded")}
        </output>
      ) : null}
      {errorMessage ? (
        <p id={`${emailId}-error`} className="text-destructive-text text-xs" role="alert">
          {errorMessage}
        </p>
      ) : null}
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

  return (
    <div className="flex items-center justify-between gap-3 rounded-md py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar size="lg" displayName={displayName} />
        <div className="min-w-0">
          <p className="text-foreground truncate text-sm font-medium">{displayLabel}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <select
          className={selectClassName}
          value={member.tier}
          disabled={!canSelect || isMutating}
          aria-label={t("memberRoleLabel", { name: displayName })}
          onChange={(event) => {
            if (!canSelect || isMutating) return;
            const value = menuOptions.find((option) => option.value === event.target.value)?.value;
            if (value === "leave" || value === "remove") setConfirmation(value);
            else if (value && canManageMember)
              mutations.updateTier.mutate({ planId, userId: member.userId, tier: value });
          }}>
          {menuOptions.map(({ value, label }) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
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
  const { data, isLoading, error, updateTier, removeMember, leave, isMutating, isFetching, refetch } = query;
  const isLeaving = leave.isPending;
  const mutationError = updateTier.error || removeMember.error || leave.error;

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
          <p role="alert" className="text-destructive-text text-sm">
            {t("unableToLoadMembers")}
          </p>
          <Button
            variant="ghost"
            disabled={isFetching}
            aria-busy={isFetching}
            onClick={() => void refetch()}
            className="gap-2">
            {isFetching ? <Spinner className="size-4" /> : null}
            {t("retry")}
          </Button>
        </div>
      ) : null}
      {mutationError ? (
        <p role="alert" className="text-destructive-text text-xs">
          {t("unableToUpdateMembers")}
        </p>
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
