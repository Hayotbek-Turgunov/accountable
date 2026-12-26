import { EMPTY_BASE_URL } from "../playwright.config";
import { expect, test, unique } from "./helpers";

// Runs against its own backend, whose database global-setup emptied.
test.use({ baseURL: EMPTY_BASE_URL });

test("every page shows its empty state and a way to add the first record", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Accountable is empty")).toBeVisible();
  await expect(page.getByTestId("revenue-12m")).toHaveText("$0");
  await expect(page.getByTestId("win-rate")).toHaveText("No data");
  const revenue = page.getByRole("region", { name: "Revenue" });
  await expect(revenue.getByText("No deals yet")).toBeVisible();
  await expect(revenue.getByRole("button", { name: "New deal" })).toBeVisible();
  await expect(page.getByText("No open deals yet")).toBeVisible();
  await expect(page.getByText("Nothing to follow up")).toBeVisible();
  await expect(page.getByText("No activity yet")).toBeVisible();

  for (const [path, title, button] of [
    ["/organizations", "No organizations yet", "Add your first organization"],
    ["/contacts", "No contacts yet", "Add your first contact"],
    ["/deals", "No deals yet", "Add your first deal"],
    ["/pipeline", "No deals yet", "Add your first deal"],
  ]) {
    await page.goto(path);
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByRole("button", { name: button })).toBeVisible();
  }
});

test("an empty CRM starts light, and the user menu makes it dark", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Accountable is empty")).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(240, 244, 245)");
  await page.getByRole("button", { name: "Local User", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(4, 35, 46)");
  await expect(page.locator(".panel").first()).toHaveCSS("background-color", "rgb(0, 0, 0)");
});

test("adding the first organization, contact and deal", async ({ page }) => {
  const org = unique("First Org");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add your first organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill(org);
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: new RegExp(org) })).toBeVisible();

  await page.goto("/contacts");
  await page
    .getByRole("button", { name: /first contact|New contact/ })
    .first()
    .click();
  await page.getByRole("dialog").getByLabel("First name").fill("Pat");
  await page.getByRole("dialog").getByLabel("Organization").selectOption({ label: org });
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Pat/ })).toBeVisible();

  await page.goto("/pipeline");
  await page
    .getByRole("button", { name: /first deal|New deal/ })
    .first()
    .click();
  await page.getByRole("dialog").getByLabel("Name").fill("First deal");
  await page.getByRole("dialog").getByLabel("Organization").selectOption({ label: org });
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "New column" }).getByText("First deal")).toBeVisible();
});
