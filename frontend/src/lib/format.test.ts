import { resetTimeZone, setTimeZone } from "./clock";
import {
  daysFromToday,
  formatDate,
  formatDateTime,
  longDate,
  money,
  parseDate,
  parseDateTime,
  plural,
  relativeTime,
  shortDate,
  shortMoney,
  toIsoDate,
  toLocalInput,
} from "./format";

test("money always shows dollars", () => {
  expect(money(0)).toBe("$0");
  expect(money(48200)).toBe("$48,200");
  expect(money(1_250_000)).toBe("$1,250,000");
  expect(money(62.5)).toBe("$63");
});

test("short money for chart axes", () => {
  expect(shortMoney(1_200_000)).toBe("$1.2M");
  expect(shortMoney(2_000_000)).toBe("$2M");
  expect(shortMoney(85_000)).toBe("$85k");
  expect(shortMoney(12_500)).toBe("$12.5k");
  expect(shortMoney(0)).toBe("$0");
});

test("dates", () => {
  expect(formatDate("2026-12-23")).toBe("23 Dec 2026");
  expect(formatDate(null)).toBe("");
  const today = new Date(2026, 11, 23);
  expect(shortDate("2026-12-29", today)).toBe("29 Dec");
  expect(shortDate("2027-01-05", today)).toBe("5 Jan 2027");
  expect(daysFromToday("2026-12-19", today)).toBe(-4);
  expect(daysFromToday("2026-12-23", today)).toBe(0);
});

test("relative time", () => {
  const now = new Date(2026, 11, 23, 15, 0);
  expect(relativeTime("2026-12-23T14:59:40", now)).toBe("Just now");
  expect(relativeTime("2026-12-23T14:55:00", now)).toBe("5 minutes ago");
  expect(relativeTime("2026-12-23T13:00:00", now)).toBe("2 hours ago");
  expect(relativeTime("2026-12-23T14:00:00", now)).toBe("1 hour ago");
  expect(relativeTime("2026-12-22T23:30:00", now)).toBe("Yesterday");
  expect(relativeTime("2026-12-20T10:00:00", now)).toBe("3 days ago");
  expect(relativeTime("2026-11-02T10:00:00", now)).toBe("2 Nov");
});

test("parsing dates as local time", () => {
  expect(parseDate("2026-12-23").getDate()).toBe(23);
  expect(parseDate("2026-12-23T10:00:00").getMonth()).toBe(11);
  const dateOnly = parseDateTime("2026-12-23");
  expect([dateOnly.getHours(), dateOnly.getDate()]).toEqual([0, 23]);
  expect(parseDateTime("2026-12-23T14:30:00").getHours()).toBe(14);
});

test("dates written for forms and headings", () => {
  expect(toIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  expect(toLocalInput(new Date(2026, 0, 5, 9, 7))).toBe("2026-01-05T09:07");
  expect(longDate(new Date(2026, 11, 23))).toBe("Wednesday 23 December 2026");
  expect(formatDateTime("2026-12-23T14:30:00")).toBe("23 Dec 2026, 14:30");
});

test("a future time shows as a date and singular minutes read naturally", () => {
  const now = new Date(2026, 11, 23, 15, 0);
  expect(relativeTime("2026-12-24T09:00:00", now)).toBe("24 Dec 2026");
  expect(relativeTime("2026-12-23T14:58:30", now)).toBe("1 minute ago");
});

test("plural picks the right form", () => {
  expect(plural(1, "deal")).toBe("1 deal");
  expect(plural(3, "deal")).toBe("3 deals");
  expect(plural(0, "activity", "activities")).toBe("0 activities");
});

test("shortMoney keeps the sign of negative values", () => {
  expect(shortMoney(-2_500_000)).toBe("$-2.5M");
  expect(shortMoney(999)).toBe("$999");
});

describe("defaults come from the team clock", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    setTimeZone("America/New_York");
    // 22:30 on 23 Dec in New York, already 24 Dec in UTC.
    vi.setSystemTime(new Date("2026-12-24T03:30:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    resetTimeZone();
  });

  test("days from today count from the team's today", () => {
    expect(daysFromToday("2026-12-23")).toBe(0);
    expect(daysFromToday("2026-12-24")).toBe(1);
    expect(daysFromToday("2026-12-22")).toBe(-1);
  });

  test("relative time counts from the team's now", () => {
    expect(relativeTime("2026-12-23T22:00:00")).toBe("30 minutes ago");
    expect(relativeTime("2026-12-23T20:30:00")).toBe("2 hours ago");
    expect(relativeTime("2026-12-22T23:30:00")).toBe("Yesterday");
  });

  test("a short date drops the year when it is the team's year", () => {
    expect(shortDate("2026-12-31")).toBe("31 Dec");
    expect(shortDate("2027-01-01")).toBe("1 Jan 2027");
  });

  test("the year turns over on the team's midnight, not UTC's", () => {
    vi.setSystemTime(new Date("2027-01-01T03:30:00Z"));
    expect(shortDate("2026-12-31")).toBe("31 Dec");
    expect(shortDate("2027-01-01")).toBe("1 Jan 2027");
    vi.setSystemTime(new Date("2027-01-01T05:00:00Z"));
    expect(shortDate("2027-01-01")).toBe("1 Jan");
    expect(shortDate("2026-12-31")).toBe("31 Dec 2026");
  });
});
