import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { ToastProvider } from "../components/Toast";

/** Renders with what the app provides: a fresh query client, a router at `route`, and toasts. */
export function renderWithProviders(ui: ReactElement, { route = "/" }: { route?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, ...result };
}

type Handler = object | string | number | boolean | null | ((request: { body: unknown; url: URL }) => unknown);

/** A reply with a status other than 200, for a handler to return. */
export function respond(status: number, body?: unknown) {
  return { __response: true as const, status, body };
}

function isResponse(value: unknown): value is ReturnType<typeof respond> {
  return typeof value === "object" && value !== null && "__response" in value;
}

/**
 * Replaces `fetch` with a fake API. Routes are keyed "METHOD /path" without the "/api" prefix or the
 * query string, e.g. "GET /deals". A handler is a value to send back as JSON, a function of the request
 * that returns one, or `respond(status, body)`. A request no route matches fails the test.
 * Returns the list of requests made, as `{ method, path, body }`.
 */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      const method = init?.method ?? "GET";
      const path = url.pathname.replace(/^\/api/, "");
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      calls.push({ method, path, body });
      const key = `${method} ${path}`;
      if (!(key in routes)) throw new Error(`No fake API route for ${key}`);
      const route = routes[key];
      const result = typeof route === "function" ? route({ body, url }) : route;
      if (isResponse(result)) {
        if (result.status === 204) return new Response(null, { status: 204 });
        return new Response(JSON.stringify(result.body ?? null), { status: result.status });
      }
      return new Response(JSON.stringify(result ?? null), { status: 200 });
    }),
  );
  return calls;
}
