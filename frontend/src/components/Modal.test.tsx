import { fireEvent, render, screen } from "@testing-library/react";
import { Modal } from "./Modal";

test("a click outside the dialog doesn't close it", () => {
  const onClose = vi.fn();
  const { container } = render(
    <Modal title="New deal" onClose={onClose}>
      <input aria-label="Name" />
    </Modal>,
  );
  const backdrop = container.querySelector(".modal-backdrop")!;
  fireEvent.mouseDown(backdrop);
  fireEvent.click(backdrop);
  expect(onClose).not.toHaveBeenCalled();
});

test("Escape and the close button close it", () => {
  const onClose = vi.fn();
  render(
    <Modal title="New deal" onClose={onClose}>
      <input aria-label="Name" />
    </Modal>,
  );
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(2);
});
