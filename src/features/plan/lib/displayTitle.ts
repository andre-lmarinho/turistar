export function displayTitle({
  title,
  destination,
}: {
  title: string | null;
  destination: string | null;
}): string {
  return title?.trim() || destination || "Untitled plan";
}
