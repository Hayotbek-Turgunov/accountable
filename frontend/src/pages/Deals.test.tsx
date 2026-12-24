import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { contact, deal } from "../test/factories";
import { organization } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import Deals from "./Deals";

const renewal = deal("proposal", 8000, 0, {
  id: 1,
  name: "Renewal",
  organization_id: 5,
  organization_name: "Acme",
  contact_id: 9,
  contact_name: "Ada Lovelace",
  close_date: "2027-01-15",
  late: true,
});
const upsell = deal("new", 2000, 1, {
  id: 2,
  name: "Upsell",
  organization_id: null,
  organization_name: null,
  close_date: "2027-03-01",
});

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/deals" element={<Deals />} />
      <Route path="/deals/:id" element={<p>Deal record</p>} />
      <Route path="/organizations/:id" element={<p>Organization record</p>} />
      <Route path="/contacts/:id" element={<p>Contact record</p>} />
    </Routes>,
    { route: "/deals" },
  );
}

test("lists deals with their figures, and counts how many are late", async () => {
  mockApi({ "GET /deals": [renewal, upsell] });
  renderPage();

  expect(await screen.findByText("2 deals · 1 late")).toBeInTheDocument();
  const row = screen.getByRole("row", { name: /Renewal/ });
  expect(within(row).getByText("$8,000")).toBeInTheDocument();
  expect(within(row).getByText("40%")).toBeInTheDocument();
  expect(within(row).getByText("15 Jan 2027")).toBeInTheDocument();
  expect(within(row).getByText("Late")).toBeInTheDocument();
  expect(within(row).getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/5");
  expect(within(row).getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/9");
  expect(within(screen.getByRole("row", { name: /Upsell/ })).getByText("No organization")).toBeInTheDocument();
});

test("the count has no late part when nothing is late", async () => {
  mockApi({ "GET /deals": [upsell] });
  renderPage();
  expect(await screen.findByText("1 deal")).toBeInTheDocument();
});

test("searching asks the server and names the search when nothing matches", async () => {
  mockApi({ "GET /deals": ({ url }: { url: URL }) => (url.searchParams.get("q") === "zzz" ? [] : [renewal]) });
  renderPage();
  await screen.findByText("1 deal · 1 late");

  await userEvent.type(screen.getByRole("searchbox"), "zzz");

  expect(await screen.findByText('No deals match "zzz".')).toBeInTheDocument();
  expect(screen.getByText("Your potential sales")).toBeInTheDocument();
});

test("with no deals at all, offers to add the first one", async () => {
  mockApi({ "GET /deals": [], "GET /organizations": [organization({ id: 1, name: "Acme" })], "GET /contacts": [] });
  renderPage();

  expect(await screen.findByText("No deals yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add your first deal" }));
  expect(screen.getByRole("dialog", { name: "New deal" })).toBeInTheDocument();
});

test("New deal and the edit button open the form", async () => {
  mockApi({
    "GET /deals": [renewal],
    "GET /organizations": [],
    "GET /contacts": [contact({ id: 9, name: "Ada Lovelace", organization_id: 5 })],
  });
  renderPage();
  await screen.findByText("1 deal · 1 late");

  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(screen.getByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Edit Renewal" }));
  expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Renewal");
});

test("clicking a row opens the deal", async () => {
  mockApi({ "GET /deals": [upsell] });
  renderPage();
  await userEvent.click(await screen.findByText("Upsell"));
  expect(screen.getByText("Deal record")).toBeInTheDocument();
});

test("the organization and contact links go to those records", async () => {
  mockApi({ "GET /deals": [renewal] });
  renderPage();
  await userEvent.click(await screen.findByRole("link", { name: "Acme" }));
  expect(screen.getByText("Organization record")).toBeInTheDocument();
});

test("the contact link goes to the contact", async () => {
  mockApi({ "GET /deals": [renewal] });
  renderPage();
  await userEvent.click(await screen.findByRole("link", { name: "Ada Lovelace" }));
  expect(screen.getByText("Contact record")).toBeInTheDocument();
});

test("deleting asks first, then removes the deal", async () => {
  let deals = [renewal, upsell];
  const calls = mockApi({
    "GET /deals": () => deals,
    "GET /deals/1/delete-impact": { activities: 3 },
    "DELETE /deals/1": () => {
      deals = [upsell];
      return respond(204);
    },
  });
  renderPage();
  await screen.findByText("2 deals · 1 late");

  await userEvent.click(screen.getByRole("button", { name: "Delete Renewal" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this deal?" });
  expect(await within(dialog).findByText(/Its 3 activities will be deleted/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  expect(await screen.findByText("1 deal")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/deals/1")).toBe(true);
});

test("clicking a column heading sorts the table by it", async () => {
  mockApi({ "GET /deals": [renewal, upsell] });
  renderPage();
  await screen.findByText("2 deals · 1 late");
  const names = () =>
    within(screen.getByRole("table", { name: "Deals" }))
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0].textContent);

  expect(names()).toEqual(["Renewal", "Upsell"]); // by close date
  for (const heading of ["Name", "Organization", "Main contact", "Stage", "Value", "Probability", "Expected"]) {
    await userEvent.click(screen.getByRole("button", { name: heading }));
  }
  await userEvent.click(screen.getByRole("button", { name: "Value" }));
  expect(names()).toEqual(["Upsell", "Renewal"]); // $2,000 then $8,000
  await userEvent.click(screen.getByRole("button", { name: /Value/ }));
  expect(names()).toEqual(["Renewal", "Upsell"]);
});

test("cancelling a delete keeps the deal", async () => {
  const calls = mockApi({ "GET /deals": [renewal], "GET /deals/1/delete-impact": { activities: 0 } });
  renderPage();
  await screen.findByText("1 deal · 1 late");
  await userEvent.click(screen.getByRole("button", { name: "Delete Renewal" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
});
