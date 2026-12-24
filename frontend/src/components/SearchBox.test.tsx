import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchBox } from "./SearchBox";

test("reports the trimmed text once typing stops", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const onSearch = vi.fn();
    render(<SearchBox placeholder="Search deals" onSearch={onSearch} />);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search" }), "  acme ");
    vi.advanceTimersByTime(250);
    expect(onSearch).toHaveBeenLastCalledWith("acme");
    expect(screen.getByPlaceholderText("Search deals")).toHaveValue("  acme ");
  } finally {
    vi.useRealTimers();
  }
});

test("waits for typing to stop before reporting", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const onSearch = vi.fn();
    render(<SearchBox placeholder="Search" onSearch={onSearch} />);
    vi.advanceTimersByTime(250);
    onSearch.mockClear();
    await userEvent.type(screen.getByRole("searchbox"), "ab");
    vi.advanceTimersByTime(50);
    expect(onSearch).not.toHaveBeenCalled();
    vi.advanceTimersByTime(250);
    expect(onSearch).toHaveBeenCalledWith("ab");
  } finally {
    vi.useRealTimers();
  }
});
