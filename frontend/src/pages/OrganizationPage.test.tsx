import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { activity, contact, deal } from "../test/factories";
import { organization, organizationDetail } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import OrganizationPage from "./OrganizationPage";

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/organizations" element={<p>Organization list</p>} />
      <Route path="/contacts/:id" element={<p>Contact record</p>} />
      <Route path="/deals/:id" element={<p>Deal record</p>} />
    </Routes>,
    { route: "/organizations/1" },
  );
}

const full = organizationDetail({
  ...organization({
    id: 1,
    name: "Acme",
    industry: "Retail",
    website: "acme.example",
    notes: "Key account",
    open_deal_count: 2,
    open_value: 12000,
  }),
  contacts: [contact({ id: 20, name: "Ada Lovelace", job_title: "Engineer", status: "customer" })],
  deals: [deal("negotiation", 9000, 0, { id: 30, name: "Renewal", late: true })],
  timeline: [activity({ description: "Called about renewal" })],
});

test("shows the organization's details, contacts, deals and activity", async () => {
  mockApi({ "GET /organizations/1": full });
  renderPage();

  expect(await screen.findByRole("heading", { name: "Acme", level: 1 })).toBeInTheDocument();
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("Retail")).toBeInTheDocument();
  const site = within(details).getByRole("link", { name: "acme.example" });
  expect(site).toHaveAttribute("href", "https://acme.example");
  expect(within(details).getByText("$12,000")).toBeInTheDocument();
  expect(within(details).getByText("in 2 open deals")).toBeInTheDocument();
  expect(within(details).getByText("Key account")).toBeInTheDocument();

  const contacts = screen.getByRole("region", { name: "Contacts" });
  expect(within(contacts).getByRole("link", { name: /Ada Lovelace/ })).toHaveAttribute("href", "/contacts/20");
  expect(within(contacts).getByText("Customer")).toBeInTheDocument();
  const deals = screen.getByRole("region", { name: "Deals" });
  expect(within(deals).getByRole("link", { name: /Renewal/ })).toHaveAttribute("href", "/deals/30");
  expect(within(deals).getByText("Late")).toBeInTheDocument();
  expect(
    within(screen.getByRole("region", { name: "Activity" })).getByText("Called about renewal"),
  ).toBeInTheDocument();
});

test("a website that already has a scheme is linked as it is", async () => {
  mockApi({ "GET /organizations/1": { ...full, website: "http://acme.example" } });
  renderPage();
  expect(await screen.findByRole("link", { name: "http://acme.example" })).toHaveAttribute(
    "href",
    "http://acme.example",
  );
});

test("an organization with nothing yet says so", async () => {
  mockApi({ "GET /organizations/1": organizationDetail({ ...organization({ id: 1, name: "Acme" }) }) });
  renderPage();

  await screen.findByRole("heading", { name: "Acme" });
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getAllByText("Not set")).toHaveLength(3); // industry, website, notes
  expect(within(details).getByText("in 0 open deals")).toBeInTheDocument();
  expect(screen.getByText("No contacts yet")).toBeInTheDocument();
  expect(screen.getByText("No deals yet")).toBeInTheDocument();
  expect(screen.getByText("No activity yet")).toBeInTheDocument();
});

test("a contact link opens that contact", async () => {
  mockApi({ "GET /organizations/1": full });
  renderPage();
  const contacts = await screen.findByRole("region", { name: "Contacts" });
  await userEvent.click(within(contacts).getByRole("link", { name: /Ada Lovelace/ }));
  expect(screen.getByText("Contact record")).toBeInTheDocument();
});

test("a deal link opens that deal", async () => {
  mockApi({ "GET /organizations/1": full });
  renderPage();
  await userEvent.click(await screen.findByRole("link", { name: /Renewal/ }));
  expect(screen.getByText("Deal record")).toBeInTheDocument();
});

test("Edit opens the organization form with the saved values", async () => {
  mockApi({ "GET /organizations/1": full });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Acme");
});

test("Add contact and Add deal open forms for this organization", async () => {
  mockApi({ "GET /organizations/1": full, "GET /organizations": [full], "GET /contacts": [] });
  renderPage();
  await screen.findByRole("heading", { name: "Acme" });

  await userEvent.click(screen.getByRole("button", { name: /Add contact/ }));
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

  await userEvent.click(screen.getByRole("button", { name: /Add deal/ }));
  expect(screen.getByRole("dialog", { name: "New deal" })).toBeInTheDocument();
});

test("deleting asks first, then goes back to the list", async () => {
  const calls = mockApi({
    "GET /organizations/1": full,
    "GET /organizations/1/delete-impact": { contacts: 1, deals: 1 },
    "DELETE /organizations/1": respond(204),
  });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this organization?" });
  expect(await within(dialog).findByText(/Its 1 contact and 1 deal will be kept/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Organization list")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/organizations/1")).toBe(true);
});

test("cancelling a delete stays on the organization", async () => {
  mockApi({
    "GET /organizations/1": full,
    "GET /organizations/1/delete-impact": { contacts: 0, deals: 0 },
  });
  renderPage();
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("says so when the organization doesn't exist", async () => {
  mockApi({ "GET /organizations/1": respond(404, { detail: "Not found" }) });
  renderPage();
  expect(await screen.findByRole("heading", { name: "This organization doesn't exist" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to the list" })).toHaveAttribute("href", "/organizations");
});

test("shows who added and last changed the organization, under the details", async () => {
  mockApi({
    "GET /organizations/1": {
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

test("an organization with no author says so", async () => {
  mockApi({ "GET /organizations/1": full });
  renderPage();
  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getByText("Author not recorded")).toBeInTheDocument();
});
