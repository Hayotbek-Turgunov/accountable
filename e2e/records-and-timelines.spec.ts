import { api, apiPost, expect, test, unique } from "./helpers";

type Activity = { description: string; record: { kind: string; name: string } };

test("an organization page shows its contacts, deals, and a combined timeline newest first", async ({
  page,
  request,
}) => {
  const org = (await api<{ id: number; name: string }[]>(request, "/organizations")).find(
    (o) => o.name === "Cobalt Finance",
  )!;
  const detail = await api<{ contacts: { name: string }[]; deals: { name: string }[]; timeline: Activity[] }>(
    request,
    `/organizations/${org.id}`,
  );
  expect(detail.timeline.some((t) => t.record.kind === "contact")).toBe(true);
  expect(detail.timeline.some((t) => t.record.kind === "deal")).toBe(true);

  await page.goto("/organizations");
  await page
    .getByRole("row", { name: /Cobalt Finance/ })
    .getByRole("cell")
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cobalt Finance");

  const contacts = page.getByRole("region", { name: "Contacts" });
  for (const c of detail.contacts) await expect(contacts.getByRole("link", { name: new RegExp(c.name) })).toBeVisible();
  const deals = page.getByRole("region", { name: "Deals" });
  for (const d of detail.deals) await expect(deals.getByRole("link", { name: new RegExp(d.name) })).toBeVisible();

  const timeline = page.getByRole("region", { name: "Activity" }).locator(".timeline-item");
  await expect(timeline).toHaveCount(detail.timeline.length);
  const shown = await timeline.locator(".desc").allTextContents();
  expect(shown).toEqual(detail.timeline.map((t) => t.description));
  // Each entry says which contact or deal it belongs to.
  await expect(timeline.first()).toContainText(detail.timeline[0].record.name);

  await contacts.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
});

test("a contact's timeline includes their deals' activities, and links go both ways", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Timeline Co") });
  const contact = await apiPost(request, "/contacts", {
    first_name: "Rhea",
    last_name: unique("Stone"),
    organization_id: org.id,
  });
  const deal = await apiPost(request, "/deals", {
    name: unique("Timeline deal"),
    organization_id: org.id,
    contact_id: contact.id,
    value: 5000,
  });
  await apiPost(request, "/activities", {
    type: "call",
    description: "Own call",
    contact_id: contact.id,
    occurred_at: "2026-01-05T10:00:00",
  });
  await apiPost(request, "/activities", {
    type: "email",
    description: "Deal email",
    deal_id: deal.id,
    occurred_at: "2026-01-06T10:00:00",
  });

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(contact.name);
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name: org.name })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Deals" }).getByRole("link", { name: new RegExp(deal.name) }),
  ).toBeVisible();
  const items = page.getByRole("region", { name: "Activity" }).locator(".timeline-item");
  await expect(items.locator(".desc")).toHaveText(["Deal email", "Own call"]);
  await expect(items.first()).toContainText(`Deal: ${deal.name}`);

  await items.first().getByRole("link", { name: deal.name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(deal.name);
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByRole("link", { name: org.name })).toBeVisible();
  await expect(details.getByRole("link", { name: contact.name })).toBeVisible();
  await expect(details).toContainText("Expected close");

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole("region", { name: "Activity" }).locator(".timeline-item .desc")).toHaveText([
    "Deal email",
    "Own call",
  ]);
});

test("Add contact and Add deal on an organization page fill in the organization", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Prefill Co") });
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "New contact" });
  await expect(dialog.getByLabel("Organization")).toHaveValue(String(org.id));
  await dialog.getByLabel("First name").fill("Iris");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link", { name: /Iris/ })).toBeVisible();

  await page.getByRole("button", { name: "Add deal" }).click();
  const dealDialog = page.getByRole("dialog", { name: "New deal" });
  await expect(dealDialog.getByLabel("Organization")).toHaveValue(String(org.id));
  await dealDialog.getByLabel("Name").fill("Prefilled deal");
  await dealDialog.getByLabel(/Main contact/).selectOption({ label: "Iris" });
  await dealDialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: /Prefilled deal/ })).toBeVisible();
});

test("deleting from a record page goes back to the table", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Delete From Page") });
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog")).toContainText("It has no contacts or deals.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByText("Organization deleted")).toBeVisible();
});
