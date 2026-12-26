import { api, ApiError, request, setAuthHooks } from "./client";
import { mockApi, respond } from "../test/render";

test("a successful request returns the parsed body", async () => {
  mockApi({ "GET /deals": [{ id: 1 }] });
  expect(await api.get("/deals")).toEqual([{ id: 1 }]);
});

test("post and patch send the body as JSON", async () => {
  const calls = mockApi({ "POST /deals": { id: 2 }, "PATCH /deals/2": { id: 2 } });
  await api.post("/deals", { name: "A" });
  await api.patch("/deals/2", { name: "B" });
  expect(calls).toEqual([
    { method: "POST", path: "/deals", body: { name: "A" } },
    { method: "PATCH", path: "/deals/2", body: { name: "B" } },
  ]);
});

test("a delete that answers 204 returns nothing", async () => {
  mockApi({ "DELETE /deals/1": respond(204) });
  expect(await api.delete("/deals/1")).toBeUndefined();
});

test("a rejected request carries the server's message, status and field errors", async () => {
  mockApi({ "POST /deals": respond(422, { detail: "Bad deal", errors: { name: "Enter a name" } }) });
  const error = await request("POST", "/deals", {}).catch((e) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status: 422, message: "Bad deal", fields: { name: "Enter a name" } });
});

test("an error without a readable detail gets a generic message", async () => {
  mockApi({ "GET /deals": respond(500, { detail: ["not a string"] }) });
  await expect(api.get("/deals")).rejects.toMatchObject({ status: 500, message: "Something went wrong", fields: {} });
});

test("an error whose body isn't JSON still becomes an ApiError", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("<html>oops</html>", { status: 502 })),
  );
  await expect(api.get("/deals")).rejects.toMatchObject({ status: 502, message: "Something went wrong" });
});

test("an unreachable server is reported in plain words", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  await expect(api.get("/deals")).rejects.toMatchObject({
    status: 0,
    message: "Can't reach Accountable's server. Is it running?",
  });
});

describe("signing in", () => {
  afterEach(() => setAuthHooks());

  function sentHeaders() {
    return vi.mocked(fetch).mock.calls.map(([, init]) => init?.headers);
  }

  test("sends the token when there is one", async () => {
    mockApi({ "GET /deals": [], "POST /deals": {} });
    setAuthHooks({ getToken: async () => "abc", onUnauthorized: vi.fn() });
    await api.get("/deals");
    await api.post("/deals", { name: "A" });
    expect(sentHeaders()).toEqual([
      { Authorization: "Bearer abc" },
      { "Content-Type": "application/json", Authorization: "Bearer abc" },
    ]);
  });

  test("sends no Authorization header when there is no token", async () => {
    mockApi({ "GET /deals": [] });
    setAuthHooks({ getToken: () => undefined, onUnauthorized: vi.fn() });
    await api.get("/deals");
    expect(sentHeaders()).toEqual([undefined]);
  });

  test("a 401 tells the sign-in provider and still fails the request", async () => {
    mockApi({ "GET /deals": respond(401, { detail: "Not signed in" }) });
    const onUnauthorized = vi.fn();
    setAuthHooks({ getToken: async () => "abc", onUnauthorized });
    await expect(api.get("/deals")).rejects.toMatchObject({ status: 401, message: "Not signed in" });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  test("other errors don't touch the sign-in", async () => {
    mockApi({ "GET /deals": respond(403, { detail: "No" }), "GET /contacts": respond(500, {}) });
    const onUnauthorized = vi.fn();
    setAuthHooks({ getToken: async () => "abc", onUnauthorized });
    await expect(api.get("/deals")).rejects.toMatchObject({ status: 403 });
    await expect(api.get("/contacts")).rejects.toMatchObject({ status: 500 });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  test("a 401 with nobody listening is just an error", async () => {
    mockApi({ "GET /deals": respond(401, { detail: "Not signed in" }) });
    await expect(api.get("/deals")).rejects.toMatchObject({ status: 401 });
  });
});
