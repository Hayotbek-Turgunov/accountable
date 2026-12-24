import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { afterEach, describe } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Deal, Stage } from "../../api/types";
import { ToastProvider } from "../../components/Toast";
import { deal } from "../../test/factories";
import { STAGES } from "../../lib/stages";
import { mockApi, renderWithProviders, respond } from "../../test/render";
import { Board, BOARD_KEY, moveInCache } from "./Board";

function BoardFromCache() {
  const { data } = useQuery<Deal[]>({ queryKey: BOARD_KEY, queryFn: () => new Promise(() => {}), staleTime: Infinity });
  return <Board deals={data ?? []} onAdd={() => {}} />;
}

function setup() {
  const client = new QueryClient();
  const a = deal("new", 10000, 0, { name: "Alpha" });
  const b = deal("proposal", 20000, 0, { name: "Bravo" });
  client.setQueryData(BOARD_KEY, [a, b]);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ToastProvider>
          <BoardFromCache />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, a, b };
}

const column = (name: string) => screen.getByRole("region", { name: `${name} column` });

test("moving a card in the cache updates the totals at once, and rolls back on a failed save", async () => {
  const { client, a } = setup();
  expect(screen.getByTestId("board-value")).toHaveTextContent("$30,000");
  expect(screen.getByTestId("board-expected")).toHaveTextContent("$8,500"); // 500 + 8,000

  let fail!: (error: Error) => void;
  const saving = new Promise((_resolve, reject) => (fail = reject));
  let result!: Promise<void>;
  await act(async () => {
    result = moveInCache(client, a.id, "negotiation", 0, () => saving);
  });

  // Before the server answers: the card has moved and the figures follow.
  await waitFor(() => expect(within(column("Negotiation")).getByText("Alpha")).toBeInTheDocument());
  expect(within(column("New")).queryByText("Alpha")).toBeNull();
  expect(within(column("Negotiation")).getByTestId("column-value")).toHaveTextContent("$10,000");
  expect(within(column("Negotiation")).getByTestId("column-expected")).toHaveTextContent("$7,000");
  expect(screen.getByTestId("board-expected")).toHaveTextContent("$15,000"); // 7,000 + 8,000

  await act(async () => {
    fail(new Error("offline"));
    await expect(result).rejects.toThrow("offline");
  });

  await waitFor(() => expect(within(column("New")).getByText("Alpha")).toBeInTheDocument());
  expect(within(column("Negotiation")).queryByText("Alpha")).toBeNull();
  expect(screen.getByTestId("board-expected")).toHaveTextContent("$8,500");
});

test("a won card leaves the open totals", async () => {
  const { client, b } = setup();
  await act(async () => {
    await moveInCache(client, b.id, "won", 0, () => Promise.resolve());
  });
  await waitFor(() => expect(screen.getByTestId("board-value")).toHaveTextContent("$10,000"));
  expect(within(column("Won")).getByTestId("column-value")).toHaveTextContent("$20,000");
});

test("a failed save puts back only its own card, keeping a later move", async () => {
  const { client, a, b } = setup();
  let fail!: (error: Error) => void;
  const firstSave = new Promise((_resolve, reject) => (fail = reject));
  let first!: Promise<void>;
  const applied = vi.fn();
  await act(async () => {
    first = moveInCache(client, a.id, "qualified", 0, () => firstSave, applied);
  });
  await waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
  await act(async () => {
    await moveInCache(client, b.id, "won", 0, () => Promise.resolve());
  });

  await act(async () => {
    fail(new Error("offline"));
    await expect(first).rejects.toThrow("offline");
  });

  await waitFor(() => expect(within(column("New")).getByText("Alpha")).toBeInTheDocument());
  expect(within(column("Qualified")).queryByText("Alpha")).toBeNull();
  expect(within(column("Won")).getByText("Bravo")).toBeInTheDocument();
});

/**
 * jsdom has no layout, so every box is empty and a drag has nowhere to go. This gives the board a
 * simple one: columns side by side, cards stacked inside them.
 */
function layOutBoard() {
  const stageIndex = (el: Element) => STAGES.indexOf(el.closest<HTMLElement>("[data-stage]")!.dataset.stage as Stage);
  const box = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this.classList.contains("deal-card") && this.closest("[data-stage]")) {
      const index = [...this.parentElement!.querySelectorAll(".deal-card")].indexOf(this);
      return box(stageIndex(this) * 300 + 10, 100 + index * 100, 260, 80);
    }
    if (this.classList.contains("column-cards")) return box(stageIndex(this) * 300, 100, 280, 600);
    return box(0, 0, 0, 0);
  });
}

describe("dragging with the keyboard", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function setupDrag(deals: Deal[]) {
    layOutBoard();
    const view = renderWithProviders(<BoardFromCache />);
    act(() => view.client.setQueryData(BOARD_KEY, deals));
    await screen.findAllByRole("button", { name: deals[0].name });
    return view;
  }

  test("escape puts a picked up card back where it was", async () => {
    const a = deal("new", 10000, 0, { name: "Alpha" });
    const calls = mockApi({});
    await setupDrag([a]);
    screen.getByRole("button", { name: "Alpha" }).focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Escape}");
    expect(within(column("New")).getByText("Alpha")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  test("moving a card down its column saves its new place", async () => {
    const a = deal("new", 10000, 0, { name: "Alpha" });
    const b = deal("new", 20000, 1, { name: "Bravo" });
    const calls = mockApi({ [`POST /deals/${a.id}/move`]: { ...a, position: 1 } });
    await setupDrag([a, b]);

    screen.getByRole("button", { name: "Alpha" }).focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard(" ");

    await waitFor(() => expect(calls.find((c) => c.method === "POST")).toBeDefined());
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ stage: "new", index: 1 });
    await waitFor(() =>
      expect(within(column("New")).getAllByTestId("column-cards")[0].textContent).toMatch(/Bravo.*Alpha/),
    );
  });

  test("moving a card into the next column changes its stage", async () => {
    const a = deal("new", 10000, 0, { name: "Alpha" });
    const b = deal("qualified", 20000, 0, { name: "Bravo" });
    const calls = mockApi({ [`POST /deals/${a.id}/move`]: { ...a, stage: "qualified" } });
    await setupDrag([a, b]);

    screen.getByRole("button", { name: "Alpha" }).focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard(" ");

    await waitFor(() => expect(calls.find((c) => c.method === "POST")).toBeDefined());
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ stage: "qualified", index: 0 });
    await waitFor(() => expect(within(column("Qualified")).getByText("Alpha")).toBeInTheDocument());
  });

  test("when the save fails the card goes back and the user is told", async () => {
    const a = deal("new", 10000, 0, { name: "Alpha" });
    const b = deal("qualified", 20000, 0, { name: "Bravo" });
    mockApi({ [`POST /deals/${a.id}/move`]: respond(500, { detail: "Disk full" }) });
    await setupDrag([a, b]);

    screen.getByRole("button", { name: "Alpha" }).focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard(" ");

    expect(await screen.findByText("The move couldn't be saved, so the card went back.")).toBeInTheDocument();
    await waitFor(() => expect(within(column("New")).getByText("Alpha")).toBeInTheDocument());
  });

  test("dropping a card where it started saves nothing", async () => {
    const a = deal("new", 10000, 0, { name: "Alpha" });
    const calls = mockApi({});
    await setupDrag([a]);

    screen.getByRole("button", { name: "Alpha" }).focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard(" ");

    expect(calls).toHaveLength(0);
    expect(within(column("New")).getByText("Alpha")).toBeInTheDocument();
  });
});

describe("opening a deal", () => {
  function setupOpen(deals: Deal[]) {
    const view = renderWithProviders(
      <Routes>
        <Route path="/" element={<BoardFromCache />} />
        <Route path="/deals/:id" element={<h1>The deal page</h1>} />
      </Routes>,
    );
    act(() => view.client.setQueryData(BOARD_KEY, deals));
  }

  test("clicking a card opens its deal", async () => {
    setupOpen([deal("new", 10000, 0, { name: "Alpha" })]);
    await userEvent.click(await screen.findByRole("button", { name: "Alpha" }));
    expect(await screen.findByRole("heading", { name: "The deal page" })).toBeInTheDocument();
  });

  test("pressing Enter on a focused card opens its deal", async () => {
    setupOpen([deal("new", 10000, 0, { name: "Alpha" })]);
    (await screen.findByRole("button", { name: "Alpha" })).focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "The deal page" })).toBeInTheDocument();
  });
});

test("a card shows its organization, value, close date and late chip", async () => {
  const view = renderWithProviders(<BoardFromCache />);
  act(() =>
    view.client.setQueryData(BOARD_KEY, [
      deal("new", 10000, 0, { name: "Alpha", organization_name: null, close_date: null, late: true }),
      deal("new", 5000, 1, { name: "Bravo", organization_name: "Acme", close_date: "2027-03-01" }),
    ]),
  );
  const alpha = await screen.findByRole("button", { name: "Alpha" });
  expect(within(alpha).getByText("No organization")).toBeInTheDocument();
  expect(within(alpha).getByText("Late")).toBeInTheDocument();
  const bravo = screen.getByRole("button", { name: "Bravo" });
  expect(within(bravo).getByText("Acme")).toBeInTheDocument();
  expect(within(bravo).getByText("1 Mar 2027")).toBeInTheDocument();
  expect(within(bravo).queryByText("Late")).toBeNull();
});

test("an empty column invites a drop", async () => {
  const view = renderWithProviders(<BoardFromCache />);
  act(() => view.client.setQueryData(BOARD_KEY, [deal("new", 10000, 0)]));
  await screen.findByRole("region", { name: "Won column" });
  expect(within(column("Won")).getByText("Drop a deal here")).toBeInTheDocument();
  expect(within(column("Won")).getByText("won")).toBeInTheDocument();
  expect(within(column("Lost")).getByText("lost")).toBeInTheDocument();
});
