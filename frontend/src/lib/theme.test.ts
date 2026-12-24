import { vi } from "vitest";
import { applyTheme, readTheme, saveTheme, THEME_KEY } from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

function refuse(method: "getItem" | "setItem") {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
}

test("light is the default", () => {
  expect(readTheme()).toBe("light");
});

test.each([
  ["dark", "dark"],
  ["light", "light"],
  ["blue", "light"],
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

test("the choice is saved under its key and read back", () => {
  saveTheme("dark");
  expect(localStorage.getItem("accountable-theme")).toBe("dark");
  expect(readTheme()).toBe("dark");
});

test("applying a theme marks the page", () => {
  applyTheme("dark");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  applyTheme("light");
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
});
