import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { activity, dashboardData } from "../../test/factories";
import { renderWithProviders } from "../../test/render";
import { RecentActivity } from "./RecentActivity";

test("shows an empty state that offers to log an activity", async () => {
  const onLog = vi.fn();
  renderWithProviders(<RecentActivity data={dashboardData()} onLog={onLog} />);
  expect(screen.getByText("No activity yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(onLog).toHaveBeenCalledTimes(1);
});

test("lists recent activity in two columns of five, each linking to its record", () => {
  const recent = Array.from({ length: 7 }, (_, i) =>
    activity({
      description: `Entry ${i + 1}`,
      record: i === 1 ? { kind: "contact", id: 9, name: "Ada Lovelace" } : { kind: "deal", id: 1, name: "Big deal" },
    }),
  );
  renderWithProviders(<RecentActivity data={dashboardData({ recent })} onLog={() => {}} />);

  const lists = screen.getAllByRole("list");
  expect(lists).toHaveLength(2);
  expect(within(lists[0]).getAllByRole("listitem")).toHaveLength(5);
  expect(within(lists[1]).getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByText("Entry 7")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/9");
  expect(screen.getAllByRole("link", { name: "Big deal" })[0]).toHaveAttribute("href", "/deals/1");
});
