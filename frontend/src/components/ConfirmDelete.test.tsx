import { render, screen } from "@testing-library/react";
import { ConfirmDelete, impactText } from "./ConfirmDelete";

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
    <ConfirmDelete kind="organizations" name="Atlas Manufacturing" impact={{ contacts: 4, deals: 3 }} onConfirm={() => {}} onCancel={() => {}} />,
  );
  expect(screen.getByRole("dialog", { name: "Delete this organization?" })).toBeInTheDocument();
  expect(screen.getByText(/Its 4 contacts and 3 deals will be kept/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
});

test("delete waits for the counts", () => {
  render(<ConfirmDelete kind="deals" name="X" impact={undefined} onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
});
