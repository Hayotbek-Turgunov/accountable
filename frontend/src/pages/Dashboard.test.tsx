import { screen, waitFor, within } from "@testing-library/react";
import { resetTimeZone, setTimeZone } from "../lib/clock";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import { activity, dashboardData } from "../test/factories";
import { mockApi, renderWithProviders, respond } from "../test/render";
import Dashboard from "./Dashboard";

vi.mock("recharts", () => import("../test/rechartsStub"));

afterEach(() => vi.unstubAllGlobals());

const lists = { "GET /contacts": [], "GET /deals": [], "GET /organizations": [] };

test("shows the date and every panel once the figures arrive", async () => {
  mockApi({
    "GET /dashboard": dashboardData({
      follow_ups: {
        overdue: [],
        upcoming: [activity({ description: "Call back", follow_up_date: "2026-12-30", follow_up_state: "upcoming" })],
      },
      recent: [activity({ description: "Sent the proposal" })],
    }),
  });
  renderWithProviders(<Dashboard />);

  expect(screen.getByText("Loading...")).toBeInTheDocument();
  await screen.findByRole("region", { name: "Revenue" });
  expect(screen.getByText("Thursday 24 December 2026")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Sales at a glance" })).toBeInTheDocument();
  for (const name of ["Revenue", "Pipeline", "Follow-ups", "Recent activity"]) {
    expect(screen.getByRole("region", { name })).toBeInTheDocument();
  }
  expect(screen.getByText("Sent the proposal")).toBeInTheDocument();
  expect(screen.queryByText("Accountable is empty")).toBeNull();
});

test("shows the server's message when the figures can't be loaded", async () => {
  mockApi({ "GET /dashboard": respond(500, { detail: "The database is locked" }) });
  renderWithProviders(<Dashboard />);
  expect(await screen.findByText("The database is locked")).toBeInTheDocument();
});

test("an empty CRM says so, links to organizations and hides Log activity", async () => {
  const empty = dashboardData({ counts: { organizations: 0, contacts: 0, deals: 0 } });
  mockApi({ "GET /dashboard": empty });
  renderWithProviders(<Dashboard />);

  expect(await screen.findByText("Accountable is empty")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Add your first organization" })).toHaveAttribute("href", "/organizations");
  // Each empty panel still offers Log activity, but the header does not.
  const header = screen.getByRole("heading", { name: "Sales at a glance" }).closest("header") ?? document.body;
  expect(within(header).queryByRole("button", { name: "Log activity" })).toBeNull();
  expect(within(header).getByRole("button", { name: "New deal" })).toBeInTheDocument();
});

test("New deal opens the deal form, and Escape closes it", async () => {
  mockApi({ "GET /dashboard": dashboardData(), ...lists });
  renderWithProviders(<Dashboard />);
  await screen.findByRole("region", { name: "Revenue" });

  await userEvent.click(screen.getAllByRole("button", { name: "New deal" })[0]);
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();

  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("Log activity opens the activity form, and the close button closes it", async () => {
  mockApi({ "GET /dashboard": dashboardData(), ...lists });
  renderWithProviders(<Dashboard />);
  await screen.findByRole("region", { name: "Revenue" });

  await userEvent.click(screen.getAllByRole("button", { name: "Log activity" })[0]);
  const dialog = await screen.findByRole("dialog", { name: "Log activity" });

  await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("the empty panels offer Log activity and New deal too", async () => {
  mockApi({
    "GET /dashboard": dashboardData({ counts: { organizations: 1, contacts: 0, deals: 0 }, stages: [] }),
    ...lists,
  });
  renderWithProviders(<Dashboard />);
  await screen.findByRole("region", { name: "Revenue" });

  const followUps = screen.getByRole("region", { name: "Follow-ups" });
  await userEvent.click(within(followUps).getByRole("button", { name: "Log activity" }));
  expect(await screen.findByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  const recent = screen.getByRole("region", { name: "Recent activity" });
  await userEvent.click(within(recent).getByRole("button", { name: "Log activity" }));
  expect(await screen.findByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  const revenue = screen.getByRole("region", { name: "Revenue" });
  await userEvent.click(within(revenue).getByRole("button", { name: "New deal" }));
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  const pipeline = screen.getByRole("region", { name: "Pipeline" });
  await userEvent.click(within(pipeline).getByRole("button", { name: "New deal" }));
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
});

test("until the figures arrive, the heading date is the team's today, then the server's", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    setTimeZone("America/New_York");
    // 22:30 on 23 Dec in New York, already 24 Dec in UTC.
    vi.setSystemTime(new Date("2026-12-24T03:30:00Z"));
    mockApi({ "GET /dashboard": dashboardData({ today: "2026-12-23" }) });
    renderWithProviders(<Dashboard />);
    expect(screen.getByText("Wednesday 23 December 2026")).toBeInTheDocument();
    await screen.findByRole("region", { name: "Revenue" });
    expect(screen.getByText("Wednesday 23 December 2026")).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
    resetTimeZone();
  }
});
