import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { ConfirmDelete, DeleteRecord, impactText } from "./ConfirmDelete";

test("wording for each record type", () => {
  expect(impactText("organizations", { contacts: 4, deals: 3 })).toBe(
    "Its 4 contacts and 3 deals will be kept, no longer linked to an organization.",
  );
  expect(impactText("organizations", { contacts: 1, deals: 0 })).toBe(
    "Its 1 contact will be kept, no longer linked to an organization.",
  );
  expect(impactText("organizations", { contacts: 0, deals: 0 })).toBe("It has no contacts or deals.");
  expect(impactText("contacts", { activities: 6, deals: 2 })).toBe(
    "Their 6 activities will be deleted. 2 deals will keep going without a main contact.",
  );
  expect(impactText("contacts", { activities: 1, deals: 1 })).toBe(
    "Their 1 activity will be deleted. 1 deal will keep going without a main contact.",
  );
  expect(impactText("contacts", { activities: 0, deals: 0 })).toBe("They have no activities.");
  expect(impactText("deals", { activities: 5 })).toBe("Its 5 activities will be deleted.");
  expect(impactText("deals", { activities: 0 })).toBe("It has no activities.");
  expect(impactText("activities", {})).toBe("This activity will be deleted.");
});

test("the dialog shows the counts it's given", () => {
  render(
    <ConfirmDelete
      kind="organizations"
      name="Atlas Manufacturing"
      impact={{ contacts: 4, deals: 3 }}
      onConfirm={() => {}}
      onCancel={() => {}}
    />,
  );
  expect(screen.getByRole("dialog", { name: "Delete this organization?" })).toBeInTheDocument();
  expect(screen.getByText(/Its 4 contacts and 3 deals will be kept/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
});

test("delete waits for the counts", () => {
  render(<ConfirmDelete kind="deals" name="X" impact={undefined} onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
});

test("cancel and delete call back, and delete is off while busy", async () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const { rerender } = render(
    <ConfirmDelete kind="deals" name="X" impact={{ activities: 0 }} onConfirm={onConfirm} onCancel={onCancel} />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).toHaveBeenCalledTimes(1);
  rerender(
    <ConfirmDelete kind="deals" name="X" impact={{ activities: 0 }} busy onConfirm={onConfirm} onCancel={onCancel} />,
  );
  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
});

test("while the counts load, the dialog says it is checking", () => {
  render(<ConfirmDelete kind="contacts" name="Ada" impact={undefined} onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.getByText(/Checking linked records/)).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Delete this contact?" })).toBeInTheDocument();
});

test("deleting a record fetches the counts, deletes, and reports done", async () => {
  const calls = mockApi({
    "GET /deals/5/delete-impact": { activities: 2 },
    "DELETE /deals/5": respond(204),
  });
  const onDone = vi.fn();
  renderWithProviders(<DeleteRecord kind="deals" id={5} name="Big deal" onDone={onDone} onCancel={() => {}} />);
  expect(await screen.findByText(/Its 2 activities will be deleted/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/deals/5")).toBe(true);
  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
});

test("a failed delete shows the error and keeps the dialog open", async () => {
  mockApi({
    "GET /contacts/3/delete-impact": { activities: 0, deals: 0 },
    "DELETE /contacts/3": respond(500, { detail: "Server on fire" }),
  });
  const onDone = vi.fn();
  renderWithProviders(<DeleteRecord kind="contacts" id={3} name="Ada" onDone={onDone} onCancel={() => {}} />);
  await screen.findByText(/They have no activities/);
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Server on fire")).toBeInTheDocument();
  expect(onDone).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
