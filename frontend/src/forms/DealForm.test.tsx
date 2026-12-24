import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { contact, deal } from "../test/factories";
import { organization } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { DealForm } from "./DealForm";

const orgs = [organization({ id: 1, name: "Acme" }), organization({ id: 2, name: "Globex" })];
const people = [
  contact({ id: 10, name: "Ada Lovelace", organization_id: 1 }),
  contact({ id: 11, name: "Grace Hopper", organization_id: 2 }),
];
const lists = { "GET /organizations": orgs, "GET /contacts": people };

// Labels can carry a hint ("Main contact optional"), so match on how they start.
const field = (name: string) => screen.getByLabelText(new RegExp(`^${name}`));

async function ready() {
  await screen.findByRole("option", { name: "Acme" }, { timeout: 4000 });
}

test("a new deal asks for a name and an organization", async () => {
  const calls = mockApi(lists);
  renderWithProviders(<DealForm onClose={() => {}} />);
  await ready();

  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(field("Name")).toHaveAccessibleDescription("Enter a name");
  expect(field("Organization")).toHaveAccessibleDescription("Choose an organization");
  expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
});

test.each([
  ["1.5", "Enter a whole number of dollars"],
  ["-5", "Enter a whole number of dollars"],
  ["abc", "Enter a whole number of dollars"],
  ["2000000000000", "Enter a value of $1,000,000,000,000 or less"],
])("rejects the value %s", async (text, message) => {
  mockApi(lists);
  renderWithProviders(<DealForm onClose={() => {}} />);
  await ready();
  await userEvent.type(field("Value"), text);
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(field("Value")).toHaveAccessibleDescription(message);
});

test.each(["", "101", "-1", "2.5", "x"])("rejects the probability %j", async (text) => {
  mockApi(lists);
  renderWithProviders(<DealForm onClose={() => {}} />);
  await ready();
  await userEvent.clear(field("Probability"));
  if (text) await userEvent.type(field("Probability"), text);
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(field("Probability")).toHaveAccessibleDescription("Enter a whole number from 0 to 100");
});

test("saves a new deal with numbers for the ids, value and probability", async () => {
  const saved = deal("new", 25000, 0, { name: "Big sale" });
  const calls = mockApi({ ...lists, "POST /deals": saved });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderWithProviders(<DealForm onClose={onClose} onSaved={onSaved} />);
  await ready();

  await userEvent.type(field("Name"), "Big sale");
  await userEvent.selectOptions(field("Organization"), "Acme");
  await userEvent.selectOptions(field("Main contact"), "Ada Lovelace");
  await userEvent.type(field("Value"), "25000");
  await userEvent.type(field("Expected close"), "2027-06-30");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Deal saved")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({
    name: "Big sale",
    organization_id: 1,
    contact_id: 10,
    stage: "new",
    value: 25000,
    probability: 5,
    close_date: "2027-06-30",
  });
  expect(onClose).toHaveBeenCalled();
  expect(onSaved).toHaveBeenCalledWith(saved);
});

test("an empty value is saved as 0 and an empty date as none", async () => {
  const calls = mockApi({ ...lists, "POST /deals": deal("new", 0, 0) });
  renderWithProviders(<DealForm organizationId={2} onClose={() => {}} />);
  await ready();
  await userEvent.type(field("Name"), "Free trial");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
    organization_id: 2,
    contact_id: null,
    value: 0,
    close_date: null,
  });
});

test("the probability follows the stage until it is edited by hand", async () => {
  mockApi(lists);
  renderWithProviders(<DealForm onClose={() => {}} />);
  await ready();

  await userEvent.selectOptions(field("Stage"), "Negotiation");
  expect(field("Probability")).toHaveValue("70");

  await userEvent.clear(field("Probability"));
  await userEvent.type(field("Probability"), "33");
  await userEvent.selectOptions(field("Stage"), "Proposal");
  expect(field("Probability")).toHaveValue("33");
});

test("a won deal has a close date rather than an expected one", async () => {
  mockApi(lists);
  renderWithProviders(<DealForm stage="won" onClose={() => {}} />);
  await ready();
  expect(field("Close date")).toBeInTheDocument();
  expect(field("Probability")).toHaveValue("100");
  await userEvent.selectOptions(field("Stage"), "Lost");
  expect(field("Expected close")).toBeInTheDocument();
});

test("the contact choices are the people at the chosen organization", async () => {
  mockApi(lists);
  renderWithProviders(<DealForm onClose={() => {}} />);
  await ready();

  expect(field("Main contact")).toBeDisabled();
  expect(screen.getByRole("option", { name: "Choose an organization first" })).toBeInTheDocument();

  await userEvent.selectOptions(field("Organization"), "Acme");
  expect(field("Main contact")).toBeEnabled();
  expect(screen.getByRole("option", { name: "Ada Lovelace" })).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "Grace Hopper" })).toBeNull();

  await userEvent.selectOptions(field("Main contact"), "Ada Lovelace");
  await userEvent.selectOptions(field("Organization"), "Globex");
  expect(field("Main contact")).toHaveValue("");
});

test("switching organization keeps a contact who is there too", async () => {
  mockApi({ ...lists, "GET /contacts": [...people, contact({ id: 12, name: "Ada Lovelace", organization_id: 1 })] });
  renderWithProviders(<DealForm organizationId={1} contactId={10} onClose={() => {}} />);
  await ready();
  expect(field("Main contact")).toHaveValue("10");
  await userEvent.selectOptions(field("Organization"), "Acme");
  expect(field("Main contact")).toHaveValue("10");
});

test("editing starts from the saved deal and updates it", async () => {
  const existing = deal("proposal", 8000, 0, {
    id: 40,
    name: "Renewal",
    organization_id: 1,
    contact_id: 10,
    contact_name: "Ada Lovelace",
    close_date: "2027-01-15",
  });
  const calls = mockApi({ ...lists, "PATCH /deals/40": existing });
  renderWithProviders(<DealForm deal={existing} onClose={() => {}} />);
  await ready();

  expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
  expect(field("Name")).toHaveValue("Renewal");
  expect(field("Value")).toHaveValue("8000");
  expect(field("Probability")).toHaveValue("40");
  expect(field("Expected close")).toHaveValue("2027-01-15");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
  expect(calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
    name: "Renewal",
    organization_id: 1,
    contact_id: 10,
    stage: "proposal",
    value: 8000,
  });
});

test("a saved contact who left the organization stays listed so it can be cleared", async () => {
  const existing = deal("new", 1000, 0, {
    id: 41,
    organization_id: 2,
    contact_id: 10,
    contact_name: "Ada Lovelace",
  });
  mockApi(lists);
  renderWithProviders(<DealForm deal={existing} onClose={() => {}} />);
  await ready();

  expect(screen.getByRole("option", { name: "Ada Lovelace (no longer at this organization)" })).toBeInTheDocument();
  expect(field("Main contact")).toHaveValue("10");
  await userEvent.selectOptions(field("Main contact"), "No main contact");
  expect(field("Main contact")).toHaveValue("");
  expect(screen.queryByRole("option", { name: /no longer/ })).toBeNull();
});

test("a deal with no organization keeps its contact listed and can be saved without one", async () => {
  const existing = deal("new", 1000, 0, {
    id: 42,
    organization_id: null,
    organization_name: null,
    contact_id: 99,
    contact_name: null,
  });
  const calls = mockApi({ ...lists, "PATCH /deals/42": existing });
  renderWithProviders(<DealForm deal={existing} onClose={() => {}} />);
  await ready();

  expect(screen.getByRole("option", { name: "No organization" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Main contact" })).toBeInTheDocument();
  expect(field("Main contact")).toBeEnabled();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
  expect(calls.find((c) => c.method === "PATCH")?.body).toMatchObject({ organization_id: null, contact_id: 99 });
});

test("shows the server's message and keeps the form open", async () => {
  mockApi({ ...lists, "POST /deals": respond(422, { detail: "Invalid", errors: { name: "Name is too long" } }) });
  const onClose = vi.fn();
  renderWithProviders(<DealForm organizationId={1} onClose={onClose} />);
  await ready();
  await userEvent.type(field("Name"), "Deal");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Name is too long")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});
