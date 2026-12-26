import type { Page } from "@playwright/test";
import { EMPTY_BASE_URL } from "../playwright.config";
import { api, expect, test } from "./helpers";

// The local account, as in backend/app/local_auth.py. Its initials are LU.
const NAME = "Local User";
const EMAIL = "local@accountable.test";
const TOKEN_KEY = "accountable-local-token";
const DARK_PAGE = "rgb(4, 35, 46)";

const menuButton = (page: Page) => page.getByRole("button", { name: NAME, exact: true });
const rail = (page: Page) => page.getByRole("navigation", { name: "Main" });
const choice = (page: Page, label: string) => page.getByRole("menuitemradio", { name: label });
const signInHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "Sign in" });

/** The open menu has its name, email, the three choices with a check on one, and "Sign out". */
async function expectContents(page: Page, checked: string) {
  const panel = page.locator(".user-menu-panel");
  await expect(panel).toContainText(NAME);
  await expect(panel).toContainText(EMAIL);
  await expect(panel.getByText("Theme", { exact: true })).toBeVisible();
  await expect(page.getByRole("menuitemradio")).toHaveText(["Light", "Dark", "System"]);
  for (const label of ["Light", "Dark", "System"]) {
    await expect(choice(page, label)).toHaveAttribute("aria-checked", String(label === checked));
  }
  await expect(page.getByRole("menuitemradio", { checked: true })).toHaveCount(1);
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
}

test("the menu button is on every page, with the person's initials and name", async ({ page, request }) => {
  const [organization] = await api<{ id: number }[]>(request, "/organizations");
  const [contact] = await api<{ id: number }[]>(request, "/contacts");
  const [deal] = await api<{ id: number }[]>(request, "/deals");
  const routes = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];
  const records = [`/organizations/${organization.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`];
  for (const route of [...routes, ...records, "/nowhere"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(menuButton(page), route).toBeInViewport({ ratio: 1 });
    await expect(menuButton(page), route).toHaveText("LU");
  }
});

test("opening it shows the name, email, three theme choices and Sign out, below the button and right aligned", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await menuButton(page).click();
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
  await expectContents(page, "Light");

  const button = await menuButton(page).boundingBox();
  const panel = await page.locator(".user-menu-panel").boundingBox();
  if (!button || !panel) throw new Error("the button or the panel isn't visible");
  expect(panel.y).toBeGreaterThanOrEqual(button.y + button.height);
  expect(Math.abs(panel.x + panel.width - (button.x + button.width))).toBeLessThanOrEqual(1);
  expect(panel.x).toBeGreaterThanOrEqual(0);
  await expect(page.locator(".user-menu-panel")).toBeInViewport({ ratio: 1 });
});

test("the check follows the choice", async ({ page }) => {
  await page.goto("/");
  await menuButton(page).click();
  await choice(page, "Dark").click();
  await menuButton(page).click();
  await expectContents(page, "Dark");
  await choice(page, "System").click();
  await menuButton(page).click();
  await expectContents(page, "System");
});

test("a click outside closes it", async ({ page }) => {
  await page.goto("/");
  await menuButton(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
});

test("it works from the keyboard, and Escape closes it", async ({ page }) => {
  await page.goto("/");
  await menuButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(choice(page, "Light")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, "Dark")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, "System")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(choice(page, "System")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(menuButton(page)).toBeFocused();

  await page.keyboard.press("Space");
  await expect(choice(page, "Light")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(menuButton(page)).toBeFocused();
});

test.describe("Sign out", () => {
  // The page's own request after signing out has no login, so the API refuses it.
  test.use({ expectedFailures: [{ status: 401, path: "/api/deals" }] });

  test("shows the sign-in screen, the back button shows no data, and the API gives 401", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("revenue-12m")).toBeVisible();
    await rail(page).getByRole("link", { name: "Deals" }).click();
    await expect(page.locator("tbody tr").first()).toBeVisible();

    await menuButton(page).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(signInHeading(page)).toBeVisible();
    await expect(rail(page)).toHaveCount(0);
    await expect(menuButton(page)).toHaveCount(0);
    await expect(page.locator("tbody tr")).toHaveCount(0);
    expect(await page.evaluate((key) => localStorage.getItem(key), TOKEN_KEY)).toBeNull();

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(signInHeading(page)).toBeVisible();
    await expect(rail(page)).toHaveCount(0);
    await expect(page.getByTestId("revenue-12m")).toHaveCount(0);
    await expect(page.locator("tbody tr")).toHaveCount(0);

    const status = await page.evaluate(async () => (await fetch("/api/deals")).status);
    expect(status).toBe(401);

    // It stays signed out after a reload. This test's login is its own, so other tests are unaffected.
    await page.reload();
    await expect(signInHeading(page)).toBeVisible();
  });
});

test.describe("on the empty CRM", () => {
  test.use({ baseURL: EMPTY_BASE_URL });

  test("the top bar and the menu work", async ({ page }) => {
    await page.goto("/");
    // Other specs on this site add records, so what the page holds isn't checked here.
    await expect(page.getByRole("combobox")).toBeVisible();
    await expect(menuButton(page)).toHaveText("LU");

    await menuButton(page).click();
    await expectContents(page, "Light");
    await choice(page, "Dark").click();
    await expect(page.locator("body")).toHaveCSS("background-color", DARK_PAGE);
    await menuButton(page).click();
    await expectContents(page, "Dark");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
  });
});
