import type { Page } from "@playwright/test";
import { TEAM_TIME_ZONE } from "../playwright.config";
import { api, apiPost, drag, expect, test, unique } from "./helpers";

// The local account's name, as in backend/app/local_auth.py.
const PERSON = "Local User";

/** Today as the record pages show it ("23 Dec 2026"). The server stamps records in the team time zone, and the page shows that day. */
function today(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TEAM_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part("day")} ${part("month")} ${part("year")}`;
}

/** Where a record was saved, found by its name. */
async function idOf(request: Parameters<typeof api>[0], path: "organizations" | "contacts" | "deals", name: string) {
  const rows = await api<{ id: number }[]>(request, `/${path}?q=${encodeURIComponent(name)}`);
  expect(rows, `${path} matching ${name}`).toHaveLength(1);
  return rows[0].id;
}

async function save(page: Page, dialogName: string) {
  const dialog = page.getByRole("dialog", { name: dialogName });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}

test("records added through the forms show who added them, and the activity shows its author in the timeline", async ({
  page,
  request,
}) => {
  const orgName = unique("Authored Org");
  const first = unique("Authored");
  const dealName = unique("Authored deal");
  const note = unique("Authored note");
  const added = `Added by ${PERSON}, ${today()}`;

  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByRole("dialog", { name: "New organization" }).getByLabel("Name").fill(orgName);
  await save(page, "New organization");

  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  const contactDialog = page.getByRole("dialog", { name: "New contact" });
  await contactDialog.getByLabel("First name").fill(first);
  await contactDialog.getByLabel("Last name").fill("Person");
  await contactDialog.getByLabel("Organization").selectOption({ label: orgName });
  await save(page, "New contact");

  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  const dealDialog = page.getByRole("dialog", { name: "New deal" });
  await dealDialog.getByLabel("Name").fill(dealName);
  await dealDialog.getByLabel("Organization").selectOption({ label: orgName });
  await save(page, "New deal");

  for (const [path, name, region] of [
    ["organizations", orgName, "Details"],
    ["contacts", first, "Details"],
    ["deals", dealName, "Details"],
  ] as const) {
    await page.goto(`/${path}/${await idOf(request, path, name)}`);
    await expect(page.getByRole("region", { name: region })).toContainText(added);
    await expect(page.getByText("Author not recorded")).toHaveCount(0);
    await expect(page.getByText(/^Last changed by/)).toHaveCount(0);
  }

  // An activity, logged on the contact's page, shows its author in the timeline.
  const contactId = await idOf(request, "contacts", first);
  await page.goto(`/contacts/${contactId}`);
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByLabel("Description").fill(note);
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog).toBeHidden();
  const entry = page.locator(".timeline-item", { hasText: note });
  await expect(entry.locator(".meta")).toContainText(PERSON);

  // The author is stored, so it's still there after a reload.
  await page.reload();
  await expect(page.locator(".timeline-item", { hasText: note }).locator(".meta")).toContainText(PERSON);
});

test("editing a record adds who last changed it", async ({ page, request }) => {
  const orgName = unique("Changed Org");
  const org = await apiPost(request, "/organizations", { name: orgName });
  const first = unique("Changed");
  const contact = await apiPost(request, "/contacts", {
    first_name: first,
    last_name: "Person",
    organization_id: org.id,
  });
  const dealName = unique("Changed deal");
  const deal = await apiPost(request, "/deals", { name: dealName, organization_id: org.id });
  const changed = `Last changed by ${PERSON}, ${today()}`;
  // Timestamps are whole seconds, and the page treats a record as changed only once updated_at differs from
  // created_at (Authorship.tsx). An edit in the same second as the add, by the same person, would show nothing.
  await new Promise((resolve) => setTimeout(resolve, 1100));

  await page.goto("/organizations");
  await page.getByPlaceholder(/Search by name/).fill(orgName);
  await page.getByRole("button", { name: `Edit ${orgName}` }).click();
  await page.getByRole("dialog", { name: "Edit organization" }).getByLabel("Industry").fill("Shipping");
  await save(page, "Edit organization");

  await page.goto("/contacts");
  await page.getByPlaceholder(/Search by name/).fill(first);
  await page.getByRole("button", { name: `Edit ${first} Person` }).click();
  await page.getByRole("dialog", { name: "Edit contact" }).getByLabel("Job title").fill("Dispatcher");
  await save(page, "Edit contact");

  await page.goto("/deals");
  await page.getByPlaceholder(/Search deals/).fill(dealName);
  await page.getByRole("button", { name: `Edit ${dealName}` }).click();
  await page
    .getByRole("dialog", { name: "Edit deal" })
    .getByLabel(/Probability/)
    .fill("55");
  await save(page, "Edit deal");

  for (const path of [`organizations/${org.id}`, `contacts/${contact.id}`, `deals/${deal.id}`]) {
    await page.goto(`/${path}`);
    await expect(page.getByText(`Added by ${PERSON}, ${today()}`)).toBeVisible();
    await expect(page.getByText(changed)).toBeVisible();
  }
});

test("a sample record shows that its author isn't recorded", async ({ page, request }) => {
  const orgs = await api<{ id: number; name: string }[]>(request, "/organizations");
  const sample = orgs.find((org) => org.name === "Kestrel Software")!;
  await page.goto(`/organizations/${sample.id}`);
  await expect(page.getByText("Author not recorded")).toBeVisible();
  await expect(page.getByText(/^Added by/)).toHaveCount(0);
  await expect(page.getByText(/^Last changed by/)).toHaveCount(0);
});

test("dragging a deal to another column puts the person's name on the stage change entry", async ({
  page,
  request,
}) => {
  const orgs = await api<{ id: number; name: string }[]>(request, "/organizations");
  const name = unique("Authored drag");
  const deal = await apiPost(request, "/deals", {
    name,
    organization_id: orgs.find((org) => org.name === "Kestrel Software")!.id,
    value: 5000,
  });

  await page.goto("/pipeline");
  const card = page.locator(".deal-card:not(.overlay)", { hasText: name });
  const target = page.getByRole("region", { name: "Negotiation column" }).locator(".deal-card").first();
  await drag(page, card, target, "top");
  await expect(
    page.getByRole("region", { name: "Negotiation column" }).locator(".deal-card", { hasText: name }),
  ).toBeVisible();

  await page.goto(`/deals/${deal.id}`);
  const entry = page.locator(".timeline-item", { hasText: "Moved from New to Negotiation" });
  await expect(entry).toBeVisible();
  await expect(entry.locator(".meta")).toContainText(PERSON);
});
