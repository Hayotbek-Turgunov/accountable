import { readFileSync } from "node:fs";
import path from "node:path";
import { vi } from "vitest";
import { setDeviceDark } from "../test/device";
import { saveTheme, THEME_KEY } from "./theme";

// The script can't import theme.ts, so this runs the real one from index.html to keep the two in step.
const html = readFileSync(path.resolve(import.meta.dirname, "../../index.html"), "utf8");
const page = new DOMParser().parseFromString(html, "text/html");
const script = page.querySelector("head script:not([src])")?.textContent ?? "";
const boot = () => new Function(script)();
const dark = () => document.documentElement.dataset.theme === "dark";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("the script was found", () => {
  expect(script).toContain("accountable-theme");
});

test("a saved dark mode is applied before the app loads", () => {
  saveTheme("dark");
  boot();
  expect(dark()).toBe(true);
});

test.each([
  [true, true],
  [false, false],
])("a saved System, with the device dark %s, is dark: %s", (device, expected) => {
  setDeviceDark(device);
  saveTheme("system");
  boot();
  expect(dark()).toBe(expected);
});

test.each([null, "light", "blue", "System", ""])(
  "with %j stored, the page stays light even on a dark device",
  (stored) => {
    setDeviceDark(true);
    if (stored !== null) localStorage.setItem(THEME_KEY, stored);
    boot();
    expect(dark()).toBe(false);
  },
);

test("a saved dark mode wins over a light device", () => {
  setDeviceDark(false);
  saveTheme("dark");
  boot();
  expect(dark()).toBe(true);
});

test("a browser that refuses localStorage still loads", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  expect(boot).not.toThrow();
  expect(dark()).toBe(false);
});

test("a browser with no matchMedia loads, and System stays light", () => {
  const original = window.matchMedia;
  // @ts-expect-error a browser with no matchMedia
  window.matchMedia = undefined;
  try {
    saveTheme("system");
    expect(boot).not.toThrow();
    expect(dark()).toBe(false);
    saveTheme("dark");
    boot();
    expect(dark()).toBe(true);
  } finally {
    window.matchMedia = original;
  }
});
