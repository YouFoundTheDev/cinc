const TZ = "Europe/Bucharest";
export const fmtDate = (iso: string | Date) =>
  new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(new Date(iso));
export const fmtDayMonth = (iso: string | Date) =>
  new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", timeZone: TZ }).format(new Date(iso));
export const fmtTime = (iso: string | Date) =>
  new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(iso));
export const fmtDateTime = (iso: string | Date) => `${fmtDayMonth(iso)}, ${fmtTime(iso)}`;
export const fmtLong = (iso: string | Date) =>
  new Intl.DateTimeFormat("ro-RO", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(new Date(iso));

export function ageOn(birthDate: string, now: Date): number {
  const b = new Date(birthDate);
  let a = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) a--;
  return a;
}
