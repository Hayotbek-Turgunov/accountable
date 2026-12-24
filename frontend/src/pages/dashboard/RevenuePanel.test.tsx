import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { dashboardData } from "../../test/factories";
import { renderWithProviders } from "../../test/render";
import { RevenuePanel } from "./RevenuePanel";

// Recharts draws nothing under jsdom, which has no layout. The stand-in keeps what the panel hands
// the chart visible: the points, the axis labels, and the tooltip it would show for each point.
vi.mock("recharts", () => import("../../test/rechartsStub"));

test("shows the headline figures and the stats", () => {
  renderWithProviders(<RevenuePanel data={dashboardData()} onAdd={() => {}} />);

  expect(screen.getByTestId("revenue-12m")).toHaveTextContent("$120,000");
  expect(screen.getByText("3 deals")).toBeInTheDocument();
  expect(screen.getByText("won since December")).toBeInTheDocument();
  expect(screen.getByTestId("open-pipeline")).toHaveTextContent("$50,000");
  expect(screen.getByText("4 open deals")).toBeInTheDocument();
  expect(screen.getByTestId("expected-revenue")).toHaveTextContent("$21,000");
  expect(screen.getByTestId("won-this-month")).toHaveTextContent("$15,000");
  expect(screen.getByTestId("win-rate")).toHaveTextContent("60%");
  expect(screen.getByText("3 won, 2 lost")).toBeInTheDocument();
  expect(screen.getByTestId("revenue-chart")).toBeInTheDocument();
});

test("says there is no win rate yet when nothing has been decided, and has no month to count from", () => {
  const data = dashboardData({
    win_rate: { rate: null, won: 0, lost: 0 },
    revenue_12m: { value: 0, count: 0 },
    months: [{ month: "2026-12-01", label: "Dec", revenue: 0, deals: 0 }],
  });
  renderWithProviders(<RevenuePanel data={data} onAdd={() => {}} />);

  expect(screen.getByTestId("win-rate")).toHaveTextContent("No data");
  expect(screen.getByText("0 deals")).toBeInTheDocument();
  expect(screen.queryByText(/won since/)).toBeNull();
});

test("the period buttons switch between 12 and 6 months", async () => {
  renderWithProviders(<RevenuePanel data={dashboardData()} onAdd={() => {}} />);

  const twelve = screen.getByRole("button", { name: "12 months" });
  const six = screen.getByRole("button", { name: "6 months" });
  expect(twelve).toHaveAttribute("aria-pressed", "true");
  expect(six).toHaveAttribute("aria-pressed", "false");

  await userEvent.click(six);
  expect(six).toHaveAttribute("aria-pressed", "true");
  expect(twelve).toHaveAttribute("aria-pressed", "false");
});

test("with no deals, shows an empty state in place of the chart", async () => {
  const onAdd = vi.fn();
  const data = dashboardData({ counts: { organizations: 1, contacts: 0, deals: 0 } });
  renderWithProviders(<RevenuePanel data={data} onAdd={onAdd} />);

  expect(screen.queryByTestId("revenue-chart")).toBeNull();
  expect(screen.getByText("No deals yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(onAdd).toHaveBeenCalledTimes(1);
});

test("charts the past months and the forecast, and the period buttons trim the past", async () => {
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}-01`,
    label: `M${i + 1}`,
    revenue: i * 1000,
    deals: i % 3,
  }));
  const data = dashboardData({ months, forecast: [{ month: "2027-01-01", label: "Jan", expected: 9000 }] });
  renderWithProviders(<RevenuePanel data={data} onAdd={() => {}} />);

  expect(screen.getByTestId("chart-rows").textContent?.split(",")).toHaveLength(13);
  expect(screen.getByTestId("x-labels")).toHaveTextContent(/^M1,M2.*M12,Jan$/);

  await userEvent.click(screen.getByRole("button", { name: "6 months" }));
  expect(screen.getByTestId("chart-rows").textContent?.split(",")).toEqual([
    "2026-07-01",
    "2026-08-01",
    "2026-09-01",
    "2026-10-01",
    "2026-11-01",
    "2026-12-01",
    "2027-01-01",
  ]);
});

test("the money axis uses short figures", () => {
  renderWithProviders(<RevenuePanel data={dashboardData()} onAdd={() => {}} />);
  expect(screen.getByTestId("y-labels")).toHaveTextContent("$0,$1.5k,$2M");
});

test("the tooltip for a past month gives revenue, deals and what is still expected", () => {
  renderWithProviders(<RevenuePanel data={dashboardData()} onAdd={() => {}} />);

  const december = within(screen.getByTestId("tooltip-2026-12-01"));
  expect(december.getByText("December 2026")).toBeInTheDocument();
  expect(december.getByText("$15,000")).toBeInTheDocument();
  expect(december.getByText("Still expected")).toBeInTheDocument();
  expect(december.getByText("$4,000")).toBeInTheDocument();

  const november = within(screen.getByTestId("tooltip-2026-11-01"));
  expect(november.getByText("Revenue won")).toBeInTheDocument();
  expect(november.queryByText("Still expected")).toBeNull();
});

test("the tooltip for a forecast month gives the expected revenue only", () => {
  renderWithProviders(<RevenuePanel data={dashboardData()} onAdd={() => {}} />);

  const january = within(screen.getByTestId("tooltip-2027-01-01"));
  expect(january.getByText("January 2027")).toBeInTheDocument();
  expect(january.getByText("Expected revenue")).toBeInTheDocument();
  expect(january.getByText("$9,000")).toBeInTheDocument();
  expect(january.queryByText("Revenue won")).toBeNull();
});

test("the tooltip shows nothing when no month is hovered", () => {
  renderWithProviders(<RevenuePanel data={dashboardData()} onAdd={() => {}} />);
  expect(screen.getByTestId("tooltip-inactive")).toBeEmptyDOMElement();
});

test("with no past months, only the forecast is charted", () => {
  renderWithProviders(<RevenuePanel data={dashboardData({ months: [] })} onAdd={() => {}} />);
  expect(screen.getByTestId("chart-rows")).toHaveTextContent("2027-01-01");
});
