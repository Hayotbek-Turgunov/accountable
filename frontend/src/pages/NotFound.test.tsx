import { screen } from "@testing-library/react";
import { renderWithProviders } from "../test/render";
import NotFound from "./NotFound";

test("tells the user there is nothing here and links back to the dashboard", () => {
  renderWithProviders(<NotFound />);
  expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
});
