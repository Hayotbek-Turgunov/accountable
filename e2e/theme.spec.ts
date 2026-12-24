import type { Locator, Page } from "@playwright/test";
import { api, expect, test, unique } from "./helpers";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const MIDNIGHT = "rgb(7, 59, 76)";
const SEA_GREEN = "rgb(6, 214, 160)";
const SEA_MIST = "rgb(205, 216, 219)";

const toggle = (page: Page) =>
  page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: /^Switch to (dark|light) mode/ });

const background = (locator: Locator, color: string) => expect(locator).toHaveCSS("background-color", color);

async function expectDark(page: Page) {
  await background(page.locator("body"), DARK_PAGE);
  await expect(toggle(page)).toHaveText("Light");
}

async function expectLight(page: Page) {
  await background(page.locator("body"), LIGHT_PAGE);
  await expect(toggle(page)).toHaveText("Dark");
}

async function openInDark(page: Page, url: string) {
  await page.goto(url);
  await toggle(page).click();
  await expectDark(page);
}

test("the toggle is on every page", async ({ page, request }) => {
  const [organization] = await api<{ id: number }[]>(request, "/organizations");
  const [contact] = await api<{ id: number }[]>(request, "/contacts");
  const [deal] = await api<{ id: number }[]>(request, "/deals");
  const routes = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];
  const records = [`/organizations/${organization.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`];
  for (const route of [...routes, ...records, "/nowhere"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(toggle(page)).toBeInViewport({ ratio: 1 });
  }
});

test("the app starts light, and one click makes it dark", async ({ page }) => {
  await page.goto("/");
  await expectLight(page);
  await background(page.locator(".panel").first(), "rgb(255, 255, 255)");

  await toggle(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expectDark(page);
  await background(page.locator(".panel").first(), BLACK);
});

test("the choice is remembered after a reload, both ways", async ({ page }) => {
  await openInDark(page, "/");
  await page.reload();
  await expectDark(page);

  await toggle(page).click();
  await expectLight(page);
  await page.reload();
  await expectLight(page);
});

test("a reload in dark mode is dark before the app has loaded", async ({ page }) => {
  await openInDark(page, "/");
  // Hold the app back, so what's on screen is only what the page paints first.
  await page.route("**/src/main.tsx*", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.reload();
  await expect(page.locator("#root")).toBeEmpty();
  await background(page.locator("body"), DARK_PAGE);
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

test("the toggle works from the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pipeline" }).focus();
  await page.keyboard.press("Tab");
  await expect(toggle(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectDark(page);
  await page.keyboard.press("Space");
  await expectLight(page);
});

test("dark mode reaches buttons, dialogs, messages, the chart and the board", async ({ page }) => {
  await page.goto("/");
  const axis = page.getByTestId("revenue-chart").locator(".recharts-cartesian-axis-tick-value").first();
  await expect(axis).toHaveCSS("fill", "rgba(7, 59, 76, 0.6)");
  await toggle(page).click();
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

  await toggle(page).click();
  await background(chip, SEA_GREEN);
  await expect(chip).toHaveCSS("color", MIDNIGHT);
});
