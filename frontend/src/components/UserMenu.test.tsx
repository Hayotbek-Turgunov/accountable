import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { User } from "../auth/types";
import { setDeviceDark } from "../test/device";
import { applyTheme, readTheme, saveTheme } from "../lib/theme";
import { UserMenu } from "./UserMenu";

const signOut = vi.fn(() => Promise.resolve());
let user: User = { id: "u1", name: "Ada Lovelace", email: "ada@example.com", time_zone: "UTC" };

vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ user, signOut }) }));

beforeEach(() => {
  user = { id: "u1", name: "Ada Lovelace", email: "ada@example.com", time_zone: "UTC" };
});

afterEach(() => {
  applyTheme("light");
  vi.restoreAllMocks();
  signOut.mockClear();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

const button = () => screen.getByRole("button", { name: "Ada Lovelace" });
const theme = () => document.documentElement.dataset.theme;

async function open() {
  const person = userEvent.setup();
  render(<UserMenu />);
  await person.click(button());
  return person;
}

test("the button is named for the person and shows their initials", () => {
  render(<UserMenu />);
  expect(button()).toHaveTextContent(/^AL$/);
  expect(button()).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("with no name, the email names the button and gives the initial", () => {
  user = { ...user, name: null };
  render(<UserMenu />);
  const named = screen.getByRole("button", { name: "ada@example.com" });
  expect(named).toHaveTextContent(/^A$/);
});

test("the panel shows name, email, three choices with a check on Light, and Sign out", async () => {
  await open();
  expect(button()).toHaveAttribute("aria-expanded", "true");
  const menu = screen.getByRole("menu");
  expect(menu.parentElement).toHaveTextContent("Ada Lovelace");
  expect(menu.parentElement).toHaveTextContent("ada@example.com");
  expect(screen.getByText("Theme")).toBeInTheDocument();
  const choices = screen.getAllByRole("menuitemradio");
  expect(choices.map((choice) => choice.textContent)).toEqual(["Light", "Dark", "System"]);
  expect(choices.map((choice) => choice.getAttribute("aria-checked"))).toEqual(["true", "false", "false"]);
  expect(choices[0].querySelector("svg.user-menu-check")).toBeInTheDocument();
  expect(choices[1].querySelector("svg.user-menu-check")).not.toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
});

test("without a name, the email is shown once", async () => {
  user = { ...user, name: null };
  const person = userEvent.setup();
  render(<UserMenu />);
  await person.click(screen.getByRole("button", { name: "ada@example.com" }));
  expect(screen.getAllByText("ada@example.com")).toHaveLength(1);
});

test("the check is on the saved choice", async () => {
  saveTheme("system");
  await open();
  expect(screen.getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "true");
  expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveAttribute("aria-checked", "false");
});

test("picking Dark applies it, saves it, closes the menu and gives focus back", async () => {
  const person = await open();
  await person.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  expect(theme()).toBe("dark");
  expect(readTheme()).toBe("dark");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(button()).toHaveFocus();

  await person.click(button());
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
  await person.click(screen.getByRole("menuitemradio", { name: "Light" }));
  expect(theme()).toBe("light");
  expect(readTheme()).toBe("light");
});

test("picking System follows the device, live, until another choice is made", async () => {
  const person = await open();
  setDeviceDark(true);
  await person.click(screen.getByRole("menuitemradio", { name: "System" }));
  expect(readTheme()).toBe("system");
  expect(theme()).toBe("dark");
  setDeviceDark(false);
  expect(theme()).toBe("light");

  await person.click(button());
  await person.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  setDeviceDark(false);
  expect(theme()).toBe("dark");
});

test("a saved System starts following the device when the menu first shows", () => {
  saveTheme("system");
  setDeviceDark(true);
  render(<UserMenu />);
  expect(theme()).toBe("dark");
  setDeviceDark(false);
  expect(theme()).toBe("light");
});

test("Escape closes it and gives focus back to the button", async () => {
  const person = await open();
  await person.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(button()).toHaveFocus();
  expect(theme()).not.toBe("dark");
});

test("a click outside closes it", async () => {
  const person = await open();
  await person.click(document.body);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("a click inside, on the name, keeps it open", async () => {
  const person = await open();
  await person.click(screen.getByText("ada@example.com"));
  expect(screen.getByRole("menu")).toBeInTheDocument();
});

test("the button opens and closes it", async () => {
  const person = await open();
  await person.click(button());
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("the keyboard opens it with the current choice focused, and arrows move through all four items", async () => {
  const person = userEvent.setup();
  render(<UserMenu />);
  button().focus();
  await person.keyboard("{Enter}");
  const [light, dark, system] = screen.getAllByRole("menuitemradio");
  const signOutItem = screen.getByRole("menuitem", { name: "Sign out" });
  expect(light).toHaveFocus();
  await person.keyboard("{ArrowDown}");
  expect(dark).toHaveFocus();
  await person.keyboard("{ArrowDown}");
  expect(system).toHaveFocus();
  await person.keyboard("{ArrowDown}");
  expect(signOutItem).toHaveFocus();
  await person.keyboard("{ArrowDown}");
  expect(light).toHaveFocus();
  await person.keyboard("{ArrowUp}");
  expect(signOutItem).toHaveFocus();
  await person.keyboard("{Home}");
  expect(light).toHaveFocus();
  await person.keyboard("{End}");
  expect(signOutItem).toHaveFocus();
  await person.keyboard("{ArrowUp}{ArrowUp}{Enter}");
  expect(readTheme()).toBe("dark");
});

test("Tab leaves and closes it", async () => {
  const person = await open();
  await person.tab();
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("Sign out calls signOut", async () => {
  const person = await open();
  await person.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(signOut).toHaveBeenCalledTimes(1);
});
