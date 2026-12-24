import { api, expect, test } from "./helpers";

// The console watcher in helpers fails the test on any console error or failed request.
test("every route, including a record page of each kind, loads with no console errors", async ({ page, request }) => {
  const org = (await api<{ id: number }[]>(request, "/organizations"))[0];
  const contact = (await api<{ id: number }[]>(request, "/contacts"))[0];
  const deal = (await api<{ id: number }[]>(request, "/deals"))[0];
  const routes = [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    `/organizations/${org.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
  ];
  for (const route of routes) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
  }
});

test("an unknown address shows a page of its own", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
});
