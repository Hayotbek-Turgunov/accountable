import { createLocalSession } from "./localSession";

beforeEach(() => localStorage.clear());

test("a saved token is found, and signing out removes it", async () => {
  localStorage.setItem("accountable-local-token", "saved");
  const session = createLocalSession();
  expect(await session.getToken()).toBe("saved");
  await session.signOut();
  expect(await session.getToken()).toBeUndefined();
  expect(localStorage.getItem("accountable-local-token")).toBeNull();
});

test("a sign-in answer without a token counts as an unreachable service", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })),
  );
  expect(await createLocalSession().signIn("a@b.co", "x")).toBe("unreachable");
});

test("a browser that refuses storage still keeps the session for the open page", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ access_token: "t" }), { status: 200 })),
  );
  const session = createLocalSession();
  expect(await session.getToken()).toBeUndefined();
  expect(await session.signIn("a@b.co", "x")).toBe("ok");
  expect(await session.getToken()).toBe("t");
  vi.restoreAllMocks();
});
