import { screen, waitFor } from "@testing-library/react";
import { resetTimeZone, setTimeZone } from "../lib/clock";
import userEvent from "@testing-library/user-event";
import { activity, contact, deal } from "../test/factories";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { ActivityForm } from "./ActivityForm";

const bigDeal = deal("new", 1000, 0, { id: 7, name: "Big deal" });
const ada = contact({ id: 3, name: "Ada Lovelace", organization_name: "Acme" });
const bob = contact({ id: 4, name: "Bob Solo" });

const lists = { "GET /deals": [bigDeal], "GET /contacts": [ada, bob] };

test("asks which record when none is given, and lists deals and contacts", async () => {
  mockApi(lists);
  renderWithProviders(<ActivityForm onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  expect(await screen.findByRole("option", { name: "Big deal" })).toBeInTheDocument();
  expect(await screen.findByRole("option", { name: "Ada Lovelace, Acme" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Bob Solo" })).toBeInTheDocument();
});

test("won't save without a description or a record, and says so", async () => {
  const calls = mockApi(lists);
  renderWithProviders(<ActivityForm onClose={() => {}} />);
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(screen.getByText("Enter a description")).toBeInTheDocument();
  expect(screen.getByText("Choose a contact or deal", { selector: ".field-error" })).toBeInTheDocument();
  expect(calls.some((c) => c.method === "POST")).toBe(false);
});

test("logs a call on a chosen deal", async () => {
  const calls = mockApi({ ...lists, "POST /activities": { id: 1 } });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm onClose={onClose} />);
  await screen.findByRole("option", { name: "Big deal" });
  await userEvent.selectOptions(screen.getByLabelText("For"), "Big deal");
  await userEvent.click(screen.getByRole("button", { name: "Call" }));
  expect(screen.getByRole("button", { name: "Call" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Note" })).toHaveAttribute("aria-pressed", "false");
  await userEvent.type(screen.getByLabelText("Description"), "Spoke about renewal");
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  const post = calls.find((c) => c.method === "POST")!;
  expect(post.path).toBe("/activities");
  expect(post.body).toMatchObject({
    type: "call",
    description: "Spoke about renewal",
    deal_id: 7,
    follow_up_date: null,
    done: false,
  });
  expect(post.body).not.toHaveProperty("contact_id");
  expect((post.body as { occurred_at: string }).occurred_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:00$/);
  expect(await screen.findByText("Activity logged")).toBeInTheDocument();
});

test("logs on a chosen contact", async () => {
  const calls = mockApi({ ...lists, "POST /activities": { id: 1 } });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm onClose={onClose} />);
  await screen.findByRole("option", { name: "Bob Solo" });
  await userEvent.selectOptions(screen.getByLabelText("For"), "Bob Solo");
  await userEvent.type(screen.getByLabelText("Description"), "Hello");
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ contact_id: 4, type: "note" });
});

test("on a given contact it doesn't ask which record", async () => {
  const calls = mockApi({ ...lists, "POST /activities": { id: 1 } });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm contactId={3} onClose={onClose} />);
  expect(screen.queryByLabelText("For")).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Description"), "Intro email");
  await userEvent.click(screen.getByRole("button", { name: "Email" }));
  await userEvent.type(screen.getByLabelText(/Follow-up date/), "2027-01-15");
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({
    type: "email",
    contact_id: 3,
    follow_up_date: "2027-01-15",
    done: false,
  });
  expect(screen.queryByLabelText("Done")).not.toBeInTheDocument();
});

test("on a given deal it logs against that deal", async () => {
  const calls = mockApi({ ...lists, "POST /activities": { id: 1 } });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm dealId={7} onClose={onClose} />);
  await userEvent.type(screen.getByLabelText("Description"), "Sent quote");
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ deal_id: 7 });
});

test("editing fills in the activity and saves changes with a PATCH, including Done", async () => {
  const existing = activity({
    id: 55,
    type: "email",
    description: "Sent proposal",
    occurred_at: "2026-12-20T10:30:00",
    follow_up_date: "2026-12-30",
    done: false,
  });
  const calls = mockApi({ ...lists, "PATCH /activities/55": { id: 55 } });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm activity={existing} onClose={onClose} />);

  expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
  expect(screen.queryByLabelText("For")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Email" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByLabelText("Description")).toHaveValue("Sent proposal");
  expect(screen.getByLabelText("When")).toHaveValue("2026-12-20T10:30");
  expect(screen.getByLabelText(/Follow-up date/)).toHaveValue("2026-12-30");

  await userEvent.click(screen.getByLabelText("Done"));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({
    type: "email",
    description: "Sent proposal",
    occurred_at: "2026-12-20T10:30:00",
    follow_up_date: "2026-12-30",
    done: true,
  });
  expect(await screen.findByText("Activity saved")).toBeInTheDocument();
});

test("clearing the follow-up date clears Done and hides the checkbox", async () => {
  const existing = activity({ id: 56, follow_up_date: "2026-12-30", done: true, description: "Call back" });
  const calls = mockApi({ ...lists, "PATCH /activities/56": { id: 56 } });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm activity={existing} onClose={onClose} />);
  expect(screen.getByLabelText("Done")).toBeChecked();
  await userEvent.clear(screen.getByLabelText(/Follow-up date/));
  expect(screen.queryByLabelText("Done")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "PATCH")!.body).toMatchObject({ follow_up_date: null, done: false });
});

test("an empty When is sent as null", async () => {
  const calls = mockApi({ ...lists, "POST /activities": { id: 1 } });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm contactId={3} onClose={onClose} />);
  await userEvent.type(screen.getByLabelText("Description"), "x");
  await userEvent.clear(screen.getByLabelText("When"));
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ occurred_at: null });
});

test("a stage change opened for editing falls back to a note", () => {
  mockApi(lists);
  renderWithProviders(
    <ActivityForm activity={activity({ type: "stage_change", description: "Moved to won" })} onClose={() => {}} />,
  );
  expect(screen.getByRole("button", { name: "Note" })).toHaveAttribute("aria-pressed", "true");
});

test("field errors from the server appear beside the field and keep the form open", async () => {
  mockApi({
    ...lists,
    "POST /activities": respond(422, { detail: "Invalid", errors: { follow_up_date: "Pick a date after the event" } }),
  });
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm contactId={3} onClose={onClose} />);
  await userEvent.type(screen.getByLabelText("Description"), "x");
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(await screen.findByText("Pick a date after the event")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});

test("a server failure without field errors shows a message for the whole form", async () => {
  mockApi({ ...lists, "POST /activities": respond(500, { detail: "Server on fire" }) });
  renderWithProviders(<ActivityForm contactId={3} onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Description"), "x");
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(await screen.findByText("Server on fire")).toBeInTheDocument();
});

test("cancel closes without saving", async () => {
  const calls = mockApi(lists);
  const onClose = vi.fn();
  renderWithProviders(<ActivityForm contactId={3} onClose={onClose} />);
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
  expect(calls.some((c) => c.method === "POST")).toBe(false);
});

describe("the default time", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    setTimeZone("America/New_York");
  });
  afterEach(() => {
    vi.useRealTimers();
    resetTimeZone();
  });

  test("a new activity starts at the team's time, not the computer's", () => {
    // 22:30 on 23 Dec in New York, already 24 Dec in UTC.
    vi.setSystemTime(new Date("2026-12-24T03:30:00Z"));
    mockApi(lists);
    renderWithProviders(<ActivityForm contactId={3} onClose={() => {}} />);
    expect(screen.getByLabelText("When")).toHaveValue("2026-12-23T22:30");
  });

  test("an existing activity keeps its own time", () => {
    vi.setSystemTime(new Date("2026-12-24T03:30:00Z"));
    mockApi(lists);
    renderWithProviders(
      <ActivityForm activity={activity({ occurred_at: "2026-12-20T10:30:00" })} onClose={() => {}} />,
    );
    expect(screen.getByLabelText("When")).toHaveValue("2026-12-20T10:30");
  });
});
