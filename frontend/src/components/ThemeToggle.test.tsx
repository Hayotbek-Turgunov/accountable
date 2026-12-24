import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { readTheme, saveTheme } from "../lib/theme";
import { ThemeToggle } from "./ThemeToggle";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("in light mode it offers dark mode, and says light mode is on", () => {
  render(<ThemeToggle />);
  const toggle = screen.getByRole("button", { name: "Switch to dark mode, light mode is on" });
  expect(toggle).toHaveTextContent(/^Dark$/);
});

test("it switches the page both ways and saves each choice", () => {
  render(<ThemeToggle />);
  fireEvent.click(screen.getByRole("button"));
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(readTheme()).toBe("dark");
  expect(screen.getByRole("button", { name: "Switch to light mode, dark mode is on" })).toHaveTextContent(/^Light$/);

  fireEvent.click(screen.getByRole("button"));
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  expect(readTheme()).toBe("light");
  expect(screen.getByRole("button")).toHaveTextContent(/^Dark$/);
});

test("with dark mode saved, it starts by offering light", () => {
  saveTheme("dark");
  render(<ThemeToggle />);
  expect(screen.getByRole("button")).toHaveTextContent(/^Light$/);
});

test("it still switches when the browser refuses to save", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  render(<ThemeToggle />);
  fireEvent.click(screen.getByRole("button"));
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(screen.getByRole("button")).toHaveTextContent(/^Light$/);
});
