import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { organization } from "../test/records";
import { OrganizationForm } from "./OrganizationForm";

test("saves a new organization, tells the user, and closes", async () => {
  const saved = organization({ id: 7, name: "Atlas" });
  const calls = mockApi({ "POST /organizations": saved });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderWithProviders(<OrganizationForm onClose={onClose} onSaved={onSaved} />);

  expect(screen.getByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Name"), "Atlas");
  await userEvent.type(screen.getByLabelText("Website"), "atlas.example");
  await userEvent.type(screen.getByLabelText("Industry"), "Manufacturing");
  await userEvent.type(screen.getByLabelText("Notes"), "Big account");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Organization saved")).toBeInTheDocument();
  expect(calls[0]).toEqual({
    method: "POST",
    path: "/organizations",
    body: { name: "Atlas", website: "atlas.example", industry: "Manufacturing", notes: "Big account" },
  });
  expect(onClose).toHaveBeenCalled();
  expect(onSaved).toHaveBeenCalledWith(saved);
});

test("asks for a name and sends nothing without one", async () => {
  const calls = mockApi({});
  renderWithProviders(<OrganizationForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Name"), "   ");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Enter a name");
  expect(calls).toHaveLength(0);
});

test("editing starts from the saved values and updates that organization", async () => {
  const existing = organization({ id: 4, name: "Atlas", website: "atlas.example", industry: "Retail", notes: "Hi" });
  const calls = mockApi({ "PATCH /organizations/4": existing });
  renderWithProviders(<OrganizationForm organization={existing} onClose={() => {}} />);

  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Atlas");
  expect(screen.getByLabelText("Website")).toHaveValue("atlas.example");
  await userEvent.clear(screen.getByLabelText("Industry"));
  await userEvent.type(screen.getByLabelText("Industry"), "Software");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(calls).toHaveLength(1));
  expect(calls[0].method).toBe("PATCH");
  expect(calls[0].body).toMatchObject({ name: "Atlas", industry: "Software" });
});

test("shows the server's message under the field it is about", async () => {
  mockApi({ "POST /organizations": respond(422, { detail: "Invalid", errors: { name: "That name is taken" } }) });
  const onClose = vi.fn();
  renderWithProviders(<OrganizationForm onClose={onClose} />);
  await userEvent.type(screen.getByLabelText("Name"), "Atlas");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("That name is taken")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});

test("shows a message for the whole form when the server gives no field", async () => {
  mockApi({ "POST /organizations": respond(500, { detail: "The database is down" }) });
  renderWithProviders(<OrganizationForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText("Name"), "Atlas");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("The database is down")).toBeInTheDocument();
});

test("cancel closes without saving", async () => {
  const calls = mockApi({});
  const onClose = vi.fn();
  renderWithProviders(<OrganizationForm onClose={onClose} />);
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
  expect(calls).toHaveLength(0);
});
