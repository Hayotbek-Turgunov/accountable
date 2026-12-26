import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { api } from "../api/client";
import { resetTimeZone } from "../lib/clock";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { AuthGate } from "./AuthGate";
import { AuthProvider } from "./AuthProvider";

const LOCAL_CONFIG = { mode: "local", supabase_url: null, supabase_publishable_key: null };
const ME = { id: "u1", name: "Local User", email: "local@accountable.test", time_zone: "Europe/London" };

function Page() {
  useEffect(() => {
    api.get("/deals").catch(() => undefined);
  }, []);
  return <p>The app</p>;
}

function renderGate() {
  return renderWithProviders(
    <AuthProvider>
      <AuthGate>
        <Page />
      </AuthGate>
    </AuthProvider>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => resetTimeZone());

test("shows only the page color until it is known who is signed in", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  const { container } = renderGate();
  expect(container.querySelector(".auth-pending")).toBeInTheDocument();
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.queryByText("The app")).not.toBeInTheDocument();
});

test("shows the sign-in screen when nobody is signed in", async () => {
  mockApi({ "GET /config": LOCAL_CONFIG });
  renderGate();
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  expect(screen.queryByText("The app")).not.toBeInTheDocument();
});

test("a saved session shows the app, and nothing else is asked before /api/me answers", async () => {
  localStorage.setItem("accountable-local-token", "saved-token");
  const calls = mockApi({ "GET /config": LOCAL_CONFIG, "GET /me": ME, "GET /deals": [] });
  renderGate();
  expect(await screen.findByText("The app")).toBeInTheDocument();
  await waitFor(() => expect(calls.map((call) => call.path)).toEqual(["/config", "/me", "/deals"]));
  const headers = vi.mocked(fetch).mock.calls.map(([, init]) => init?.headers);
  expect(headers[0]).toBeUndefined();
  expect(headers[1]).toEqual({ Authorization: "Bearer saved-token" });
  expect(headers[2]).toEqual({ Authorization: "Bearer saved-token" });
});

test("signing in shows the app, and the next visit starts signed in", async () => {
  const calls = mockApi({
    "GET /config": LOCAL_CONFIG,
    "POST /local/sign-in": { access_token: "new-token" },
    "GET /me": ME,
    "GET /deals": [],
  });
  renderGate();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), "local@accountable.test");
  await user.type(screen.getByLabelText("Password"), "local-password{Enter}");
  expect(await screen.findByText("The app")).toBeInTheDocument();
  expect(calls.find((call) => call.path === "/local/sign-in")?.body).toEqual({
    email: "local@accountable.test",
    password: "local-password",
  });
  expect(localStorage.getItem("accountable-local-token")).toBe("new-token");
  expect(calls.map((call) => call.path).slice(0, 4)).toEqual(["/config", "/local/sign-in", "/me", "/deals"]);
});

test("a wrong password keeps the sign-in screen and says so", async () => {
  mockApi({ "GET /config": LOCAL_CONFIG, "POST /local/sign-in": respond(401, { detail: "Wrong email or password" }) });
  renderGate();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), "local@accountable.test");
  await user.type(screen.getByLabelText("Password"), "nope{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("Wrong email or password");
  expect(localStorage.getItem("accountable-local-token")).toBeNull();
});

test("a saved session the server refuses is dropped and the sign-in screen shows", async () => {
  localStorage.setItem("accountable-local-token", "old-token");
  mockApi({ "GET /config": LOCAL_CONFIG, "GET /me": respond(401, { detail: "Not signed in" }) });
  renderGate();
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  await waitFor(() => expect(localStorage.getItem("accountable-local-token")).toBeNull());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("an unreachable server shows the sign-in screen with the connection message", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  renderGate();
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service. Check your connection.");
});

test("a server error on /api/me keeps the saved session and shows the connection message", async () => {
  localStorage.setItem("accountable-local-token", "saved-token");
  mockApi({ "GET /config": LOCAL_CONFIG, "GET /me": respond(500, { detail: "Boom" }) });
  renderGate();
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service");
  expect(localStorage.getItem("accountable-local-token")).toBe("saved-token");
});

test("a 503 on /api/me, when the server can't check the sign-in, keeps the saved session", async () => {
  localStorage.setItem("accountable-local-token", "saved-token");
  mockApi({ "GET /config": LOCAL_CONFIG, "GET /me": respond(503, { detail: "Couldn't check the sign-in" }) });
  renderGate();
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service");
  expect(localStorage.getItem("accountable-local-token")).toBe("saved-token");
});

test("signing in works after the server was down at the start", async () => {
  mockApi({
    "GET /config": () => {
      throw new Error("down");
    },
  });
  renderGate();
  await screen.findByRole("alert");
  mockApi({ "GET /config": LOCAL_CONFIG, "POST /local/sign-in": respond(401, {}) });
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), "a@b.co");
  await user.type(screen.getByLabelText("Password"), "x{Enter}");
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Wrong email or password"));
});
