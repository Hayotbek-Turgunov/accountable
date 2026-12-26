import { screen } from "@testing-library/react";
import { renderWithProviders } from "../test/render";
import { TopBar } from "./TopBar";

vi.mock("./search/GlobalSearch", () => ({
  GlobalSearch: () => <input aria-label="Search records" />,
}));
vi.mock("./UserMenu", () => ({
  UserMenu: () => <button type="button">Account</button>,
}));

test("shows the search box", () => {
  renderWithProviders(<TopBar />);
  expect(screen.getByRole("textbox", { name: "Search records" })).toBeInTheDocument();
});

test("shows the user menu after the search box, at the right end", () => {
  renderWithProviders(<TopBar />);
  const search = screen.getByRole("textbox", { name: "Search records" });
  const menu = screen.getByRole("button", { name: "Account" });
  expect(menu.parentElement?.lastElementChild).toBe(menu);
  expect(search.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
