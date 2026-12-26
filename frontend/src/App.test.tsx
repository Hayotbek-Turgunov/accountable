import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import App from "./App";
import { dashboardData, deal } from "./test/factories";
import { mockApi, renderWithProviders } from "./test/render";

vi.mock("recharts", () => import("./test/rechartsStub"));
vi.mock("./components/search/GlobalSearch", () => ({
  GlobalSearch: () => <input aria-label="Search records" />,
}));
vi.mock("./components/UserMenu", () => ({
  UserMenu: () => <button type="button">Account</button>,
}));

afterEach(() => vi.unstubAllGlobals());

const api = () =>
  mockApi({
    "GET /dashboard": dashboardData(),
    "GET /organizations": [],
    "GET /contacts": [],
    "GET /deals": [deal("new", 1000, 0, { name: "Kite" })],
  });

test("the rail links to every section", () => {
  api();
  renderWithProviders(<App />);
  for (const name of ["Dashboard", "Orgs", "Contacts", "Deals", "Pipeline"]) {
    expect(screen.getByRole("link", { name })).toBeInTheDocument();
  }
});

test("the top bar sits above the page on every route", async () => {
  api();
  renderWithProviders(<App />, { route: "/deals" });
  const search = screen.getByRole("textbox", { name: "Search records" });
  const heading = await screen.findByRole("heading", { name: "Deals", level: 1 });
  expect(search.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole("main")).toContainElement(search);
});

test("the dashboard is the home page", async () => {
  api();
  renderWithProviders(<App />);
  expect(await screen.findByRole("heading", { name: "Sales at a glance" })).toBeInTheDocument();
});

test.each([
  ["/organizations", "Organizations"],
  ["/contacts", "Contacts"],
  ["/deals", "Deals"],
  ["/pipeline", "Pipeline"],
])("%s shows its page", async (route, title) => {
  api();
  renderWithProviders(<App />, { route });
  expect(await screen.findByRole("heading", { name: title, level: 1 })).toBeInTheDocument();
});

test("an address with nothing behind it shows the not found page, with a way back", async () => {
  api();
  renderWithProviders(<App />, { route: "/nowhere" });
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();

  await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
  expect(await screen.findByRole("heading", { name: "Sales at a glance" })).toBeInTheDocument();
});
