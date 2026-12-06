"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { DateRange } from "react-day-picker";
import { type UseFormReturn, useController, useForm, useWatch } from "react-hook-form";
import { validEmail } from "@/features/auth/utils/validEmail";
import { usePlanMembers } from "@/features/members/hooks/usePlanMembers";
import { type MemberRowPolicyInput, resolveMemberRowPolicy } from "@/features/members/lib/memberPolicy";
import { SHARE_TIER_OPTIONS, type ShareTier } from "@/features/members/types";
import { DEFAULT_PLAN_COVER_IMAGE } from "@/features/plan/config";
import { descriptionLimit } from "@/features/plan/lib/tripSettings";
import type { PlannerExperience } from "@/features/plan/services/PlanService";
import { PlaceSearchInput } from "@/features/search/components/PlaceSearchInput";
import type { AutocompletePlace } from "@/features/search/types";
import { trpc } from "@/trpc/react";
import { Button } from "@/ui/components/button";
import { Avatar, ImageIcon, Settings, Share2, Spinner } from "@/ui/components/display";
import {
  DateRangePicker,
  FieldErrorMessage,
  Form,
  InputError,
  InputField,
  Label,
  Select,
} from "@/ui/components/inputs";
import { EmailField } from "@/ui/components/inputs/EmailField";
import { inputStyles } from "@/ui/components/inputs/inputStyles";
import { ConfirmationDialog, Dialog, DialogContent, DialogHeader } from "@/ui/components/overlays";
import { cn } from "@/ui/utils/cn";

const sections = { general: Settings, appearance: ImageIcon, sharing: Share2 };
export type SettingsSection = keyof typeof sections;

type DestinationValue = { name: string } & Partial<Omit<AutocompletePlace, "name">>;
type GeneralValues = { title: string; destination: DestinationValue; description: string };
type InviteFormValues = { email: string; tier: ShareTier };

type Props = {
  trip: PlannerExperience;
  initialSection: SettingsSection;
  title: string;
  titleSaving: boolean;
  saveTitle: (title: string) => Promise<boolean | undefined>;
  range?: DateRange;
  datesBusy: boolean;
  datesSyncFailed?: boolean;
  onRangeChange: (range: DateRange) => boolean;
  onSaved: (patch: Partial<PlannerExperience>) => void;
  onClose: () => void;
};

export function TripSettingsDialog({
  trip,
  initialSection,
  title,
  titleSaving,
  saveTitle,
  range,
  datesBusy,
  datesSyncFailed,
  onRangeChange,
  onSaved,
  onClose,
}: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [section, setSection] = useState(initialSection);
  const [dateDraft, setDateDraft] = useState<{ range: DateRange | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [feedback, setFeedback] = useState<"settingsSaveFailed" | "changesSaved" | "datesQueued" | null>(
    null
  );
  const update = trpc.viewer.plan.update.useMutation();
  const remove = trpc.viewer.plan.delete.useMutation();
  const members = usePlanMembers(trip.planId, section === "sharing" && !trip.isDemo);
  const inviteForm = useForm<InviteFormValues>({ defaultValues: { email: "", tier: "member" } });
  const inviteEmail = useWatch({ control: inviteForm.control, name: "email" });
  const generalForm = useForm<GeneralValues>({
    mode: "onChange",
    defaultValues: {
      title,
      destination: { name: trip.destination },
      description: trip.description ?? "",
    },
  });
  const destination = useController({
    control: generalForm.control,
    name: "destination",
    rules: { validate: (value) => Boolean(value.name.trim()) || "chooseDestination" },
  });
  const titleValue = useWatch({ control: generalForm.control, name: "title" });
  const destinationValue = useWatch({ control: generalForm.control, name: "destination" });
  const busy = saving || members.isMutating || remove.isPending || titleSaving;
  const datesValid = dateDraft === null || Boolean(dateDraft.range?.from && dateDraft.range.to && !datesBusy);
  const valid = Boolean(titleValue.trim()) && Boolean(destinationValue.name.trim()) && datesValid;
  const dirty = generalForm.formState.isDirty || dateDraft !== null;
  const anyDirty = dirty || Boolean(inviteEmail);
  const draftRange = dateDraft === null ? range : (dateDraft.range ?? undefined);
  const message =
    feedback === "datesQueued"
      ? datesSyncFailed
        ? "unsyncedChanges"
        : datesBusy
          ? "datesQueued"
          : "changesSaved"
      : feedback;

  async function save({ title: nextTitle, destination: nextDestination, description }: GeneralValues) {
    if (busy || !valid || !dirty) return;
    const placeName = nextDestination.name.trim();
    const savedValues = generalForm.formState.defaultValues ?? {
      title,
      destination: { name: trip.destination },
      description: trip.description ?? "",
    };
    const savedDestination = savedValues.destination ?? { name: trip.destination };
    const destinationChanged =
      placeName !== savedDestination.name ||
      nextDestination.latitude !== savedDestination.latitude ||
      nextDestination.longitude !== savedDestination.longitude ||
      nextDestination.country !== savedDestination.country ||
      nextDestination.countryCode !== savedDestination.countryCode;
    const descriptionChanged = description !== savedValues.description;
    const descriptionText = description.trim() || null;
    const titleChanged = nextTitle.trim() !== savedValues.title;
    const pendingDates = dateDraft?.range;
    setSaving(true);
    setFeedback(null);
    let failed = false;
    try {
      if (titleChanged) {
        const saved = await saveTitle(nextTitle);
        if (saved) generalForm.resetField("title", { defaultValue: nextTitle.trim() });
        else failed = true;
      }

      const country = nextDestination.countryCode ?? nextDestination.country;
      const destinationPatch = destinationChanged
        ? {
            ...nextDestination,
            name: placeName,
            ...(country !== undefined && { country }),
          }
        : undefined;

      if (destinationPatch || descriptionChanged) {
        try {
          await update.mutateAsync({
            planId: trip.planId,
            destination: destinationPatch,
            description: descriptionChanged ? descriptionText : undefined,
          });
          onSaved({
            ...(descriptionChanged && { description: descriptionText }),
            ...(destinationPatch && { destination: placeName }),
            ...(destinationPatch && {
              coordinates:
                nextDestination.latitude !== undefined && nextDestination.longitude !== undefined
                  ? { lat: nextDestination.latitude, lng: nextDestination.longitude }
                  : undefined,
            }),
          });
          if (destinationPatch) generalForm.resetField("destination", { defaultValue: nextDestination });
          if (descriptionChanged)
            generalForm.resetField("description", { defaultValue: descriptionText ?? "" });
        } catch {
          failed = true;
        }
      }

      if (dateDraft !== null) {
        if (pendingDates && onRangeChange(pendingDates)) setDateDraft(null);
        else failed = true;
      }
      setFeedback(failed ? "settingsSaveFailed" : pendingDates ? "datesQueued" : "changesSaved");
    } catch {
      setFeedback("settingsSaveFailed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (open || busy) return;
        if (anyDirty) {
          setDiscardOpen(true);
          return;
        }
        onClose();
      }}>
      <DialogContent className="flex h-[min(40rem,calc(100dvh-2rem))] w-[min(48rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl">
        <DialogHeader title={t("tripSettings")} description={t("tripSettingsHint")} closeDisabled={busy} />
        <div className="flex min-h-0 flex-1 flex-col border-t md:flex-row">
          <nav
            aria-label={t("tripSettings")}
            className="flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:w-40 md:flex-col md:border-e md:border-b-0 md:bg-muted/30">
            {(["general", "appearance", "sharing"] as const).map((key) => {
              const Icon = sections[key];
              return (
                <Button
                  key={key}
                  variant="ghost"
                  aria-pressed={section === key}
                  disabled={busy}
                  onClick={() => {
                    setSection(key);
                    setFeedback(null);
                  }}
                  className="flex-1 px-2 aria-pressed:bg-interactive-active md:flex-none md:justify-start">
                  <Icon className="hidden size-4 md:block" />
                  {t(key)}
                </Button>
              );
            })}
          </nav>
          <section
            aria-label={t(section)}
            className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 md:p-5">
            <h2 className="mb-4 text-lg font-semibold">{t(section)}</h2>
            <div hidden={section !== "sharing"}>
              <SharingSection
                planId={trip.planId}
                canManageMembers={trip.canManageMembers}
                viewerUserId={trip.viewerUserId}
                isDemo={trip.isDemo}
                members={members}
                inviteForm={inviteForm}
              />
            </div>
            {section === "general" && (
              <Form
                form={generalForm}
                noValidate
                className="grid gap-4"
                onChange={() => setFeedback(null)}
                onSubmit={save}>
                <InputField
                  label={t("tripNameLabel")}
                  required
                  disabled={busy}
                  {...generalForm.register("title", {
                    validate: (value) => Boolean(value.trim()) || "chooseTripName",
                  })}
                />
                <div>
                  <Label htmlFor="trip-destination">{t("destinationLabel")}</Label>
                  <PlaceSearchInput
                    id="trip-destination"
                    source="city-country"
                    value={destination.field.value.name}
                    onChange={(value) =>
                      destination.field.onChange(typeof value === "string" ? { name: value } : value)
                    }
                    disabled={busy}
                    aria-invalid={destination.fieldState.invalid}
                    aria-describedby={destination.fieldState.invalid ? "destination-error" : undefined}
                  />
                  <FieldErrorMessage fieldName="destination" id="destination-error" />
                </div>
                <div>
                  <Label id="trip-dates-label" htmlFor="trip-dates">
                    {t("travelDatesLabel")}
                  </Label>
                  <DateRangePicker
                    id="trip-dates"
                    value={draftRange}
                    resetOnSelect
                    disabled={busy || datesBusy}
                    aria-labelledby="trip-dates-label trip-dates"
                    aria-describedby="date-change-hint"
                    onChange={(value) => setDateDraft({ range: value ?? null })}
                  />
                  <p id="date-change-hint" className="mt-1 text-xs text-muted-foreground">
                    {t("tripDatesHint")}
                  </p>
                </div>
                <div>
                  <Label htmlFor="trip-description">{t("descriptionLabel")}</Label>
                  <textarea
                    id="trip-description"
                    className={`${inputStyles()} min-h-20 py-2`}
                    maxLength={descriptionLimit}
                    disabled={busy}
                    {...generalForm.register("description")}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {message &&
                    (message === "settingsSaveFailed" || message === "unsyncedChanges" ? (
                      <InputError message={t(message)} />
                    ) : (
                      <p role="status" className="text-sm">
                        {t(message)}
                      </p>
                    ))}
                  <Button type="submit" disabled={busy || !valid || !dirty}>
                    {t(saving ? "saving" : "saveChanges")}
                  </Button>
                </div>
              </Form>
            )}
            {section === "appearance" && (
              <div className="space-y-3">
                <Image
                  unoptimized
                  width={900}
                  height={506}
                  alt={t("tripCover")}
                  src={trip.coverImage?.trim() || DEFAULT_PLAN_COVER_IMAGE}
                  className="aspect-video h-auto w-full rounded-lg bg-muted object-cover"
                />
                <p className="text-sm text-muted-foreground">{t("coverManagedHint")}</p>
              </div>
            )}
            {section === "general" && trip.isOwner && (
              <div className="mt-5 flex items-center justify-between gap-4 border-t pt-4">
                <p className="text-sm text-muted-foreground">{t("deletePlannerDescription")}</p>
                <ConfirmationDialog
                  trigger={
                    <button
                      type="button"
                      disabled={busy}
                      className="rounded-lg bg-destructive px-3 py-2 text-sm text-destructive-foreground disabled:opacity-50">
                      {t("deleteAction")}
                    </button>
                  }
                  title={t("deletePlanner")}
                  description={t("deletePlannerDescription")}
                  confirmLabel={t("deleteAction")}
                  pendingLabel={t("deleting")}
                  isPending={remove.isPending}
                  onConfirm={async () => {
                    router.push(await remove.mutateAsync({ planId: trip.planId }));
                    router.refresh();
                  }}
                />
              </div>
            )}
          </section>
        </div>
      </DialogContent>
      <ConfirmationDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={t("discardSettingsTitle")}
        description={t("discardSettings")}
        confirmLabel={t("discardAction")}
        onConfirm={onClose}
      />
    </Dialog>
  );
}

function SharingSection({
  planId,
  canManageMembers,
  viewerUserId,
  isDemo = false,
  members,
  inviteForm,
}: {
  planId: string;
  canManageMembers: boolean;
  viewerUserId: string | null;
  isDemo?: boolean;
  members: ReturnType<typeof usePlanMembers>;
  inviteForm: UseFormReturn<InviteFormValues>;
}) {
  const t = useTranslations();
  return (
    <div className="space-y-4">
      {isDemo || !canManageMembers ? (
        <p className="text-sm text-muted-foreground">
          {t(isDemo ? "demoActionUnavailable" : "onlyAdminsInvite")}
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t("sharePlannerDescription")}</p>
          <InviteForm
            planId={planId}
            canManageMembers={canManageMembers}
            members={members}
            form={inviteForm}
          />
        </>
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
      if (typeof error === "object" && error && "code" in error && error.code === "USER_NOT_REGISTERED") {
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
        className="flex w-full flex-wrap items-start justify-center gap-2"
        noValidate
        aria-busy={busy}>
        <EmailField
          id={emailId}
          label=""
          aria-label={t("emailAddressPlaceholder")}
          required
          spellCheck={false}
          placeholder={t("emailAddressPlaceholder")}
          className="min-w-0 basis-full px-3 py-2 md:w-auto md:flex-1 md:basis-auto md:text-sm"
          disabled={disabled}
          {...register("email", {
            validate: (value) => validEmail(value) || "enterValidEmail",
            onChange: () => {
              if (errors.root) clearErrors("root");
              if (addMember.isSuccess) addMember.reset();
            },
          })}
        />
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
        <Button type="submit" className="ml-auto h-9 shrink-0" aria-busy={busy} disabled={disabled}>
          {busy ? <Spinner className="size-4" /> : null}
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
        <Avatar size="lg" displayName={displayName} />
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
