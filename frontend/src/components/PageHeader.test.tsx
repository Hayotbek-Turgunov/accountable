import { render, screen } from "@testing-library/react";
import { PageHeader } from "./PageHeader";

test("a title is a heading", () => {
  render(<PageHeader title="Deals" />);
  expect(screen.getByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
});

test("shows the eyebrow and actions when given", () => {
  render(<PageHeader eyebrow="Pipeline" title="Deals" actions={<button>New deal</button>} />);
  expect(screen.getByText("Pipeline")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New deal" })).toBeInTheDocument();
});
