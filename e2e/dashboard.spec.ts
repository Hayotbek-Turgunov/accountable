import { api, apiPost, drag, expect, test, unique } from "./helpers";

type Dash = {
  revenue_12m: { value: number; count: number };
  open_pipeline: { value: number; count: number };
  expected_revenue: number;
  won_this_month: { value: number; count: number };
  win_rate: { rate: number | null; won: number; lost: number };
  stages: { stage: string; value: number; count: number }[];
  follow_ups: { overdue: { description: string }[]; upcoming: { description: string }[] };
};

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

test("the figures match the data, and the chart, split bar and stage cards are visible", async ({ page, request }) => {
  const d = await api<Dash>(request, "/dashboard");
  const deals = await api<{ stage: string; value: number; expected_revenue: number }[]>(request, "/deals");
  const open = deals.filter((x) => !["won", "lost"].includes(x.stage));
  // The API's own figures agree with the deals list.
  expect(d.open_pipeline.value).toBe(open.reduce((s, x) => s + x.value, 0));
  expect(d.expected_revenue).toBe(open.reduce((s, x) => s + x.expected_revenue, 0));

  await page.goto("/");
  await expect(page.getByTestId("revenue-12m")).toHaveText(money(d.revenue_12m.value));
  await expect(page.getByTestId("open-pipeline")).toHaveText(money(d.open_pipeline.value));
  await expect(page.getByTestId("expected-revenue")).toHaveText(money(d.expected_revenue));
  await expect(page.getByTestId("won-this-month")).toHaveText(money(d.won_this_month.value));
  await expect(page.getByTestId("win-rate")).toHaveText(`${d.win_rate.rate}%`);
  await expect(page.getByText(`${d.win_rate.won} won, ${d.win_rate.lost} lost`)).toBeVisible();

  const chart = page.getByTestId("revenue-chart");
  await expect(chart.locator(".recharts-bar-rectangle").first()).toBeVisible();
  await expect(chart.locator(".recharts-line")).toHaveCount(2);
  await expect(chart.getByText("Next 6 months")).toBeVisible();
  await page.getByRole("group", { name: "Chart period" }).getByRole("button", { name: "6 months" }).click();
  await expect(chart.locator(".recharts-xAxis .recharts-cartesian-axis-tick")).toHaveCount(12);

  await expect(page.getByTestId("split-bar").locator("div")).toHaveCount(d.stages.filter((s) => s.value > 0).length);
  for (const s of d.stages) await expect(page.getByTestId(`stage-${s.stage}`)).toContainText(money(s.value));
  await expect(page.getByTestId("stage-won")).toContainText(money(d.revenue_12m.value));

  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await expect(followUps.locator(".task")).toHaveCount(d.follow_ups.overdue.length + d.follow_ups.upcoming.length);
  await expect(followUps.locator(".task").first()).toHaveAttribute("data-state", "overdue");
  await expect(followUps.locator(".task").first()).toContainText("late");
  await expect(page.getByRole("region", { name: "Recent activity" }).locator(".feed li")).toHaveCount(10);
});

test("winning a deal on the board updates won this month, sets today's close date and makes the contact a customer", async ({
  page,
  request,
}) => {
  const org = await apiPost(request, "/organizations", { name: unique("Winner Co") });
  const contact = await apiPost(request, "/contacts", {
    first_name: unique("Winnie"),
    organization_id: org.id,
    status: "qualified",
  });
  const deal = await apiPost(request, "/deals", {
    name: unique("Big win"),
    organization_id: org.id,
    contact_id: contact.id,
    stage: "negotiation",
    value: 12345,
    close_date: "2030-05-01",
  });
  const before = await api<Dash>(request, "/dashboard");

  await page.goto("/pipeline");
  const card = page.locator(".deal-card:not(.overlay)", { hasText: deal.name });
  await drag(page, card, page.getByRole("region", { name: "Won column" }).getByTestId("column-cards"), "top");
  await expect(
    page.getByRole("region", { name: "Won column" }).locator(".deal-card", { hasText: deal.name }),
  ).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("won-this-month")).toHaveText(money(before.won_this_month.value + 12345));
  await expect(page.getByTestId("open-pipeline")).toHaveText(money(before.open_pipeline.value - 12345));
  await expect(page.getByRole("region", { name: "Recent activity" }).locator(".feed li").first()).toContainText(
    "Moved from Negotiation to Won",
  );

  const now = new Date();
  const today = `${now.getDate()} ${now.toLocaleString("en-US", { month: "short" })} ${now.getFullYear()}`;
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText(`Closed${today}`);
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Customer");
});

test("a new follow-up shows on the dashboard", async ({ page, request }) => {
  const deal = (await api<{ id: number; stage: string }[]>(request, "/deals")).find((d) => d.stage === "qualified")!;
  const text = unique("Ring about the renewal");
  await page.goto("/");
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByRole("button", { name: "Call", exact: true }).click();
  await dialog.getByLabel("For").selectOption(`deal:${deal.id}`);
  await dialog.getByLabel("Description").fill(text);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
  await dialog.getByLabel(/Follow-up date/).fill(iso);
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog).toBeHidden();
  const task = page.getByRole("region", { name: "Follow-ups" }).locator(".task", { hasText: text });
  await expect(task).toBeVisible();
  await expect(task).toContainText("Tomorrow");
});
