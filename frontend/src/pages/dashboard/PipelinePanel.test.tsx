import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { dashboardData } from "../../test/factories";
import { renderWithProviders } from "../../test/render";
import { PipelinePanel } from "./PipelinePanel";

test("shows each stage's figures and the won total, and links to the board", () => {
  renderWithProviders(<PipelinePanel data={dashboardData()} onAdd={() => {}} />);

  const negotiation = screen.getByTestId("stage-negotiation");
  expect(within(negotiation).getByText("$20,000")).toBeInTheDocument();
  expect(within(negotiation).getByText(/2 deals/)).toBeInTheDocument();
  expect(within(negotiation).getByText("$14,000")).toBeInTheDocument();
  expect(within(screen.getByTestId("stage-proposal")).getByText(/0 deals/)).toBeInTheDocument();

  const won = screen.getByTestId("stage-won");
  expect(within(won).getByText("$120,000")).toBeInTheDocument();
  expect(within(won).getByText("deals")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open the board" })).toHaveAttribute("href", "/pipeline");
});

test("the split bar shows a share for each stage that has value, leaving small ones unlabelled", () => {
  const data = dashboardData({
    stages: [
      { stage: "new", value: 97000, count: 3, expected: 0 },
      { stage: "qualified", value: 1000, count: 1, expected: 0 },
      { stage: "proposal", value: 0, count: 0, expected: 0 },
      { stage: "negotiation", value: 2000, count: 1, expected: 0 },
    ],
  });
  renderWithProviders(<PipelinePanel data={data} onAdd={() => {}} />);

  const bar = screen.getByRole("img", { name: "Open pipeline by stage" });
  expect(bar).toHaveTextContent("97%");
  expect(bar.children).toHaveLength(3);
  expect(bar.querySelector('[title="Qualified: $1,000 (1%)"]')).not.toBeNull();
});

test("counts a single won deal in the singular", () => {
  const data = dashboardData({ revenue_12m: { value: 5000, count: 1 } });
  renderWithProviders(<PipelinePanel data={data} onAdd={() => {}} />);
  expect(within(screen.getByTestId("stage-won")).getByText("deal")).toBeInTheDocument();
});

test("with no open value, offers a new deal instead of the bar", async () => {
  const onAdd = vi.fn();
  const data = dashboardData({
    stages: dashboardData().stages.map((s) => ({ ...s, value: 0, count: 0, expected: 0 })),
  });
  renderWithProviders(<PipelinePanel data={data} onAdd={onAdd} />);

  expect(screen.queryByTestId("split-bar")).toBeNull();
  expect(screen.getByText("No open deals yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(onAdd).toHaveBeenCalledTimes(1);
});
