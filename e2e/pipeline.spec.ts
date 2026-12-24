import type { Page } from "@playwright/test";
import { api, apiPost, drag, expect, test, unique } from "./helpers";

const column = (page: Page, name: string) => page.getByRole("region", { name: `${name} column` });
const card = (page: Page, name: string) => page.locator(".deal-card:not(.overlay)", { hasText: name });
const cardNames = async (page: Page, stage: string) =>
  (await column(page, stage).locator(".deal-card .name").allTextContents()).map((t) => t.trim());
const dollars = (text: string | null) => Number((text ?? "").replace(/[$,]/g, ""));

async function orgId(request: Parameters<typeof api>[0]) {
  return (await api<{ id: number; name: string }[]>(request, "/organizations")).find(
    (o) => o.name === "Kestrel Software",
  )!.id;
}

test("dragging to another column changes the stage and probability, updates the totals at once, and survives a refresh", async ({
  page,
  request,
}) => {
  const name = unique("Drag across");
  await apiPost(request, "/deals", {
    name,
    organization_id: await orgId(request),
    value: 10000,
    close_date: "2030-01-15",
  });

  await page.goto("/pipeline");
  await expect(card(page, name)).toBeVisible();
  const value = dollars(await page.getByTestId("board-value").textContent());
  const expected = dollars(await page.getByTestId("board-expected").textContent());
  const negotiationBefore = dollars(await column(page, "Negotiation").getByTestId("column-value").textContent());

  await drag(page, card(page, name), column(page, "Negotiation").locator(".deal-card").first(), "top");

  // Right after the drop, before any refresh.
  await expect(column(page, "Negotiation").locator(".deal-card", { hasText: name })).toBeVisible();
  await expect(column(page, "New").locator(".deal-card", { hasText: name })).toHaveCount(0);
  await expect(page.getByTestId("board-expected")).toHaveText(`$${(expected - 500 + 7000).toLocaleString("en-US")}`);
  await expect(page.getByTestId("board-value")).toHaveText(`$${value.toLocaleString("en-US")}`);
  await expect(column(page, "Negotiation").getByTestId("column-value")).toHaveText(
    `$${(negotiationBefore + 10000).toLocaleString("en-US")}`,
  );

  await page.reload();
  await expect(column(page, "Negotiation").locator(".deal-card", { hasText: name })).toBeVisible();

  await page.goto("/deals");
  await page.getByPlaceholder(/Search deals/).fill(name);
  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("Negotiation");
  await expect(row).toContainText("70%");
  await expect(row).toContainText("$7,000");

  await page.goto(
    `/deals/${(await api<{ id: number; name: string }[]>(request, `/deals?q=${encodeURIComponent(name)}`))[0].id}`,
  );
  await expect(page.getByText("Moved from New to Negotiation")).toBeVisible();
});

test("dragging within a column changes the order, and it survives a refresh", async ({ page, request }) => {
  const org = await orgId(request);
  const [one, two, three] = [unique("Order one"), unique("Order two"), unique("Order three")];
  // New deals go to the top, so create them bottom first.
  for (const name of [three, two, one])
    await apiPost(request, "/deals", { name, organization_id: org, stage: "lost", value: 100 });

  await page.goto("/pipeline");
  await expect.poll(async () => (await cardNames(page, "Lost")).slice(0, 3)).toEqual([one, two, three]);

  await drag(page, card(page, one), card(page, three), "bottom");
  await expect.poll(async () => (await cardNames(page, "Lost")).slice(0, 3)).toEqual([two, three, one]);

  await drag(page, card(page, three), card(page, two), "top");
  await expect.poll(async () => (await cardNames(page, "Lost")).slice(0, 3)).toEqual([three, two, one]);

  // Give the save a moment, then check it stuck.
  await expect
    .poll(async () => {
      const deals = await api<{ name: string; position: number }[]>(request, "/deals?stage=lost");
      return deals
        .sort((a, b) => a.position - b.position)
        .slice(0, 3)
        .map((d) => d.name);
    })
    .toEqual([three, two, one]);
  await page.reload();
  await expect.poll(async () => (await cardNames(page, "Lost")).slice(0, 3)).toEqual([three, two, one]);
});

test("the + button adds a deal to that column, at the top", async ({ page }) => {
  const name = unique("Added from column");
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add a deal to Proposal" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("proposal");
  await expect(dialog.getByLabel(/Probability/)).toHaveValue("40");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Organization").selectOption({ label: "Lumen Health" });
  await dialog.getByLabel(/Value/).fill("12000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await cardNames(page, "Proposal"))[0]).toBe(name);
});

test("late cards show the chip, and clicking a card opens the deal", async ({ page, request }) => {
  const late = (await api<{ name: string; late: boolean }[]>(request, "/deals")).filter((d) => d.late);
  await page.goto("/pipeline");
  for (const deal of late) {
    await expect(card(page, deal.name).getByText("Late", { exact: true })).toBeVisible();
  }
  await expect(page.locator(".deal-card .chip.raspberry")).toHaveCount(late.length);

  await card(page, late[0].name).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(late[0].name);
});
