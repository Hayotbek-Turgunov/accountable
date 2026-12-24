import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import { deal } from "../test/factories";
import { mockApi, renderWithProviders } from "../test/render";
import Pipeline from "./Pipeline";

afterEach(() => vi.unstubAllGlobals());

const lists = { "GET /organizations": [], "GET /contacts": [] };

test("shows a loading note until the deals arrive, then the board", async () => {
  mockApi({ "GET /deals": [deal("new", 10000, 0, { name: "Alpha" })] });
  renderWithProviders(<Pipeline />);

  expect(screen.getByText("Loading...")).toBeInTheDocument();
  expect(await screen.findByText("Alpha")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Pipeline", level: 1 })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Board totals" })).toBeInTheDocument();
});

test("with no deals, offers to add the first one", async () => {
  mockApi({ "GET /deals": [], ...lists });
  renderWithProviders(<Pipeline />);

  expect(await screen.findByText("No deals yet")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add your first deal" }));
  const dialog = await screen.findByRole("dialog", { name: "New deal" });
  expect(within(dialog).getByLabelText("Stage")).toHaveValue("new");
});

test("New deal in the header opens the form, and closing it removes the form", async () => {
  mockApi({ "GET /deals": [deal("new", 10000, 0)], ...lists });
  renderWithProviders(<Pipeline />);
  await screen.findByRole("region", { name: "New column" });

  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  const dialog = await screen.findByRole("dialog", { name: "New deal" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the plus button on a column starts a deal in that stage", async () => {
  mockApi({ "GET /deals": [deal("new", 10000, 0)], ...lists });
  renderWithProviders(<Pipeline />);
  await screen.findByRole("region", { name: "New column" });

  await userEvent.click(screen.getByRole("button", { name: "Add a deal to Proposal" }));
  const dialog = await screen.findByRole("dialog", { name: "New deal" });
  expect(within(dialog).getByLabelText("Stage")).toHaveValue("proposal");
});
