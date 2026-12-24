import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { contact } from "../test/factories";
import { organization } from "../test/records";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { ContactForm } from "./ContactForm";

const orgs = [organization({ id: 1, name: "Acme" }), organization({ id: 2, name: "Globex" })];

test("validates the first name, organization and email before sending anything", async () => {
  const calls = mockApi({ "GET /organizations": orgs });
  renderWithProviders(<ContactForm onClose={() => {}} />);
  await screen.findByRole("option", { name: "Acme" }, { timeout: 4000 });

  await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(screen.getByLabelText("First name")).toHaveAccessibleDescription("Enter a first name");
  expect(screen.getByLabelText("Organization")).toHaveAccessibleDescription("Choose an organization");
  expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
    "Enter a valid email address, like name@example.com",
  );
  expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
});

test("saves a new contact with the organization as a number", async () => {
  const saved = contact({ id: 9, first_name: "Grace" });
  const calls = mockApi({ "GET /organizations": orgs, "POST /contacts": saved });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderWithProviders(<ContactForm onClose={onClose} onSaved={onSaved} />);
  await screen.findByRole("option", { name: "Globex" }, { timeout: 4000 });

  await userEvent.type(screen.getByLabelText("First name"), "Grace");
  await userEvent.type(screen.getByLabelText("Last name"), "Hopper");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Globex");
  await userEvent.type(screen.getByLabelText("Job title"), "Admiral");
  await userEvent.type(screen.getByLabelText("Email"), "grace@example.com");
  await userEvent.type(screen.getByLabelText("Phone"), "555-0100");
  await userEvent.click(screen.getByRole("button", { name: "Customer" }));
  expect(screen.getByRole("button", { name: "Customer" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Lead" })).toHaveAttribute("aria-pressed", "false");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Contact saved")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({
    first_name: "Grace",
    last_name: "Hopper",
    email: "grace@example.com",
    phone: "555-0100",
    job_title: "Admiral",
    organization_id: 2,
    status: "customer",
  });
  expect(onClose).toHaveBeenCalled();
  expect(onSaved).toHaveBeenCalledWith(saved);
});

test("opened from an organization, it starts on that organization", async () => {
  mockApi({ "GET /organizations": orgs });
  renderWithProviders(<ContactForm organizationId={2} onClose={() => {}} />);
  await screen.findByRole("option", { name: "Globex" }, { timeout: 4000 });
  expect(screen.getByLabelText("Organization")).toHaveValue("2");
});

test("editing starts from the saved values and updates that contact", async () => {
  const existing = contact({
    id: 5,
    first_name: "Ada",
    last_name: "Lovelace",
    email: "ada@example.com",
    organization_id: 1,
    status: "qualified",
  });
  const calls = mockApi({ "GET /organizations": orgs, "PATCH /contacts/5": existing });
  renderWithProviders(<ContactForm contact={existing} onClose={() => {}} />);
  await screen.findByRole("option", { name: "Acme" }, { timeout: 4000 });

  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  expect(screen.getByLabelText("First name")).toHaveValue("Ada");
  expect(screen.getByLabelText("Organization")).toHaveValue("1");
  expect(screen.getByRole("button", { name: "Qualified" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.clear(screen.getByLabelText("Last name"));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
  expect(calls.find((c) => c.method === "PATCH")?.body).toMatchObject({ last_name: "", organization_id: 1 });
});

test("a contact with no organization can be saved without one", async () => {
  const orphan = contact({ id: 6, first_name: "Ada", organization_id: null });
  const calls = mockApi({ "GET /organizations": orgs, "PATCH /contacts/6": orphan });
  renderWithProviders(<ContactForm contact={orphan} onClose={() => {}} />);
  await screen.findByRole("option", { name: "Acme" }, { timeout: 4000 });

  expect(screen.getByRole("option", { name: "No organization" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
  expect(calls.find((c) => c.method === "PATCH")?.body).toMatchObject({ organization_id: null });
});

test("shows the server's field message and keeps the form open", async () => {
  mockApi({
    "GET /organizations": orgs,
    "POST /contacts": respond(422, { detail: "Invalid", errors: { email: "That email is already used" } }),
  });
  const onClose = vi.fn();
  renderWithProviders(<ContactForm organizationId={1} onClose={onClose} />);
  await screen.findByRole("option", { name: "Acme" }, { timeout: 4000 });
  await userEvent.type(screen.getByLabelText("First name"), "Grace");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("That email is already used")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});
