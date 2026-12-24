import { render, screen } from "@testing-library/react";
import { Chip, LateChip, StageChip, StatusChip } from "./Chip";

test("a chip shows its text", () => {
  render(<Chip tone="sea">Hello</Chip>);
  expect(screen.getByText("Hello")).toHaveClass("chip", "sea");
});

test("stage, status and late chips use their labels", () => {
  render(
    <>
      <StageChip stage="negotiation" />
      <StatusChip status="customer" />
      <LateChip />
    </>,
  );
  expect(screen.getByText("Negotiation")).toBeInTheDocument();
  expect(screen.getByText("Customer")).toBeInTheDocument();
  expect(screen.getByText("Late")).toHaveClass("raspberry");
});
