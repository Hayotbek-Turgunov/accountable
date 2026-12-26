import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { activity } from "../test/factories";
import { dealDetail } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import DealPage from "./DealPage";

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/deals" element={<p>Deal list</p>} />
      <Route path="/organizations/:id" element={<p>Organization record</p>} />
      <Route path="/contacts/:id" element={<p>Contact record</p>} />
    </Routes>,
    { route: "/deals/1" },
  );
}

const open = dealDetail({
  id: 1,
  name: "Renewal",
  stage: "proposal",
  value: 8000,
  probability: 40,
  expected_revenue: 3200,
  close_date: "2027-01-15",
  late: true,
  organization_id: 5,
  organization_name: "Acme",
  contact_id: 9,
  contact_name: "Ada Lovelace",
  timeline: [activity({ description: "Sent the quote", record: { kind: "deal", id: 1, name: "Renewal" } })],
});

test("shows the deal's figures, links and activity", async () => {
  mockApi({ "GET /deals/1": open });
  renderPage();

  expect(await screen.findByRole("heading", { name: "Renewal", level: 1 })).toBeInTheDocument();
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("$8,000")).toBeInTheDocument();
  expect(within(details).getByText("40%")).toBeInTheDocument();
  expect(within(details).getByText("$3,200")).toBeInTheDocument();
  expect(within(details).getByText("Expected close")).toBeInTheDocument();
  expect(within(details).getByText("15 Jan 2027")).toBeInTheDocument();
  expect(within(details).getByText("Late")).toBeInTheDocument();
  expect(within(details).getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/5");
  expect(within(details).getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/9");
  expect(within(screen.getByRole("region", { name: "Activity" })).getByText("Sent the quote")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Proposal" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "New" })).toHaveAttribute("aria-pressed", "false");
});

test("a won deal with no organization, contact or date says so", async () => {
  mockApi({
    "GET /deals/1": dealDetail({
      id: 1,
      name: "Done",
      stage: "won",
      close_date: null,
      organization_id: null,
      organization_name: null,
      contact_id: null,
      contact_name: null,
    }),
  });
  renderPage();

  await screen.findByRole("heading", { name: "Done" });
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("Closed")).toBeInTheDocument();
  expect(within(details).getByText("Not set")).toBeInTheDocument();
  expect(within(details).getByText("No organization")).toBeInTheDocument();
  expect(within(details).getByText("No main contact")).toBeInTheDocument();
  expect(within(details).queryByText("Late")).toBeNull();
  expect(screen.getByText("No activity yet")).toBeInTheDocument();
});

test("choosing another stage moves the deal and says so", async () => {
  const calls = mockApi({
    "GET /deals/1": open,
    "POST /deals/1/move": { ...open, stage: "won" },
  });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Won" }));

  expect(await screen.findByText("Moved to Won")).toBeInTheDocument();
  expect(calls.find((c) => c.path === "/deals/1/move")?.body).toEqual({ stage: "won", index: 0 });
});

test("choosing the current stage does nothing", async () => {
  const calls = mockApi({ "GET /deals/1": open });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Proposal" }));
  expect(calls.some((c) => c.path === "/deals/1/move")).toBe(false);
});

test("a failed move shows the server's message", async () => {
  mockApi({
    "GET /deals/1": open,
    "POST /deals/1/move": respond(409, { detail: "That deal was changed elsewhere" }),
  });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Won" }));
  expect(await screen.findByText("That deal was changed elsewhere")).toBeInTheDocument();
});

test("Edit opens the deal form with the saved values", async () => {
  mockApi({ "GET /deals/1": open, "GET /organizations": [], "GET /contacts": [] });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Renewal");
});

test("Log activity opens the activity form from the header and the panel", async () => {
  mockApi({ "GET /deals/1": open, "GET /contacts": [], "GET /deals": [] });
  renderPage();
  await screen.findByRole("heading", { name: "Renewal" });

  await userEvent.click(screen.getAllByRole("button", { name: /Log activity/ })[0]);
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

  const panel = screen.getByRole("region", { name: "Activity" });
  await userEvent.click(within(panel).getByRole("button", { name: /Log activity/ }));
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
});

test("deleting asks first, then goes back to the list", async () => {
  const calls = mockApi({
    "GET /deals/1": open,
    "GET /deals/1/delete-impact": { activities: 1 },
    "DELETE /deals/1": respond(204),
  });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this deal?" });
  expect(await within(dialog).findByText(/Its 1 activity will be deleted/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Deal list")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/deals/1")).toBe(true);
});

test("cancelling a delete stays on the deal", async () => {
  mockApi({ "GET /deals/1": open, "GET /deals/1/delete-impact": { activities: 0 } });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("says so when the deal doesn't exist", async () => {
  mockApi({ "GET /deals/1": respond(404, { detail: "Not found" }) });
  renderPage();
  expect(await screen.findByRole("heading", { name: "This deal doesn't exist" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to the list" })).toHaveAttribute("href", "/deals");
});

test("shows who added and last changed the deal, under the details", async () => {
  mockApi({
    "GET /deals/1": {
      ...open,
      created_at: "2026-12-23T10:00:00",
      updated_at: "2026-12-24T09:00:00",
      created_by: { id: "u-1", name: "Ada Lovelace" },
      updated_by: { id: "u-2", name: "Grace Hopper" },
    },
  });
  renderPage();
  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getByText("Added by Ada Lovelace, 23 Dec 2026")).toBeInTheDocument();
  expect(within(details).getByText("Last changed by Grace Hopper, 24 Dec 2026")).toBeInTheDocument();
});

test("a deal with no author says so", async () => {
  mockApi({ "GET /deals/1": open });
  renderPage();
  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getByText("Author not recorded")).toBeInTheDocument();
});
