/** Gap between activity positions; new activities are inserted into the gap and equal positions keep their arrival order. */
export const POSITION_SCALE = 1024;

export function parsePosition(position?: string): number | null {
  if (!position?.trim()) return null;
  const num = Number(position);
  return Number.isFinite(num) ? num : null;
}

export function midpoint(left?: string, right?: string): string {
  const leftVal = parsePosition(left) ?? 0;
  const rightVal = parsePosition(right) ?? 0;
  if (!right && !left) return String(POSITION_SCALE);
  if (!right) return String(leftVal + POSITION_SCALE);
  if (!left) return String(rightVal / 2 || POSITION_SCALE);
  return String((leftVal + rightVal) / 2);
}

export function normalizePositions<T extends { position?: string }>(
  items: T[]
): (T & { position: string })[] {
  return items.map((item, index) => ({
    ...item,
    position: item.position || String((index + 1) * POSITION_SCALE),
  }));
}
