import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getTimeZone, now, resetTimeZone, setTimeZone, today } from "./clock";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  resetTimeZone();
});

const fields = (d: Date) => [
  d.getFullYear(),
  d.getMonth() + 1,
  d.getDate(),
  d.getHours(),
  d.getMinutes(),
  d.getSeconds(),
];

test("before a zone is set it follows the browser", () => {
  vi.setSystemTime(new Date(2026, 11, 23, 15, 30, 10));
  expect(fields(now())).toEqual([2026, 12, 23, 15, 30, 10]);
  expect(getTimeZone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
});

test("now and today are read in the team zone", () => {
  setTimeZone("America/New_York");
  vi.setSystemTime(new Date("2026-12-23T15:30:10Z"));
  expect(getTimeZone()).toBe("America/New_York");
  expect(fields(now())).toEqual([2026, 12, 23, 10, 30, 10]);
  expect(fields(today())).toEqual([2026, 12, 23, 0, 0, 0]);
});

test("a late evening in New York is already the next day in UTC, and still today for the team", () => {
  setTimeZone("America/New_York");
  vi.setSystemTime(new Date("2026-12-24T03:30:00Z"));
  expect(fields(now())).toEqual([2026, 12, 23, 22, 30, 0]);
  expect(fields(today())).toEqual([2026, 12, 23, 0, 0, 0]);
  setTimeZone("UTC");
  expect(fields(today())).toEqual([2026, 12, 24, 0, 0, 0]);
});

test("midnight reads as hour 0 and not 24", () => {
  setTimeZone("America/New_York");
  vi.setSystemTime(new Date("2026-12-24T05:00:00Z"));
  expect(fields(now())).toEqual([2026, 12, 24, 0, 0, 0]);
});

test("the day the clocks change", () => {
  setTimeZone("America/New_York");
  // 2027-03-14: clocks go forward at 02:00. 06:59 UTC is 01:59 EST, 07:00 UTC is 03:00 EDT.
  vi.setSystemTime(new Date("2027-03-14T06:59:00Z"));
  expect(fields(now()).slice(0, 5)).toEqual([2027, 3, 14, 1, 59]);
  vi.setSystemTime(new Date("2027-03-14T07:00:00Z"));
  expect(fields(now()).slice(0, 5)).toEqual([2027, 3, 14, 3, 0]);
  expect(fields(today())).toEqual([2027, 3, 14, 0, 0, 0]);
  // 2026-11-01: clocks go back. 05:30 UTC is 01:30 EDT, and 06:30 UTC is 01:30 EST: still the same day.
  vi.setSystemTime(new Date("2026-11-01T06:30:00Z"));
  expect(fields(today())).toEqual([2026, 11, 1, 0, 0, 0]);
});

test("the last day of a month rolls into the next one", () => {
  setTimeZone("America/New_York");
  vi.setSystemTime(new Date("2026-12-31T23:59:59-05:00"));
  expect(fields(today())).toEqual([2026, 12, 31, 0, 0, 0]);
  vi.setSystemTime(new Date("2027-01-01T00:00:00-05:00"));
  expect(fields(today())).toEqual([2027, 1, 1, 0, 0, 0]);
  vi.setSystemTime(new Date("2028-02-29T12:00:00-05:00"));
  expect(fields(today())).toEqual([2028, 2, 29, 0, 0, 0]);
});

test("a zone ahead of UTC", () => {
  setTimeZone("Asia/Tokyo");
  vi.setSystemTime(new Date("2026-12-23T20:00:00Z"));
  expect(fields(today())).toEqual([2026, 12, 24, 0, 0, 0]);
  expect(now().getHours()).toBe(5);
});

test("a name that isn't a time zone is ignored", () => {
  setTimeZone("America/New_York");
  setTimeZone("Not/AZone");
  expect(getTimeZone()).toBe("America/New_York");
});
