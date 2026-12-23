import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Deal } from "../../api/types";
import { ToastProvider } from "../../components/Toast";
import { deal } from "../../test/factories";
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
