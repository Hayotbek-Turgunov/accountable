import type { Locator, Page } from "@playwright/test";
import { api, expect, test, unique } from "./helpers";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const MIDNIGHT = "rgb(7, 59, 76)";
const SEA_GREEN = "rgb(6, 214, 160)";
const SEA_MIST = "rgb(205, 216, 219)";

// The local account's name, as the user menu's button is named for the person.
const menuButton = (page: Page) => page.getByRole("button", { name: "Local User", exact: true });

const background = (locator: Locator, color: string) => expect(locator).toHaveCSS("background-color", color);

/** Opens the user menu and picks a theme. The menu closes after the pick. */
async function choose(page: Page, label: "Light" | "Dark" | "System") {
  await menuButton(page).click();
  await page.getByRole("menuitemradio", { name: label }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

async function expectDark(page: Page) {
  await background(page.locator("body"), DARK_PAGE);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
}

async function expectLight(page: Page) {
  await background(page.locator("body"), LIGHT_PAGE);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
}

async function openInDark(page: Page, url: string) {
  await page.goto(url);
  await choose(page, "Dark");
  await expectDark(page);
}

/** Holds the app back, so what's on screen is only what the page paints first. */
async function holdAppBack(page: Page) {
  await page.route("**/src/main.tsx*", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.reload();
  await expect(page.locator("#root")).toBeEmpty();
}

test("the app starts light, and picking Dark makes the page, a panel and the main button dark", async ({ page }) => {
  await page.goto("/deals");
  await expectLight(page);
  await background(page.locator(".panel").first(), "rgb(255, 255, 255)");
  const newDeal = page.getByRole("button", { name: "New deal" });
  await background(newDeal, MIDNIGHT);

  await choose(page, "Dark");
  await expectDark(page);
  await background(page.locator(".panel").first(), BLACK);
  await background(newDeal, SEA_GREEN);
  await expect(newDeal).toHaveCSS("color", MIDNIGHT);

  await choose(page, "Light");
  await expectLight(page);
  await background(page.locator(".panel").first(), "rgb(255, 255, 255)");
  await background(newDeal, MIDNIGHT);
});

test("the choice is remembered after a reload, both ways", async ({ page }) => {
  await openInDark(page, "/");
  await page.reload();
  await expectDark(page);

  await choose(page, "Light");
  await expectLight(page);
  await page.reload();
  await expectLight(page);
});

test("a reload in dark mode is dark before the app has loaded", async ({ page }) => {
  await openInDark(page, "/");
  await holdAppBack(page);
  await background(page.locator("body"), DARK_PAGE);
});

test("System follows the browser's setting, and switches with no reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expectLight(page);

  await choose(page, "System");
  await expectDark(page);
  await menuButton(page).click();
  await expect(page.getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");

  // A marker on the window shows the page isn't reloaded by the switch.
  await page.evaluate(() => Object.assign(window, { stillHere: true }));
  await page.emulateMedia({ colorScheme: "light" });
  await expectLight(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectDark(page);
  expect(await page.evaluate(() => "stillHere" in window)).toBe(true);
});

test("System is remembered, and a reload with it is dark before the app has loaded", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await choose(page, "System");
  await page.reload();
  await expectDark(page);
  await page.emulateMedia({ colorScheme: "light" });
  await expectLight(page);

  await page.emulateMedia({ colorScheme: "dark" });
  await holdAppBack(page);
  await background(page.locator("body"), DARK_PAGE);
});

test("another choice stops System following the browser", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await choose(page, "System");
  await expectDark(page);

  await choose(page, "Light");
  await expectLight(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expectLight(page);

  await choose(page, "Dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expectDark(page);
});

test("dark mode stays on while moving around", async ({ page }) => {
  await openInDark(page, "/");
  const rail = page.getByRole("navigation", { name: "Main" });
  await rail.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pipeline");
  await expectDark(page);
  await rail.getByRole("link", { name: "Deals" }).click();
  await page.locator("tbody tr").first().click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expectDark(page);
});

test("dark mode reaches buttons, dialogs, messages, the chart and the board", async ({ page }) => {
  await page.goto("/");
  const axis = page.getByTestId("revenue-chart").locator(".recharts-cartesian-axis-tick-value").first();
  await expect(axis).toHaveCSS("fill", "rgba(7, 59, 76, 0.6)");
  await choose(page, "Dark");
  await expect(axis).toHaveCSS("fill", "rgba(205, 216, 219, 0.65)");

  await page.goto("/deals");
  const newDeal = page.getByRole("button", { name: "New deal" });
  await background(newDeal, SEA_GREEN);
  await expect(newDeal).toHaveCSS("color", MIDNIGHT);

  await newDeal.click();
  const dialog = page.getByRole("dialog");
  await background(dialog, BLACK);
  await expect(dialog).toHaveCSS("color", SEA_MIST);
  const name = unique("Dark deal");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Organization").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Save" }).click();
  await background(page.locator(".toast", { hasText: "Deal saved" }), MIDNIGHT);

  await page.goto("/pipeline");
  await background(page.locator(".deal-card", { hasText: name }), BLACK);
});

test("the Won chip is Sea Green in dark mode and Midnight in light mode", async ({ page, request }) => {
  const [won] = await api<{ id: number }[]>(request, "/deals?stage=won");
  await page.goto(`/deals/${won.id}`);
  const chip = page.locator(".chip", { hasText: /^Won$/ }).first();
  await background(chip, MIDNIGHT);
  await expect(chip).toHaveCSS("color", SEA_MIST);

  await choose(page, "Dark");
  await background(chip, SEA_GREEN);
  await expect(chip).toHaveCSS("color", MIDNIGHT);
});
