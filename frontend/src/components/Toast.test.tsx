import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider, useToast } from "./Toast";

function Buttons() {
  const notify = useToast();
  return (
    <>
      <button onClick={() => notify("Saved")}>ok</button>
      <button onClick={() => notify("Broke", "error")}>fail</button>
    </>
  );
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

test("a message appears, then goes away by itself", async () => {
  render(
    <ToastProvider>
      <Buttons />
    </ToastProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "ok" }));
  expect(screen.getByRole("status")).toHaveTextContent("Saved");
  act(() => {
    vi.advanceTimersByTime(3000);
  });
  expect(screen.queryByText("Saved")).not.toBeInTheDocument();
});

test("an error stays longer than a success", async () => {
  render(
    <ToastProvider>
      <Buttons />
    </ToastProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "ok" }));
  await userEvent.click(screen.getByRole("button", { name: "fail" }));
  expect(screen.getByText("Saved")).toBeInTheDocument();
  expect(screen.getByText("Broke")).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(3000);
  });
  expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  expect(screen.getByText("Broke")).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(3000);
  });
  expect(screen.queryByText("Broke")).not.toBeInTheDocument();
});

test("notifying without a provider does nothing", async () => {
  render(<Buttons />);
  await userEvent.click(screen.getByRole("button", { name: "ok" }));
  expect(screen.queryByText("Saved")).not.toBeInTheDocument();
});
