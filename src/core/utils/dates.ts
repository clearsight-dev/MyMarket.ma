const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "Sep 24, 2026": production's short date (its `formatShortDate`), in the phone's time zone. Empty for
 * a date that can't be read. The month names are English, as production's were; a shared, translated
 * `format.date` is a planned app-contract piece (docs/ARCHITECTURE.md §6.3).
 */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

const FULL_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** A date that can be read, or null. */
function readDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "October 2026": a month's heading over the lines in it, in the phone's time zone. Empty for a date that can't be read. */
export function monthAndYear(iso: string | null | undefined): string {
  const date = readDate(iso);
  return date ? `${FULL_MONTHS[date.getMonth()]} ${date.getFullYear()}` : "";
}

/** "Oct 5": a day under its month's heading, which already says the year. Empty for a date that can't be read. */
export function monthAndDay(iso: string | null | undefined): string {
  const date = readDate(iso);
  return date ? `${MONTHS[date.getMonth()]} ${date.getDate()}` : "";
}

/** "June 14, 2026": a blog article's day, its month in full (as the blog section's cards), in the phone's time zone. Empty for a date that can't be read. */
export function longDate(iso: string | null | undefined): string {
  const date = readDate(iso);
  return date ? `${FULL_MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}` : "";
}
