import { api, apiPost, expect, test, unique } from "./helpers";

test("add needs an organization, then search, edit, and survive a refresh", async ({ page }) => {
  const first = unique("Wren");
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  const dialog = page.getByRole("dialog", { name: "New contact" });
  await dialog.getByLabel("First name").fill(first);
  await dialog.getByLabel("Last name").fill("Ashby");
  await dialog.getByLabel("Email").fill("not an email");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Choose an organization")).toHaveCount(2); // the empty option and the error
  await expect(dialog.locator(".field-error")).toContainText(["Choose an organization", "Enter a valid email address"]);

  await dialog.getByLabel("Organization").selectOption({ label: "Harbor Logistics" });
  await dialog.getByLabel("Email").fill("wren@harbor.example");
  await dialog.getByLabel("Job title").fill("Night Shift Lead");
  await dialog.getByRole("button", { name: "Qualified" }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Contact saved")).toBeVisible();

  const search = page.getByPlaceholder(/Search by name/);
  await search.fill(`${first} ashby`);
  const row = page.getByRole("row", { name: new RegExp(first) });
  await expect(row).toContainText("Harbor Logistics");
  await expect(row).toContainText("Qualified");
  await search.fill("night shift");
  await expect(row).toBeVisible();

  await page.getByRole("button", { name: `Edit ${first} Ashby` }).click();
  const edit = page.getByRole("dialog", { name: "Edit contact" });
  await edit.getByLabel("Phone").fill("+1 555 222 3333");
  await edit.getByRole("button", { name: "Customer" }).click();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  await page.getByPlaceholder(/Search by name/).fill(first);
  await expect(page.getByRole("row", { name: new RegExp(first) })).toContainText("+1 555 222 3333");
  await expect(page.getByRole("row", { name: new RegExp(first) })).toContainText("Customer");
});

test("filter by each status, with counts", async ({ page, request }) => {
  const contacts = await api<{ status: string }[]>(request, "/contacts");
  const expected = {
    All: contacts.length,
    Leads: contacts.filter((c) => c.status === "lead").length,
    Qualified: contacts.filter((c) => c.status === "qualified").length,
    Customers: contacts.filter((c) => c.status === "customer").length,
  };
  await page.goto("/contacts");
  const filter = page.getByRole("group", { name: "Filter by status" });
  const rows = page.getByRole("table", { name: "Contacts" }).locator("tbody tr");
  for (const [label, count] of Object.entries(expected)) {
    const button = filter.getByRole("button", { name: new RegExp(`^${label}`) });
    await expect(button).toContainText(String(count));
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(rows).toHaveCount(count);
    if (label !== "All") {
      const chip = { Leads: "Lead", Qualified: "Qualified", Customers: "Customer" }[label]!;
      const statuses = await rows.locator("td:nth-child(6)").allTextContents();
      expect(new Set(statuses)).toEqual(new Set([chip]));
    }
  }
});

test("sort by a heading", async ({ page }) => {
  await page.goto("/contacts");
  const table = page.getByRole("table", { name: "Contacts" });
  await table.getByRole("button", { name: "Job title" }).click();
  await expect(table.getByRole("columnheader", { name: "Job title" })).toHaveAttribute("aria-sort", "ascending");
  const titles = (await table.locator("tbody tr td:nth-child(3)").allTextContents()).filter(Boolean);
  expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })));
});

test("a delete made while a search is still loading doesn't leave the row behind", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Race Org") });
  const contact = await apiPost(request, "/contacts", { first_name: unique("Racer"), organization_id: org.id });
  // Hold the search response so the delete lands while that first fetch is still in flight.
  await page.route(/\/api\/contacts\?q=/, async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fulfill({ response });
  });

  await page.goto("/contacts");
  const searched = page.waitForRequest(/\/api\/contacts\?q=/);
  await page.getByPlaceholder(/Search by name/).fill(contact.first_name);
  await searched;
  await page.getByRole("button", { name: `Delete ${contact.first_name}` }).click();
  await page.getByRole("dialog", { name: "Delete this contact?" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Contact deleted")).toBeVisible();
  await expect(page.getByText(/No contacts match/)).toBeVisible();
});

test("delete says what happens to activities and deals", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Delete Test Org") });
  const contact = await apiPost(request, "/contacts", { first_name: unique("Gone"), organization_id: org.id });
  await apiPost(request, "/activities", { type: "call", description: "First call", contact_id: contact.id });
  await apiPost(request, "/activities", { type: "note", description: "A note", contact_id: contact.id });
  const deal = await apiPost(request, "/deals", {
    name: unique("Kept deal"),
    organization_id: org.id,
    contact_id: contact.id,
  });

  await page.goto("/contacts");
  await page.getByPlaceholder(/Search by name/).fill(contact.first_name);
  await page.getByRole("button", { name: `Delete ${contact.first_name}` }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this contact?" });
  await expect(dialog).toContainText(
    "Their 2 activities will be deleted. 1 deal will keep going without a main contact.",
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Contact deleted")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(contact.first_name) })).toHaveCount(0);

  await page.reload();
  await page.getByPlaceholder(/Search by name/).fill(contact.first_name);
  await expect(page.getByText(/No contacts match/)).toBeVisible();
  expect((await api(request, `/deals/${deal.id}`)).contact_id).toBeNull();
});
