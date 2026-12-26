type AvatarProps = {
  displayName: string | null;
};

export function Avatar({ displayName }: AvatarProps) {
  const initial = displayName?.trim().charAt(0)?.toUpperCase() || "T";

  return (
    <span className="h-9 w-9 shrink-0 text-base bg-muted-foreground text-muted inline-flex items-center justify-center rounded-full font-semibold">
      {initial}
    </span>
  );
}
