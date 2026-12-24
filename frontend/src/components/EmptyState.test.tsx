import { render, screen } from "@testing-library/react";
import { EmptyState } from "./EmptyState";

test("shows the title alone", () => {
  render(<EmptyState title="Nothing here" />);
  expect(screen.getByText("Nothing here")).toBeInTheDocument();
});

test("shows the text and action when given, and can be compact", () => {
  const { container } = render(
    <EmptyState title="No deals" text="Add your first one." action={<button>Add deal</button>} compact />,
  );
  expect(screen.getByText("Add your first one.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add deal" })).toBeInTheDocument();
  expect(container.firstChild).toHaveClass("compact");
});
