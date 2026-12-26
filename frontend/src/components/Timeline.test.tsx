import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { activity } from "../test/factories";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { FollowUpChip, RecordLink, Timeline } from "./Timeline";

const lists = { "GET /deals": [], "GET /contacts": [] };

test("an empty timeline says so", () => {
  renderWithProviders(<Timeline items={[]} />);
  expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
});

test("an empty timeline can say something else", () => {
  renderWithProviders(<Timeline items={[]} emptyText="No history." />);
  expect(screen.getByText("No history.")).toBeInTheDocument();
});

test("each entry shows its type, description, time and the record it belongs to", () => {
  const items = [
    activity({ id: 1, type: "call", description: "Rang Ada" }),
    activity({
      id: 2,
      type: "stage_change",
      description: "Moved to Proposal",
      locked: true,
      record: { kind: "deal", id: 9, name: "Big deal" },
      contact_id: null,
      deal_id: 9,
    }),
  ];
  renderWithProviders(<Timeline items={items} />);
  const list = screen.getByRole("list", { name: "Timeline" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByText("Rang Ada")).toBeInTheDocument();
  expect(screen.getAllByText("20 Dec 2026, 10:00")).toHaveLength(2);
  expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/contacts/1");
  expect(screen.getByRole("link", { name: "Big deal" })).toHaveAttribute("href", "/deals/9");
  expect(screen.getByText("Stage change")).toBeInTheDocument();
});

test("the record's own entries don't repeat its name", () => {
  const items = [activity({ id: 1, description: "Here" })];
  renderWithProviders(<Timeline items={items} current={{ kind: "contact", id: 1 }} />);
  expect(screen.queryByRole("link", { name: "Ada Lovelace" })).not.toBeInTheDocument();
});

test("entries from another record are still labelled", () => {
  renderWithProviders(<Timeline items={[activity({ id: 1 })]} current={{ kind: "deal", id: 1 }} />);
  expect(screen.getByRole("link", { name: "Ada Lovelace" })).toBeInTheDocument();
  renderWithProviders(<Timeline items={[activity({ id: 2 })]} current={{ kind: "contact", id: 99 }} />);
  expect(screen.getAllByRole("link", { name: "Ada Lovelace" })).toHaveLength(2);
});

test("system entries can't be edited or deleted", () => {
  renderWithProviders(
    <Timeline items={[activity({ id: 1, type: "stage_change", locked: true, description: "Moved" })]} />,
  );
  expect(screen.queryByRole("button", { name: /Edit activity/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Delete activity/ })).not.toBeInTheDocument();
});

test("follow-up chips by state", () => {
  const states = [
    ["overdue", "Overdue · 19 Dec 2026"],
    ["upcoming", "Upcoming · 29 Dec 2026"],
    ["done", "Done · 29 Dec 2026"],
    ["later", "Follow up 29 Dec 2026"],
  ] as const;
  for (const [state, text] of states) {
    const date = state === "overdue" ? "2026-12-19" : "2026-12-29";
    const { unmount } = renderWithProviders(
      <FollowUpChip activity={activity({ follow_up_date: date, follow_up_state: state })} />,
    );
    expect(screen.getByText(new RegExp(text.replace(" 2026", "(?: 2026)?")))).toBeInTheDocument();
    unmount();
  }
});

test("no chip without a follow-up date", () => {
  const { container } = renderWithProviders(<FollowUpChip activity={activity()} />);
  expect(container.querySelector(".chip")).toBeNull();
});

test("a record link goes to the deal or the contact", () => {
  renderWithProviders(
    <>
      <RecordLink activity={activity({ record: { kind: "deal", id: 4, name: "D" } })} />
      <RecordLink activity={activity({ record: { kind: "contact", id: 5, name: "C" } })} />
    </>,
  );
  expect(screen.getByRole("link", { name: "D" })).toHaveAttribute("href", "/deals/4");
  expect(screen.getByRole("link", { name: "C" })).toHaveAttribute("href", "/contacts/5");
});

test("marking a follow-up done saves it and confirms", async () => {
  const calls = mockApi({ ...lists, "PATCH /activities/1": { id: 1 } });
  const item = activity({ id: 1, description: "Call back", follow_up_date: "2026-12-29", follow_up_state: "upcoming" });
  renderWithProviders(<Timeline items={[item]} />);
  await userEvent.click(screen.getByRole("button", { name: "Mark done: Call back" }));
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "PATCH")).toMatchObject({ path: "/activities/1", body: { done: true } });
});

test("a failed mark-done shows the error", async () => {
  mockApi({ ...lists, "PATCH /activities/1": respond(500, { detail: "Nope" }) });
  const item = activity({ id: 1, description: "Call back", follow_up_date: "2026-12-29", follow_up_state: "upcoming" });
  renderWithProviders(<Timeline items={[item]} />);
  await userEvent.click(screen.getByRole("button", { name: "Mark done: Call back" }));
  expect(await screen.findByText("Nope")).toBeInTheDocument();
});

test("no mark-done button for a finished follow-up or an entry without one", () => {
  const items = [
    activity({ id: 1, description: "Finished", follow_up_date: "2026-12-29", done: true, follow_up_state: "done" }),
    activity({ id: 2, description: "No follow-up" }),
  ];
  renderWithProviders(<Timeline items={items} />);
  expect(screen.queryByRole("button", { name: /Mark done/ })).not.toBeInTheDocument();
});

test("edit opens the form for that activity and closes again", async () => {
  mockApi(lists);
  renderWithProviders(<Timeline items={[activity({ id: 1, description: "Sent quote" })]} />);
  await userEvent.click(screen.getByRole("button", { name: "Edit activity: Sent quote" }));
  const dialog = screen.getByRole("dialog", { name: "Edit activity" });
  expect(within(dialog).getByLabelText("Description")).toHaveValue("Sent quote");
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("delete asks first, then removes the activity", async () => {
  const calls = mockApi({ ...lists, "DELETE /activities/1": respond(204) });
  renderWithProviders(<Timeline items={[activity({ id: 1, description: "Sent quote" })]} />);
  await userEvent.click(screen.getByRole("button", { name: "Delete activity: Sent quote" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this activity?" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/activities/1")).toBe(true);
  expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
});

test("cancelling a delete keeps the activity", async () => {
  const calls = mockApi(lists);
  renderWithProviders(<Timeline items={[activity({ id: 1, description: "Sent quote" })]} />);
  await userEvent.click(screen.getByRole("button", { name: "Delete activity: Sent quote" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
});

test("a failed delete shows the error and leaves the dialog open", async () => {
  mockApi({ ...lists, "DELETE /activities/1": respond(500, { detail: "Cannot delete" }) });
  renderWithProviders(<Timeline items={[activity({ id: 1, description: "Sent quote" })]} />);
  await userEvent.click(screen.getByRole("button", { name: "Delete activity: Sent quote" }));
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Cannot delete")).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("each entry shows who it is by, before the time, and nothing when it has no author", () => {
  const items = [
    activity({ id: 1, description: "By Grace", created_by: { id: "u-1", name: "Grace Hopper" } }),
    activity({ id: 2, description: "By nobody", created_by: null }),
  ];
  renderWithProviders(<Timeline items={items} />);
  const [withAuthor, withoutAuthor] = screen.getAllByRole("listitem");
  const meta = within(withAuthor).getByText("Grace Hopper", { selector: ".meta span" });
  expect(meta.nextElementSibling).toHaveTextContent("20 Dec 2026, 10:00");
  expect(withoutAuthor.querySelector(".meta")?.firstElementChild).toHaveTextContent("20 Dec 2026, 10:00");
  expect(within(withoutAuthor).queryByText("Grace Hopper")).not.toBeInTheDocument();
});
