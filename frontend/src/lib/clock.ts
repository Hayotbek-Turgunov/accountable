/**
 * The team's clock. Everything on screen that depends on "today" or "now" reads it from here, so
 * every person sees the same day as the server does, wherever their own computer is.
 *
 * Both functions return a plain `Date` whose local fields (getDate, getHours and so on) show the
 * team's wall-clock time. That keeps the formatters in `format.ts`, which read local fields, working
 * as they are. The value is for reading its fields, not for comparing with real instants.
 *
 * Until `setTimeZone` is called (after `/api/me` answers), the clock follows the browser's own zone.
 * The sign-in screen and the first moments of a page load are the only times that is used.
 */

let zone: string | undefined;

/** Valid if `Intl` knows the name. */
function isZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/** Sets the team's time zone, such as "America/New_York". A name `Intl` doesn't know is ignored. */
export function setTimeZone(name: string): void {
  if (isZone(name)) zone = name;
}

/** Goes back to the browser's own zone. For tests. */
export function resetTimeZone(): void {
  zone = undefined;
}

/** The zone in use: the team's once set, the browser's before that. */
export function getTimeZone(): string {
  return zone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The current moment as the team's wall clock reads it, to the second. */
export function now(): Date {
  const instant = new Date();
  if (!zone) return instant;
  const parts: Record<string, number> = {};
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  for (const part of format.formatToParts(instant)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

/** Today's date in the team's zone, at midnight. */
export function today(): Date {
  const current = now();
  return new Date(current.getFullYear(), current.getMonth(), current.getDate());
}
