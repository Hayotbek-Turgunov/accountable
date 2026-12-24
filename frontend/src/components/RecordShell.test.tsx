import { render, screen } from "@testing-library/react";
import { renderWithProviders } from "../test/render";
import { ApiError } from "../api/client";
import { Detail, RecordState } from "./RecordShell";

test("shows loading while pending", () => {
  renderWithProviders(<RecordState isPending error={null} noun="deal" back="/deals" />);
  expect(screen.getByText("Loading...")).toBeInTheDocument();
});

test("a 404 says the record doesn't exist and links back", () => {
  renderWithProviders(
    <RecordState isPending={false} error={new ApiError(404, "Not found")} noun="deal" back="/deals" />,
  );
  expect(screen.getByRole("heading", { name: "This deal doesn't exist" })).toBeInTheDocument();
  expect(screen.getByText("It may have been deleted.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to the list" })).toHaveAttribute("href", "/deals");
});

test("any other error shows its message", () => {
  renderWithProviders(
    <RecordState isPending={false} error={new ApiError(500, "Database is down")} noun="contact" back="/contacts" />,
  );
  expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
  expect(screen.getByText("Database is down")).toBeInTheDocument();
});

test("an error with no message shows nothing extra", () => {
  renderWithProviders(<RecordState isPending={false} error={undefined} noun="contact" back="/contacts" />);
  expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
});

test("a detail shows its value, or Not set when empty", () => {
  render(
    <dl>
      <Detail label="Email">ada@example.com</Detail>
      <Detail label="Phone">{""}</Detail>
    </dl>,
  );
  expect(screen.getByText("ada@example.com")).toBeInTheDocument();
  expect(screen.getByText("Not set")).toBeInTheDocument();
});
