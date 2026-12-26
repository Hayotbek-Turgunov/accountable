import { expect, test } from "./helpers";

// These specs start signed out, unlike the rest, which start with the local account's saved login.
test.use({ storageState: { cookies: [], origins: [] } });

const LOCAL_EMAIL = "local@accountable.test";
const LOCAL_PASSWORD = "local-password";
const TOKEN_KEY = "accountable-local-token";
const PAGE_COLOR = "rgb(240, 244, 245)";

const rail = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Main" });

async function signInWith(page: import("@playwright/test").Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("every address shows the sign-in screen and no navigation", async ({ page }) => {
  for (const path of ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/organizations/1", "/no-such-page"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" }), path).toBeVisible();
    await expect(page.getByLabel("Email"), path).toBeVisible();
    await expect(rail(page), path).toHaveCount(0);
    await expect(page.getByText("Page not found"), path).toHaveCount(0);
  }
});

test("the API refuses a request with no token, and the health check answers", async ({ request }) => {
  expect((await request.get("/api/organizations")).status()).toBe(401);
  expect((await request.get("/api/health")).status()).toBe(200);
});

test.describe("a wrong password", () => {
  test.use({ expectedFailures: [{ status: 401, path: "/api/local/sign-in" }] });

  test("shows the message and stays on the screen", async ({ page }) => {
    await page.goto("/deals");
    await signInWith(page, LOCAL_EMAIL, "not-the-password");
    await expect(page.getByRole("alert")).toHaveText("Wrong email or password");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(rail(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/deals$/);
  });
});

test("the local account gets in, lands on the address asked for, and stays signed in after a reload", async ({
  page,
}) => {
  await page.goto("/deals");
  await signInWith(page, LOCAL_EMAIL, LOCAL_PASSWORD);
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(rail(page).getByRole("link", { name: "Deals" })).toHaveClass(/active/);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveCount(0);
});

test.describe("a junk token", () => {
  test.use({ expectedFailures: [{ status: 401, path: "/api/" }] });

  test("shows the sign-in screen and not an error page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await page.evaluate((key) => localStorage.setItem(key, "this-is-not-a-token"), TOKEN_KEY);
    await page.goto("/contacts");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(rail(page)).toHaveCount(0);
    await expect(page.getByText(/error|went wrong/i)).toHaveCount(0);
    // The screen is usable: the real account still gets in.
    await signInWith(page, LOCAL_EMAIL, LOCAL_PASSWORD);
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  });
});

test("while /api/me is held back, a signed-in browser shows only the page color", async ({ page, request }) => {
  const token = (
    await (await request.post("/api/local/sign-in", { data: { email: LOCAL_EMAIL, password: LOCAL_PASSWORD } })).json()
  ).access_token as string;
  await page.goto("/");
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [TOKEN_KEY, token]);

  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/me", async (route) => {
    await held;
    await route.continue();
  });

  await page.reload();
  await expect(page.locator(".auth-pending")).toBeAttached();
  await expect(page.locator("body")).toHaveCSS("background-color", PAGE_COLOR);
  await page.waitForTimeout(500);
  await expect(page.getByLabel("Email")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sign in" })).toHaveCount(0);
  await expect(rail(page)).toHaveCount(0);

  release();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sales at a");
  await expect(page.locator(".auth-pending")).toHaveCount(0);
});
