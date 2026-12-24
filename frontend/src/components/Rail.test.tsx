import { screen } from "@testing-library/react";
import { renderWithProviders } from "../test/render";
import { Rail } from "./Rail";

test("links to every main page", () => {
  renderWithProviders(<Rail />);
  const nav = screen.getByRole("navigation", { name: "Main" });
  const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  expect(nav).toBeInTheDocument();
  expect(hrefs).toEqual(["/", "/organizations", "/contacts", "/deals", "/pipeline"]);
});

test("marks the page you're on", () => {
  renderWithProviders(<Rail />, { route: "/deals" });
  expect(screen.getByRole("link", { name: "Deals" })).toHaveClass("active");
  expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveClass("active");
});

test("the dashboard link is active only on the dashboard itself", () => {
  renderWithProviders(<Rail />, { route: "/" });
  expect(screen.getByRole("link", { name: "Dashboard" })).toHaveClass("active");
});

test("the theme toggle is last in the rail, and is a button that's never the current page", () => {
  renderWithProviders(<Rail />);
  const nav = screen.getByRole("navigation", { name: "Main" });
  const toggle = screen.getByRole("button", { name: /Switch to dark mode/ });
  expect(nav.lastElementChild).toBe(toggle);
  expect(toggle).not.toHaveClass("active");
});
