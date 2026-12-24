import { api, apiPost, expect, test, unique } from "./helpers";

test("add, search, sort, edit, and changes survive a refresh", async ({ page }) => {
  const name = unique("Quayside Imports");
  await page.goto("/organizations");
  const table = page.getByRole("table", { name: "Organizations" });
  await expect(table).toBeVisible();

  // Add
  await page.getByRole("button", { name: "New organization" }).click();
  const dialog = page.getByRole("dialog", { name: "New organization" });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Enter a name")).toBeVisible();
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Website").fill("quayside.example");
  await dialog.getByLabel("Industry").fill("Wholesale");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Organization saved")).toBeVisible();

  // Search
  await page.getByPlaceholder(/Search by name/).fill(name.toLowerCase());
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByRole("row").nth(1)).toContainText(name);
  await page.getByPlaceholder(/Search by name/).fill("wholesale");
  await expect(table.getByRole("row", { name: new RegExp(name) })).toBeVisible();

  // Edit
  await page.getByRole("button", { name: `Edit ${name}` }).click();
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await expect(edit.getByLabel("Name")).toHaveValue(name);
  await edit.getByLabel("Industry").fill("Import and export");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.getByPlaceholder(/Search by name/).fill(name);
  await expect(table.getByRole("row", { name: new RegExp(name) })).toContainText("Import and export");

  // Survives a refresh
  await page.reload();
  await page.getByPlaceholder(/Search by name/).fill(name);
  await expect(table.getByRole("row", { name: new RegExp(name) })).toContainText("Import and export");
});

test("sorting by a heading, and reversing it", async ({ page }) => {
  await page.goto("/organizations");
  const table = page.getByRole("table", { name: "Organizations" });
  const firstColumn = async () =>
    (await table.locator("tbody tr td:first-child").allTextContents()).map((t) => t.trim());
  const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base", numeric: true });

  await expect(table.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
  const ascending = await firstColumn();
  expect(ascending).toEqual([...ascending].sort(byName));

  await table.getByRole("button", { name: "Name" }).click();
  await expect(table.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");
  expect(await firstColumn()).toEqual([...ascending].reverse());

  await table.getByRole("button", { name: "Open pipeline" }).click();
  await expect(table.getByRole("columnheader", { name: "Open pipeline" })).toHaveAttribute("aria-sort", "ascending");
  const values = (await table.locator("tbody tr td:nth-child(6)").allTextContents()).map((t) =>
    Number(t.replace(/[$,]/g, "")),
  );
  expect(values).toEqual([...values].sort((a, b) => a - b));
});

test("delete asks first, keeps the contacts and deals, and they show No organization", async ({ page, request }) => {
  const name = unique("Short Lived Ltd");
  const org = await apiPost(request, "/organizations", { name });
  const contact = await apiPost(request, "/contacts", { first_name: unique("Orphan"), organization_id: org.id });
  const deal = await apiPost(request, "/deals", {
    name: unique("Orphan deal"),
    organization_id: org.id,
    contact_id: contact.id,
    value: 1000,
  });

  await page.goto("/organizations");
  await page.getByPlaceholder(/Search by name/).fill(name);
  await page.getByRole("button", { name: `Delete ${name}` }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this organization?" });
  await expect(dialog).toContainText("Its 1 contact and 1 deal will be kept, no longer linked to an organization.");

  // Cancel keeps it
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("row", { name: new RegExp(name) })).toBeVisible();

  await page.getByRole("button", { name: `Delete ${name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0);

  await page.goto("/contacts");
  await page.getByPlaceholder(/Search by name/).fill(contact.first_name);
  await expect(page.getByRole("row", { name: new RegExp(contact.first_name) })).toContainText("No organization");

  await page.goto("/deals");
  await page.getByPlaceholder(/Search deals/).fill(deal.name);
  await expect(page.getByRole("row", { name: new RegExp(deal.name) })).toContainText("No organization");

  // The deal can still be edited, and keeps its main contact (C6).
  await page.getByRole("button", { name: `Edit ${deal.name}` }).click();
  const form = page.getByRole("dialog", { name: "Edit deal" });
  await expect(form.getByLabel("Main contact")).toHaveValue(String(contact.id));
  await form.getByLabel("Value").fill("2500");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(deal.name) })).toContainText("$2,500");
  expect((await api(request, `/deals/${deal.id}`)).contact_id).toBe(contact.id);

  expect((await api(request, `/contacts/${contact.id}`)).organization_id).toBeNull();
});
