import { daysFromToday, formatDate, money, relativeTime, shortDate, shortMoney } from "./format";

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
