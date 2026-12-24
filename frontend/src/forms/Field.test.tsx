import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { ApiError } from "../api/client";
import { EMAIL, Field, FormFooter, serverErrors } from "./Field";

test("a field's label points at its input", () => {
  render(
    <Field label="Name" hint="required">
      <input />
    </Field>,
  );
  const input = screen.getByLabelText(/Name/);
  expect(input).toHaveAttribute("aria-invalid", "false");
  expect(input).not.toHaveAttribute("aria-describedby");
  expect(screen.getByText("required")).toBeInTheDocument();
});

test("a field with an error marks the input invalid and describes it with the message", () => {
  render(
    <Field label="Name" error="Enter a name">
      <input />
    </Field>,
  );
  const input = screen.getByLabelText("Name");
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription("Enter a name");
});

test("the footer cancels, and shows saving while a save is under way", async () => {
  const onCancel = vi.fn();
  const { rerender } = render(<FormFooter onCancel={onCancel} saving={false} />);
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();

  rerender(<FormFooter onCancel={onCancel} saving label="Add" />);
  expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
  rerender(<FormFooter onCancel={onCancel} saving={false} label="Add" />);
  expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
});

test("server errors become a message for each field, or for the whole form", () => {
  expect(serverErrors(new ApiError(422, "Invalid", { email: "Enter a valid email" }))).toEqual({
    email: "Enter a valid email",
  });
  expect(serverErrors(new ApiError(500, "Something broke"))).toEqual({ form: "Something broke" });
  expect(serverErrors(undefined)).toEqual({ form: "Something went wrong" });
});

test("the email pattern wants a name, an @ and a domain with a dot", () => {
  expect(EMAIL.test("ada@example.com")).toBe(true);
  expect(EMAIL.test("ada@example")).toBe(false);
  expect(EMAIL.test("ada example@x.com")).toBe(false);
});
