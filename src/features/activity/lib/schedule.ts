function timeToMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function timeFromMinutes(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const remainder = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function getActivityEndTime(startTime: string, duration: string): string {
  const startMinutes = timeToMinutes(startTime);
  const durationHours = Number(duration);
  if (startMinutes === null || duration === "" || !Number.isFinite(durationHours) || durationHours < 0) {
    return "";
  }
  return timeFromMinutes(startMinutes + Math.round(durationHours * 60));
}

export function getActivityDuration(startTime: string, endTime: string): string {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  if (startMinutes === null || endMinutes === null) return "";
  const durationMinutes = (endMinutes - startMinutes + 1440) % 1440;
  return String(durationMinutes / 60);
}
