import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { activity, contact, deal } from "../test/factories";
import { contactDetail } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import ContactPage from "./ContactPage";

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/contacts/:id" element={<ContactPage />} />
      <Route path="/contacts" element={<p>Contact list</p>} />
      <Route path="/organizations/:id" element={<p>Organization record</p>} />
      <Route path="/deals/:id" element={<p>Deal record</p>} />
    </Routes>,
    { route: "/contacts/1" },
  );
}

const full = contactDetail({
  ...contact({
    id: 1,
    name: "Ada Lovelace",
    job_title: "Engineer",
    email: "ada@example.com",
    phone: "555-0101",
    organization_id: 5,
    organization_name: "Acme",
    status: "qualified",
  }),
  deals: [
    deal("proposal", 8000, 0, { id: 31, name: "Renewal", late: true }),
    deal("won", 2000, 0, { id: 32, name: "Pilot" }),
  ],
  timeline: [activity({ description: "Sent the quote" })],
});

test("shows the contact's details, deals and activity", async () => {
  mockApi({ "GET /contacts/1": full });
  renderPage();

  expect(await screen.findByRole("heading", { name: "Ada Lovelace", level: 1 })).toBeInTheDocument();
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("Qualified")).toBeInTheDocument();
  expect(within(details).getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/5");
  expect(within(details).getByText("Engineer")).toBeInTheDocument();
  expect(within(details).getByRole("link", { name: "ada@example.com" })).toHaveAttribute(
    "href",
    "mailto:ada@example.com",
  );
  expect(within(details).getByText("555-0101")).toBeInTheDocument();

  const deals = screen.getByRole("region", { name: "Deals" });
  expect(within(deals).getByRole("link", { name: /Renewal/ })).toHaveAttribute("href", "/deals/31");
  expect(within(deals).getByText("Late")).toBeInTheDocument();
  expect(within(deals).getByText("$8,000")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Activity" })).getByText("Sent the quote")).toBeInTheDocument();
});

test("empty fields read Not set, and a contact with no deals or activity says so", async () => {
  mockApi({ "GET /contacts/1": contactDetail({ ...contact({ id: 1, name: "Ada Lovelace" }) }) });
  renderPage();

  await screen.findByRole("heading", { name: "Ada Lovelace" });
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("No organization")).toBeInTheDocument();
  expect(within(details).getAllByText("Not set")).toHaveLength(3); // job title, email, phone
  expect(screen.getByText("Not the main contact on any deal")).toBeInTheDocument();
  expect(screen.getByText("No activity yet")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add deal" })).toBeNull();
});

test("a deal link opens that deal", async () => {
  mockApi({ "GET /contacts/1": full });
  renderPage();
  await userEvent.click(await screen.findByRole("link", { name: /Pilot/ }));
  expect(screen.getByText("Deal record")).toBeInTheDocument();
});

test("Edit opens the contact form with the saved values", async () => {
  mockApi({ "GET /contacts/1": full, "GET /organizations": [] });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  expect(screen.getByLabelText("First name")).toHaveValue("Ada");
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("Log activity opens the activity form from the header and the panel", async () => {
  mockApi({ "GET /contacts/1": full, "GET /contacts": [], "GET /deals": [] });
  renderPage();
  await screen.findByRole("heading", { name: "Ada Lovelace" });

  await userEvent.click(screen.getAllByRole("button", { name: /Log activity/ })[0]);
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

  const panel = screen.getByRole("region", { name: "Activity" });
  await userEvent.click(within(panel).getByRole("button", { name: /Log activity/ }));
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
});

test("Add deal opens a deal form for this contact at their organization", async () => {
  mockApi({
    "GET /contacts/1": full,
    "GET /contacts": [contact({ id: 1, name: "Ada Lovelace", organization_id: 5 })],
    "GET /organizations": [],
  });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: /Add deal/ }));
  expect(screen.getByRole("dialog", { name: "New deal" })).toBeInTheDocument();
});

test("deleting asks first, then goes back to the list", async () => {
  const calls = mockApi({
    "GET /contacts/1": full,
    "GET /contacts/1/delete-impact": { activities: 1, deals: 2 },
    "DELETE /contacts/1": respond(204),
  });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this contact?" });
  expect(await within(dialog).findByText(/Their 1 activity will be deleted/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Contact list")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/contacts/1")).toBe(true);
});

test("cancelling a delete stays on the contact", async () => {
  mockApi({ "GET /contacts/1": full, "GET /contacts/1/delete-impact": { activities: 0, deals: 0 } });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
});

test("says so while loading, and when the contact doesn't exist", async () => {
  mockApi({ "GET /contacts/1": respond(404, { detail: "Not found" }) });
  renderPage();
  expect(screen.getByText("Loading...")).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "This contact doesn't exist" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to the list" })).toHaveAttribute("href", "/contacts");
});

test("shows the server's message when loading fails", async () => {
  mockApi({ "GET /contacts/1": respond(500, { detail: "The server fell over" }) });
  renderPage();
  expect(await screen.findByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
  expect(screen.getByText("The server fell over")).toBeInTheDocument();
});

test("shows who added and last changed the contact, under the details", async () => {
  mockApi({
    "GET /contacts/1": {
      ...full,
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

test("a contact with no author says so", async () => {
  mockApi({ "GET /contacts/1": full });
  renderPage();
  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getByText("Author not recorded")).toBeInTheDocument();
});
