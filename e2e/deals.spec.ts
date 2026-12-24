import { api, apiPost, expect, test, unique } from "./helpers";

test("add needs an organization, the contact list follows it, then edit and survive a refresh", async ({ page }) => {
  const name = unique("Cold storage expansion");
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel(/Value/).fill("48200");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.locator(".field-error")).toHaveText("Choose an organization");
  await expect(dialog.getByLabel(/Main contact/)).toBeDisabled();

  await dialog.getByLabel("Organization").selectOption({ label: "Harbor Logistics" });
  const contactOptions = await dialog
    .getByLabel(/Main contact/)
    .locator("option")
    .allTextContents();
  expect(contactOptions).toContain("Tomas Okafor");
  expect(contactOptions).not.toContain("Priya Raman"); // works at Cobalt Finance
  await dialog.getByLabel(/Main contact/).selectOption({ label: "Tomas Okafor" });

  // The probability follows the stage until it's edited.
  await expect(dialog.getByLabel(/Probability/)).toHaveValue("5");
  await dialog.getByLabel("Stage").selectOption("proposal");
  await expect(dialog.getByLabel(/Probability/)).toHaveValue("40");
  await dialog.getByLabel(/Expected close/).fill("2030-03-15");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Deal saved")).toBeVisible();

  await page.getByPlaceholder(/Search deals/).fill(name);
  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("Harbor Logistics");
  await expect(row).toContainText("Tomas Okafor");
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("$48,200");
  await expect(row).toContainText("40%");
  await expect(row).toContainText("$19,280");
  await expect(row).toContainText("15 Mar 2030");

  await page.getByRole("button", { name: `Edit ${name}` }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel(/Probability/).fill("55");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();

  await page.reload();
  await page.getByPlaceholder(/Search deals/).fill(name);
  await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText("55%");
});

test("sort by value, and the default sort is by close date", async ({ page }) => {
  await page.goto("/deals");
  const table = page.getByRole("table", { name: "Deals" });
  await expect(table.getByRole("columnheader", { name: "Close date" })).toHaveAttribute("aria-sort", "ascending");
  await table.getByRole("button", { name: "Value" }).click();
  await table.getByRole("button", { name: "Value" }).click();
  await expect(table.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort", "descending");
  const values = (await table.locator("tbody tr td:nth-child(5)").allTextContents()).map((t) =>
    Number(t.replace(/[$,]/g, "")),
  );
  expect(values).toEqual([...values].sort((a, b) => b - a));
});

test("late deals show the Late chip", async ({ page, request }) => {
  const deals = await api<{ name: string; late: boolean }[]>(request, "/deals");
  const late = deals.filter((d) => d.late);
  expect(late.length).toBeGreaterThanOrEqual(3);
  await page.goto("/deals");
  const table = page.getByRole("table", { name: "Deals" });
  await expect(table.locator("tbody tr", { hasText: "Late" })).toHaveCount(late.length);
  for (const deal of late) {
    await expect(
      table.getByRole("row", { name: new RegExp(deal.name) }).getByText("Late", { exact: true }),
    ).toBeVisible();
  }
});

test("delete says how many activities go with it", async ({ page, request }) => {
  const org = (await api<{ id: number }[]>(request, "/organizations"))[0];
  const deal = await apiPost(request, "/deals", { name: unique("Doomed deal"), organization_id: org.id });
  await apiPost(request, "/activities", { type: "email", description: "Sent a quote", deal_id: deal.id });

  await page.goto("/deals");
  await page.getByPlaceholder(/Search deals/).fill(deal.name);
  await page.getByRole("button", { name: `Delete ${deal.name}` }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this deal?" });
  await expect(dialog).toContainText("Its 1 activity will be deleted.");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deal deleted")).toBeVisible();
  await page.reload();
  await page.getByPlaceholder(/Search deals/).fill(deal.name);
  await expect(page.getByText(/No deals match/)).toBeVisible();
});
