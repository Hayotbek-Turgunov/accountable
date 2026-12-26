import type { Page } from "@playwright/test";
import { apiPost, expect, test, unique } from "./helpers";

const searchBox = (page: Page) => page.getByRole("combobox", { name: "Search" });

/** The lowercase middle of a name, to prove the search isn't an exact match. */
const partOf = (name: string) => name.toLowerCase().slice(2);

test("a lowercase part of a name finds an organization, a contact and a deal, and opens each", async ({
  page,
  request,
}) => {
  const org = await apiPost(request, "/organizations", { name: unique("Orchid"), industry: "Florals" });
  const first = unique("Lark");
  const contact = await apiPost(request, "/contacts", {
    first_name: first,
    last_name: "Moss",
    organization_id: org.id,
    job_title: "Grower",
  });
  const deal = await apiPost(request, "/deals", { name: unique("Sable deal"), organization_id: org.id });
  await page.goto("/");

  await searchBox(page).fill(partOf(org.name));
  const orgGroup = page.getByRole("group", { name: "Organizations" });
  await expect(orgGroup.getByRole("option")).toHaveCount(1);
  await expect(orgGroup).toContainText("Florals");
  await orgGroup.getByRole("option").click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: org.name, level: 1 })).toBeVisible();

  await searchBox(page).fill(partOf(first));
  const contactGroup = page.getByRole("group", { name: "Contacts" });
  await expect(contactGroup.getByRole("option")).toHaveCount(1);
  await expect(contactGroup).toContainText(`${org.name} \u00b7 Grower`);
  await contactGroup.getByRole("option").click();
  await expect(page).toHaveURL(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { name: `${first} Moss`, level: 1 })).toBeVisible();

  await searchBox(page).fill(partOf(deal.name));
  const dealGroup = page.getByRole("group", { name: "Deals" });
  await expect(dealGroup.getByRole("option")).toHaveCount(1);
  await expect(dealGroup).toContainText(`${org.name} \u00b7 New`);
  await dealGroup.getByRole("option").click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { name: deal.name, level: 1 })).toBeVisible();
});

test("several matches show three groups in order, and six organizations show only five", async ({ page, request }) => {
  const shared = unique("Heron");
  const org = await apiPost(request, "/organizations", { name: `${shared} Works` });
  await apiPost(request, "/contacts", { first_name: shared, last_name: "Tern", organization_id: org.id });
  await apiPost(request, "/deals", { name: `${shared} contract`, organization_id: org.id });
  await page.goto("/");

  await searchBox(page).fill(shared.toLowerCase());
  await expect(page.getByRole("listbox").getByRole("group")).toHaveText([/^Organizations/, /^Contacts/, /^Deals/]);

  const crowded = unique("Sextet");
  for (let number = 1; number <= 6; number += 1) {
    await apiPost(request, "/organizations", { name: `${crowded} ${number}` });
  }
  await searchBox(page).fill(crowded.toLowerCase());
  await expect(page.getByRole("group", { name: "Organizations" }).getByRole("option")).toHaveCount(5);
  await expect(page.getByRole("listbox").getByRole("group")).toHaveCount(1);
});

test("a search with no match says so", async ({ page }) => {
  await page.goto("/");
  const nothing = unique("zzqx nothing").toLowerCase();
  await searchBox(page).fill(nothing);
  await expect(page.getByText(`No results for "${nothing}"`)).toBeVisible();
  await expect(page.getByRole("option")).toHaveCount(0);
});

test("works from the keyboard: type, Down, Enter", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Keyboard Co") });
  await page.goto("/contacts");

  await searchBox(page).fill(partOf(org.name));
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: org.name, level: 1 })).toBeVisible();
  await expect(searchBox(page)).toHaveValue("");
});

test("the box is on every page, and picking a result clears it", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Everywhere Co") });
  const paths = ["/", "/organizations", "/contacts", "/deals", "/pipeline", `/organizations/${org.id}`];
  for (const path of paths) {
    await page.goto(path);
    await expect(searchBox(page), path).toBeVisible();
  }

  await page.goto("/pipeline");
  await searchBox(page).fill(partOf(org.name));
  await page.getByRole("option").click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);
  await expect(searchBox(page)).toHaveValue("");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});
