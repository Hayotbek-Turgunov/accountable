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

test("shows who each entry is by, and nothing for an entry with no author", () => {
  const record = { kind: "deal" as const, id: 1, name: "Big deal" };
  const recent = [
    activity({ description: "By Ada", record, created_by: { id: "u-1", name: "Grace Hopper" } }),
    activity({ description: "By nobody", record, created_by: null }),
  ];
  renderWithProviders(<RecentActivity data={dashboardData({ recent })} onLog={() => {}} />);
  const [withAuthor, withoutAuthor] = screen.getAllByRole("listitem");
  expect(withAuthor).toHaveTextContent("Big deal · Grace Hopper · ");
  expect(withoutAuthor).not.toHaveTextContent("Grace Hopper");
  expect(withoutAuthor).toHaveTextContent(/Big deal · \S/);
  expect(withoutAuthor).not.toHaveTextContent("Big deal · ·");
});
