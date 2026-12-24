import { readFileSync } from "node:fs";
import path from "node:path";
import { vi } from "vitest";
import { saveTheme, THEME_KEY } from "./theme";

// The script can't import theme.ts, so this runs the real one from index.html to keep the two in step.
const html = readFileSync(path.resolve(import.meta.dirname, "../../index.html"), "utf8");
const page = new DOMParser().parseFromString(html, "text/html");
const script = page.querySelector("head script:not([src])")?.textContent ?? "";
const boot = () => new Function(script)();

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("a saved dark mode is applied before the app loads", () => {
  saveTheme("dark");
  boot();
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
});

test.each([null, "light", "blue"])("with %j stored, the page stays light", (stored) => {
  if (stored !== null) localStorage.setItem(THEME_KEY, stored);
  boot();
  expect(document.documentElement).not.toHaveAttribute("data-theme", "dark");
});

test("a browser that refuses localStorage still loads", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  expect(boot).not.toThrow();
});
