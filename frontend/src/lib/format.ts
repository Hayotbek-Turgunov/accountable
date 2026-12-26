import { now as teamNow, today as teamToday } from "./clock";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** $48,200 */
export function money(value: number): string {
  return dollars.format(Math.round(value));
}

/** Short money for chart axes: $1.2M, $85k, $0 */
export function shortMoney(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${trim(value / 1_000_000)}M`;
  if (abs >= 1_000) return `$${trim(value / 1_000)}k`;
  return `$${Math.round(value)}`;
}

function trim(n: number): string {
  return n.toFixed(1).replace(/\.0$/, "");
}

/** Reads a YYYY-MM-DD date as a local date. */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Reads an ISO date-time from the server as local time. */
export function parseDateTime(iso: string): Date {
  return new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
}

export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** For <input type="datetime-local">: 2026-12-23T14:30 */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${toIsoDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 23 Dec 2026 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = parseDate(iso);
  return `${date.getDate()} ${date.toLocaleString("en-US", { month: "short" })} ${date.getFullYear()}`;
}

/** 29 Dec, adding the year only when it isn't this year's. */
export function shortDate(iso: string, today: Date = teamToday()): string {
  const date = parseDate(iso);
  const month = date.toLocaleString("en-US", { month: "short" });
  return date.getFullYear() === today.getFullYear()
    ? `${date.getDate()} ${month}`
    : `${date.getDate()} ${month} ${date.getFullYear()}`;
}

/** Wednesday 23 December 2026 */
export function longDate(date: Date): string {
  const weekday = date.toLocaleString("en-US", { weekday: "long" });
  const month = date.toLocaleString("en-US", { month: "long" });
  return `${weekday} ${date.getDate()} ${month} ${date.getFullYear()}`;
}

/** 23 Dec 2026, 14:30 */
export function formatDateTime(iso: string): string {
  const date = parseDateTime(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${formatDate(toIsoDate(date))}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "Just now", "5 minutes ago", "2 hours ago", "Yesterday", "3 days ago", then the date. */
export function relativeTime(iso: string, now: Date = teamNow()): string {
  const then = parseDateTime(iso);
  const seconds = Math.round((now.getTime() - then.getTime()) / 1000);
  if (seconds < 0) return formatDate(toIsoDate(then));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const days = Math.round((startOfDay(now) - startOfDay(then)) / 86_400_000);
  if (days === 0) {
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return shortDate(toIsoDate(then), now);
}

/** Whole days from today to the date: negative when it has passed. */
export function daysFromToday(iso: string, today: Date = teamToday()): number {
  return Math.round((startOfDay(parseDate(iso)) - startOfDay(today)) / 86_400_000);
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
