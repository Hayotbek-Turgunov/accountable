import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { mockApi, respond } from "../test/render";
import {
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDelete,
  useDeleteActivity,
  useImpact,
  useMoveDeal,
  useOrganization,
  useOrganizations,
  useSave,
  useSaveActivity,
} from "./hooks";

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

const paths = (calls: { method: string; path: string }[]) => calls.map((c) => `${c.method} ${c.path}`);

test("list hooks fetch their collection, and send a search as ?q=", async () => {
  const calls = mockApi({ "GET /organizations": [], "GET /contacts": [], "GET /deals": [] });
  const { wrapper } = setup();
  const orgs = renderHook(() => useOrganizations(), { wrapper });
  const contacts = renderHook(() => useContacts("ada lovelace"), { wrapper });
  const deals = renderHook(() => useDeals(), { wrapper });
  await waitFor(() => {
    expect(orgs.result.current.isSuccess).toBe(true);
    expect(contacts.result.current.isSuccess).toBe(true);
    expect(deals.result.current.isSuccess).toBe(true);
  });
  expect(paths(calls).sort()).toEqual(["GET /contacts", "GET /deals", "GET /organizations"]);
});

test("the search text is URL-encoded", async () => {
  let seen = "";
  mockApi({
    "GET /deals": ({ url }: { url: URL }) => {
      seen = url.searchParams.get("q") ?? "";
      return [];
    },
  });
  const { wrapper } = setup();
  const { result } = renderHook(() => useDeals("a&b c"), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(seen).toBe("a&b c");
});

test("detail hooks fetch one record and report a missing one as an error without retrying", async () => {
  const calls = mockApi({
    "GET /organizations/1": { id: 1 },
    "GET /contacts/2": { id: 2 },
    "GET /deals/3": respond(404, { detail: "Not found" }),
  });
  const { wrapper } = setup();
  const org = renderHook(() => useOrganization(1), { wrapper });
  const contact = renderHook(() => useContact(2), { wrapper });
  const deal = renderHook(() => useDeal(3), { wrapper });
  await waitFor(() => {
    expect(org.result.current.data).toEqual({ id: 1 });
    expect(contact.result.current.data).toEqual({ id: 2 });
    expect(deal.result.current.isError).toBe(true);
  });
  expect(deal.result.current.error).toMatchObject({ status: 404 });
  expect(calls.filter((c) => c.path === "/deals/3")).toHaveLength(1);
});

test("the dashboard and delete-impact counts are fetched, and impact waits for an id", async () => {
  const calls = mockApi({ "GET /dashboard": { today: "2026-12-24" }, "GET /deals/5/delete-impact": { activities: 2 } });
  const { wrapper } = setup();
  const dash = renderHook(() => useDashboard(), { wrapper });
  const none = renderHook(() => useImpact("deals", null), { wrapper });
  const impact = renderHook(() => useImpact("deals", 5), { wrapper });
  await waitFor(() => {
    expect(dash.result.current.data).toEqual({ today: "2026-12-24" });
    expect(impact.result.current.data).toEqual({ activities: 2 });
  });
  expect(none.result.current.fetchStatus).toBe("idle");
  expect(paths(calls)).not.toContain("GET /deals/null/delete-impact");
});

test("saving without an id creates, with an id updates, then refreshes what is shown", async () => {
  const calls = mockApi({
    "POST /contacts": { id: 9 },
    "PATCH /contacts/9": { id: 9 },
    "GET /contacts": [],
  });
  const { wrapper } = setup();
  const list = renderHook(() => useContacts(), { wrapper });
  const save = renderHook(() => useSave("contacts"), { wrapper });
  await waitFor(() => expect(list.result.current.isSuccess).toBe(true));

  await act(() => save.result.current.mutateAsync({ body: { first_name: "A" } }));
  await act(() => save.result.current.mutateAsync({ id: 9, body: { first_name: "B" } }));

  expect(calls.filter((c) => c.method !== "GET")).toEqual([
    { method: "POST", path: "/contacts", body: { first_name: "A" } },
    { method: "PATCH", path: "/contacts/9", body: { first_name: "B" } },
  ]);
  await waitFor(() =>
    expect(calls.filter((c) => c.path === "/contacts" && c.method === "GET").length).toBeGreaterThan(1),
  );
});

test("deleting a record refreshes other data but not the deleted record's own query", async () => {
  const calls = mockApi({
    "DELETE /deals/4": respond(204),
    "GET /deals/4": { id: 4 },
    "GET /deals": [],
  });
  const { wrapper } = setup();
  const detail = renderHook(() => useDeal(4), { wrapper });
  const list = renderHook(() => useDeals(), { wrapper });
  const remove = renderHook(() => useDelete("deals"), { wrapper });
  await waitFor(() => {
    expect(detail.result.current.isSuccess).toBe(true);
    expect(list.result.current.isSuccess).toBe(true);
  });
  calls.length = 0;

  await act(() => remove.result.current.mutateAsync(4));

  await waitFor(() => expect(paths(calls)).toContain("GET /deals"));
  expect(paths(calls)).not.toContain("GET /deals/4");
});

test("activity hooks create, update and delete, and moving a deal posts the new place", async () => {
  const calls = mockApi({
    "POST /activities": { id: 1 },
    "PATCH /activities/1": { id: 1 },
    "DELETE /activities/1": respond(204),
    "POST /deals/7/move": { id: 7 },
  });
  const { wrapper } = setup();
  const save = renderHook(() => useSaveActivity(), { wrapper });
  const remove = renderHook(() => useDeleteActivity(), { wrapper });
  const move = renderHook(() => useMoveDeal(), { wrapper });

  await act(() => save.result.current.mutateAsync({ body: { description: "x" } }));
  await act(() => save.result.current.mutateAsync({ id: 1, body: { done: true } }));
  await act(() => remove.result.current.mutateAsync(1));
  await act(() => move.result.current.mutateAsync({ id: 7, stage: "won", index: 0 }));

  expect(calls).toEqual([
    { method: "POST", path: "/activities", body: { description: "x" } },
    { method: "PATCH", path: "/activities/1", body: { done: true } },
    { method: "DELETE", path: "/activities/1", body: undefined },
    { method: "POST", path: "/deals/7/move", body: { stage: "won", index: 0 } },
  ]);
});
