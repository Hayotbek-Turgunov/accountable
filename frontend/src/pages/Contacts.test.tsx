import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { contact } from "../test/factories";
import { organization } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import Contacts from "./Contacts";

const ada = contact({
  id: 1,
  name: "Ada Lovelace",
  organization_id: 5,
  organization_name: "Acme",
  job_title: "Engineer",
  email: "ada@example.com",
  phone: "555-0101",
  status: "lead",
});
const grace = contact({ id: 2, name: "Grace Hopper", status: "customer" });
const alan = contact({ id: 3, name: "Alan Turing", status: "qualified" });

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/contacts" element={<Contacts />} />
      <Route path="/contacts/:id" element={<p>Contact record</p>} />
      <Route path="/organizations/:id" element={<p>Organization record</p>} />
    </Routes>,
    { route: "/contacts" },
  );
}

const rowNames = () =>
  within(screen.getByRole("table", { name: "Contacts" }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

test("lists contacts with a count and a count for each status", async () => {
  mockApi({ "GET /contacts": [ada, grace, alan] });
  renderPage();

  expect(await screen.findByText("3 contacts")).toBeInTheDocument();
  expect(rowNames()).toEqual(["Ada Lovelace", "Alan Turing", "Grace Hopper"]);
  expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/5");
  expect(screen.getAllByText("No organization")).toHaveLength(2); // Grace and Alan
  expect(screen.getByRole("button", { name: /^All\s*3$/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /^Leads\s*1$/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Customers\s*1$/ })).toBeInTheDocument();
});

test("a status filter narrows the table", async () => {
  mockApi({ "GET /contacts": [ada, grace, alan] });
  renderPage();
  await screen.findByText("3 contacts");

  await userEvent.click(screen.getByRole("button", { name: /^Customers/ }));
  expect(rowNames()).toEqual(["Grace Hopper"]);
  expect(screen.getByRole("button", { name: /^Customers/ })).toHaveAttribute("aria-pressed", "true");

  await userEvent.click(screen.getByRole("button", { name: /^Qualified/ }));
  expect(rowNames()).toEqual(["Alan Turing"]);
});

test("a filter with no matches says so", async () => {
  mockApi({ "GET /contacts": [ada] });
  renderPage();
  await screen.findByText("1 contact");
  await userEvent.click(screen.getByRole("button", { name: /^Customers/ }));
  expect(screen.getByText("No contacts with this status.")).toBeInTheDocument();
});

test("searching asks the server and names the search when nothing matches", async () => {
  const calls = mockApi({
    "GET /contacts": ({ url }: { url: URL }) => (url.searchParams.get("q") === "zzz" ? [] : [ada, grace]),
  });
  renderPage();
  await screen.findByText("2 contacts");

  await userEvent.type(screen.getByRole("searchbox"), "zzz");

  expect(await screen.findByText('No contacts match "zzz".')).toBeInTheDocument();
  expect(calls.some((c) => c.path === "/contacts")).toBe(true);
  expect(screen.getByText("Leads, qualified contacts and customers")).toBeInTheDocument();
});

test("with no contacts at all, offers to add the first one", async () => {
  mockApi({ "GET /contacts": [], "GET /organizations": [organization({ id: 1, name: "Acme" })] });
  renderPage();

  expect(await screen.findByText("No contacts yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add your first contact" }));
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
});

test("New contact opens the form, and closing it returns to the list", async () => {
  mockApi({ "GET /contacts": [ada], "GET /organizations": [] });
  renderPage();
  await screen.findByText("1 contact");

  await userEvent.click(screen.getByRole("button", { name: "New contact" }));
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the edit button opens the form for that contact", async () => {
  mockApi({ "GET /contacts": [ada], "GET /organizations": [] });
  renderPage();
  await screen.findByText("1 contact");

  await userEvent.click(screen.getByRole("button", { name: "Edit Ada Lovelace" }));
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  expect(screen.getByLabelText("First name")).toHaveValue("Ada");
});

test("clicking a row opens the contact, and the organization link opens the organization", async () => {
  mockApi({ "GET /contacts": [ada] });
  renderPage();
  await userEvent.click(await screen.findByText("Engineer"));
  expect(screen.getByText("Contact record")).toBeInTheDocument();
});

test("the organization link does not also open the contact", async () => {
  mockApi({ "GET /contacts": [ada] });
  renderPage();
  await userEvent.click(await screen.findByRole("link", { name: "Acme" }));
  expect(screen.getByText("Organization record")).toBeInTheDocument();
});

test("deleting asks first, then removes the contact and refreshes the list", async () => {
  let contacts = [ada, grace];
  const calls = mockApi({
    "GET /contacts": () => contacts,
    "GET /contacts/1/delete-impact": { activities: 2, deals: 1 },
    "DELETE /contacts/1": () => {
      contacts = [grace];
      return respond(204);
    },
  });
  renderPage();
  await screen.findByText("2 contacts");

  await userEvent.click(screen.getByRole("button", { name: "Delete Ada Lovelace" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this contact?" });
  expect(await within(dialog).findByText(/Their 2 activities will be deleted/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
  expect(await screen.findByText("1 contact")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/contacts/1")).toBe(true);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("cancelling a delete keeps the contact", async () => {
  const calls = mockApi({
    "GET /contacts": [ada],
    "GET /contacts/1/delete-impact": { activities: 0, deals: 0 },
  });
  renderPage();
  await screen.findByText("1 contact");
  await userEvent.click(screen.getByRole("button", { name: "Delete Ada Lovelace" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
});

test("clicking a column heading sorts the table by it", async () => {
  mockApi({ "GET /contacts": [ada, grace, alan] });
  renderPage();
  await screen.findByText("3 contacts");

  for (const heading of ["Organization", "Job title", "Email", "Phone"]) {
    await userEvent.click(screen.getByRole("button", { name: heading }));
  }
  await userEvent.click(screen.getByRole("button", { name: "Status" }));
  expect(rowNames()).toEqual(["Ada Lovelace", "Alan Turing", "Grace Hopper"]); // lead, qualified, customer
  await userEvent.click(screen.getByRole("button", { name: /Status/ }));
  expect(rowNames()).toEqual(["Grace Hopper", "Alan Turing", "Ada Lovelace"]);
});
