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

test("focus goes to the first field", () => {
  render(
    <Modal title="New deal" onClose={() => {}}>
      <input aria-label="Name" />
      <input aria-label="Value" />
    </Modal>,
  );
  expect(screen.getByLabelText("Name")).toHaveFocus();
});

test("focus goes to an element marked for autofocus when there is no field", () => {
  render(
    <Modal title="Delete?" onClose={() => {}}>
      <button type="button" data-autofocus>
        Delete
      </button>
    </Modal>,
  );
  expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
});

test("with nothing to focus, the dialog itself takes focus", () => {
  render(
    <Modal title="Info" onClose={() => {}}>
      <p>Hello</p>
    </Modal>,
  );
  expect(screen.getByRole("dialog", { name: "Info" })).toHaveFocus();
});

test("shows the footer and the narrow style when asked", () => {
  render(
    <Modal title="Info" onClose={() => {}} narrow footer={<button type="button">Done</button>}>
      <p>Hello</p>
    </Modal>,
  );
  expect(screen.getByRole("dialog")).toHaveClass("narrow");
  expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
});

test("Escape calls the latest onClose after a re-render", () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = render(
    <Modal title="A" onClose={first}>
      <p>x</p>
    </Modal>,
  );
  rerender(
    <Modal title="A" onClose={second}>
      <p>x</p>
    </Modal>,
  );
  fireEvent.keyDown(document, { key: "Escape" });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});

test("other keys don't close it, and nothing listens after it unmounts", () => {
  const onClose = vi.fn();
  const { unmount } = render(
    <Modal title="A" onClose={onClose}>
      <p>x</p>
    </Modal>,
  );
  fireEvent.keyDown(document, { key: "Enter" });
  unmount();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
});
