import { vi } from "vitest";
import { deviceListeners, setDeviceDark } from "../test/device";
import { applyTheme, readTheme, resolveTheme, saveTheme, THEME_KEY } from "./theme";

afterEach(() => {
  applyTheme("light");
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

function refuse(method: "getItem" | "setItem") {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
}

const marked = () => document.documentElement.dataset.theme;

test("light is the default", () => {
  expect(readTheme()).toBe("light");
});

test.each([
  ["dark", "dark"],
  ["light", "light"],
  ["system", "system"],
  ["blue", "light"],
  ["System", "light"],
  ["", "light"],
])("a stored %j gives %s", (stored, expected) => {
  localStorage.setItem(THEME_KEY, stored);
  expect(readTheme()).toBe(expected);
});

test("a browser that refuses to read gives light", () => {
  refuse("getItem");
  expect(readTheme()).toBe("light");
});

test("a browser that refuses to save doesn't break the page", () => {
  refuse("setItem");
  expect(() => saveTheme("dark")).not.toThrow();
});

test.each(["light", "dark", "system"] as const)("%s is saved under its key and read back", (theme) => {
  saveTheme(theme);
  expect(localStorage.getItem("accountable-theme")).toBe(theme);
  expect(readTheme()).toBe(theme);
});

test("applying a theme marks the page", () => {
  applyTheme("dark");
  expect(marked()).toBe("dark");
  applyTheme("light");
  expect(marked()).toBe("light");
});

test("System takes the device's setting", () => {
  setDeviceDark(true);
  expect(resolveTheme("system")).toBe("dark");
  applyTheme("system");
  expect(marked()).toBe("dark");
  setDeviceDark(false);
  expect(resolveTheme("system")).toBe("light");
});

test("System keeps following the device while it is chosen", () => {
  applyTheme("system");
  expect(marked()).toBe("light");
  setDeviceDark(true);
  expect(marked()).toBe("dark");
  setDeviceDark(false);
  expect(marked()).toBe("light");
});

test.each(["light", "dark"] as const)("choosing %s stops following the device", (choice) => {
  applyTheme("system");
  expect(deviceListeners()).toBe(1);
  applyTheme(choice);
  expect(deviceListeners()).toBe(0);
  setDeviceDark(true);
  setDeviceDark(false);
  expect(marked()).toBe(choice);
});

test("choosing System again doesn't pile up listeners", () => {
  applyTheme("system");
  applyTheme("system");
  expect(deviceListeners()).toBe(1);
});

test("without matchMedia, System is light and nothing crashes", () => {
  const original = window.matchMedia;
  // @ts-expect-error a browser with no matchMedia
  window.matchMedia = undefined;
  try {
    expect(resolveTheme("system")).toBe("light");
    expect(() => applyTheme("system")).not.toThrow();
    expect(marked()).toBe("light");
  } finally {
    window.matchMedia = original;
  }
});
