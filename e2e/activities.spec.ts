import type { Page } from "@playwright/test";
import { apiPost, expect, test, unique } from "./helpers";

function isoDaysFromToday(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function log(page: Page, type: "Note" | "Call" | "Email", description: string, when: string, followUp?: string) {
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByRole("button", { name: type, exact: true }).click();
  await dialog.getByLabel("Description").fill(description);
  await dialog.getByLabel("When").fill(when);
  if (followUp) await dialog.getByLabel(/Follow-up date/).fill(followUp);
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog).toBeHidden();
}

test("log a note, call and email; they show newest first, and a follow-up reaches the dashboard until it's done", async ({
  page,
  request,
}) => {
  const org = await apiPost(request, "/organizations", { name: unique("Activity Co") });
  const contact = await apiPost(request, "/contacts", {
    first_name: "Theo",
    last_name: unique("Vance"),
    organization_id: org.id,
  });
  const followUp = unique("Send the revised quote");

  await page.goto(`/contacts/${contact.id}`);
  const timeline = page.getByRole("region", { name: "Activity" });
  await log(page, "Call", "Discovery call", "2026-03-02T10:30");
  await log(page, "Email", followUp, "2026-03-04T09:00", isoDaysFromToday(3));
  await log(page, "Note", "Prefers mornings", "2026-03-03T16:00");

  await expect(timeline.locator(".timeline-item .desc")).toHaveText([followUp, "Prefers mornings", "Discovery call"]);
  const item = timeline.locator(".timeline-item", { hasText: followUp });
  await expect(item.getByText(/^Upcoming/)).toBeVisible();
  await expect(item.getByText("Email")).toBeAttached();

  // It shows on the dashboard as upcoming.
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  const task = followUps.locator(".task", { hasText: followUp });
  await expect(task).toBeVisible();
  await expect(task.getByRole("link", { name: contact.name })).toBeVisible();

  // Marking it done removes it.
  await task.getByRole("checkbox").check();
  await expect(followUps.locator(".task", { hasText: followUp })).toHaveCount(0);
  await page.goto(`/contacts/${contact.id}`);
  await expect(timeline.locator(".timeline-item", { hasText: followUp }).getByText(/^Done/)).toBeVisible();
});

test("an overdue follow-up is marked overdue, and can be marked done from the timeline", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Overdue Co") });
  const deal = await apiPost(request, "/deals", { name: unique("Overdue deal"), organization_id: org.id });
  const text = unique("Chase the signature");
  await apiPost(request, "/activities", {
    type: "call",
    description: text,
    deal_id: deal.id,
    follow_up_date: isoDaysFromToday(-2),
  });

  await page.goto(`/deals/${deal.id}`);
  const item = page.locator(".timeline-item", { hasText: text });
  await expect(item.getByText(/^Overdue/)).toBeVisible();
  await item.hover();
  await item.getByRole("button", { name: `Mark done: ${text}` }).click();
  await expect(item.getByText(/^Done/)).toBeVisible();
});

test("a stage change adds its entry, which can't be edited or deleted", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Stage Co") });
  const contact = await apiPost(request, "/contacts", { first_name: unique("Stagey"), organization_id: org.id });
  const deal = await apiPost(request, "/deals", {
    name: unique("Stage deal"),
    organization_id: org.id,
    contact_id: contact.id,
    stage: "proposal",
  });

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("group", { name: "Change stage" }).getByRole("button", { name: "Negotiation" }).click();
  const entry = page.locator(".timeline-item", { hasText: "Moved from Proposal to Negotiation" });
  await expect(entry).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" })).toContainText("70%");
  await entry.hover();
  await expect(entry.getByRole("button")).toHaveCount(0);

  await page.getByRole("group", { name: "Change stage" }).getByRole("button", { name: "Won" }).click();
  await expect(page.locator(".timeline-item .desc").first()).toHaveText("Moved from Negotiation to Won");
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Closed");
});

test("edit and delete an activity", async ({ page, request }) => {
  const org = await apiPost(request, "/organizations", { name: unique("Edit Co") });
  const contact = await apiPost(request, "/contacts", { first_name: unique("Edie"), organization_id: org.id });
  await apiPost(request, "/activities", { type: "note", description: "First draft", contact_id: contact.id });

  await page.goto(`/contacts/${contact.id}`);
  const item = page.locator(".timeline-item", { hasText: "First draft" });
  await item.hover();
  await item.getByRole("button", { name: "Edit activity: First draft" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit activity" });
  await dialog.getByLabel("Description").fill("Second draft");
  await dialog.getByRole("button", { name: "Call", exact: true }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  const edited = page.locator(".timeline-item", { hasText: "Second draft" });
  await expect(edited).toBeVisible();

  await page.reload();
  await edited.hover();
  await edited.getByRole("button", { name: "Delete activity: Second draft" }).click();
  await expect(page.getByRole("dialog")).toContainText("This activity will be deleted.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.locator(".timeline-item", { hasText: "Second draft" })).toHaveCount(0);
  await expect(page.getByText("No activity yet")).toBeVisible();
});
