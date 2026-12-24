import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { organization } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import Organizations from "./Organizations";

const acme = organization({
  id: 1,
  name: "Acme",
  industry: "Retail",
  website: "acme.example",
  contact_count: 3,
  open_deal_count: 2,
  open_value: 15000,
});
const globex = organization({ id: 2, name: "Globex", website: "http://globex.example" });

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/organizations" element={<Organizations />} />
      <Route path="/organizations/:id" element={<p>Organization record</p>} />
    </Routes>,
    { route: "/organizations" },
  );
}

test("lists organizations with their counts and open pipeline", async () => {
  mockApi({ "GET /organizations": [acme, globex] });
  renderPage();

  expect(await screen.findByText("2 organizations")).toBeInTheDocument();
  const row = screen.getByRole("row", { name: /Acme/ });
  expect(within(row).getByText("Retail")).toBeInTheDocument();
  expect(within(row).getByText("$15,000")).toBeInTheDocument();
  expect(within(row).getByText("3")).toBeInTheDocument();
  expect(within(row).getByText("2")).toBeInTheDocument();
});

test("website links get https unless they already have a scheme, and open in a new tab", async () => {
  mockApi({ "GET /organizations": [acme, globex] });
  renderPage();

  const bare = await screen.findByRole("link", { name: "acme.example" });
  expect(bare).toHaveAttribute("href", "https://acme.example");
  expect(bare).toHaveAttribute("target", "_blank");
  expect(screen.getByRole("link", { name: "http://globex.example" })).toHaveAttribute("href", "http://globex.example");
});

test("following a website link does not open the organization", async () => {
  mockApi({ "GET /organizations": [acme] });
  renderPage();
  const link = await screen.findByRole("link", { name: "acme.example" });
  link.addEventListener("click", (event) => event.preventDefault());
  await userEvent.click(link);
  expect(screen.queryByText("Organization record")).toBeNull();
});

test("clicking a row opens the organization", async () => {
  mockApi({ "GET /organizations": [acme] });
  renderPage();
  await userEvent.click(await screen.findByText("Retail"));
  expect(screen.getByText("Organization record")).toBeInTheDocument();
});

test("searching asks the server and names the search when nothing matches", async () => {
  mockApi({ "GET /organizations": ({ url }: { url: URL }) => (url.searchParams.get("q") === "zzz" ? [] : [acme]) });
  renderPage();
  await screen.findByText("1 organization");

  await userEvent.type(screen.getByRole("searchbox"), "zzz");

  expect(await screen.findByText('No organizations match "zzz".')).toBeInTheDocument();
  expect(screen.getByText("The companies you deal with")).toBeInTheDocument();
});

test("with no organizations at all, offers to add the first one", async () => {
  mockApi({ "GET /organizations": [] });
  renderPage();

  expect(await screen.findByText("No organizations yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add your first organization" }));
  expect(screen.getByRole("dialog", { name: "New organization" })).toBeInTheDocument();
});

test("New organization and the edit button open the form", async () => {
  mockApi({ "GET /organizations": [acme] });
  renderPage();
  await screen.findByText("1 organization");

  await userEvent.click(screen.getByRole("button", { name: "New organization" }));
  expect(screen.getByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

  await userEvent.click(screen.getByRole("button", { name: "Edit Acme" }));
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Acme");
});

test("deleting asks first, then removes the organization", async () => {
  let orgs = [acme, globex];
  const calls = mockApi({
    "GET /organizations": () => orgs,
    "GET /organizations/1/delete-impact": { contacts: 3, deals: 2 },
    "DELETE /organizations/1": () => {
      orgs = [globex];
      return respond(204);
    },
  });
  renderPage();
  await screen.findByText("2 organizations");

  await userEvent.click(screen.getByRole("button", { name: "Delete Acme" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this organization?" });
  expect(await within(dialog).findByText(/Its 3 contacts and 2 deals will be kept/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
  expect(await screen.findByText("1 organization")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/organizations/1")).toBe(true);
});

test("clicking a column heading sorts the table by it", async () => {
  mockApi({ "GET /organizations": [acme, globex] });
  renderPage();
  await screen.findByText("2 organizations");
  const names = () =>
    within(screen.getByRole("table", { name: "Organizations" }))
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0].textContent);

  expect(names()).toEqual(["Acme", "Globex"]);
  for (const heading of ["Industry", "Website", "Contacts", "Open deals"]) {
    await userEvent.click(screen.getByRole("button", { name: heading }));
  }
  await userEvent.click(screen.getByRole("button", { name: "Open pipeline" }));
  expect(names()).toEqual(["Globex", "Acme"]);
  await userEvent.click(screen.getByRole("button", { name: /Open pipeline/ }));
  expect(names()).toEqual(["Acme", "Globex"]);
});

test("cancelling a delete keeps the organization", async () => {
  const calls = mockApi({
    "GET /organizations": [acme],
    "GET /organizations/1/delete-impact": { contacts: 0, deals: 0 },
  });
  renderPage();
  await screen.findByText("1 organization");
  await userEvent.click(screen.getByRole("button", { name: "Delete Acme" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
});
