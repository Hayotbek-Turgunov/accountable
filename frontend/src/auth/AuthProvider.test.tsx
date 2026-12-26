import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { api } from "../api/client";
import { getTimeZone, resetTimeZone } from "../lib/clock";
import { mockApi, renderWithProviders, respond } from "../test/render";
import { AuthGate } from "./AuthGate";
import { AuthProvider, getAccessToken, useAuth } from "./AuthProvider";

const supabase = vi.hoisted(() => ({
  createClient: vi.fn(),
  auth: { getSession: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn() },
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: supabase.createClient }));

const LOCAL_CONFIG = { mode: "local", supabase_url: null, supabase_publishable_key: null };
const SUPABASE_CONFIG = {
  mode: "supabase",
  supabase_url: "https://project.supabase.test",
  supabase_publishable_key: "sb_publishable_key",
};
const ME = { id: "u1", name: "Ada Lovelace", email: "ada@example.com", time_zone: "America/New_York" };

function Account() {
  const { user, signOut } = useAuth();
  return (
    <div>
      <p>Hello {user.name}</p>
      <button onClick={() => void signOut()}>Sign out</button>
    </div>
  );
}

function renderApp(children = <Account />) {
  return renderWithProviders(
    <AuthProvider>
      <AuthGate>{children}</AuthGate>
    </AuthProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  supabase.createClient.mockReset().mockReturnValue({ auth: supabase.auth });
  supabase.auth.getSession.mockReset().mockResolvedValue({ data: { session: null } });
  supabase.auth.signInWithPassword.mockReset().mockResolvedValue({ error: null });
  supabase.auth.signOut.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => resetTimeZone());

test("local mode never loads Supabase", async () => {
  mockApi({ "GET /config": LOCAL_CONFIG });
  renderApp();
  await screen.findByRole("heading", { name: "Sign in" });
  expect(supabase.createClient).not.toHaveBeenCalled();
});

test("supabase mode is built from the address and key in the config", async () => {
  mockApi({ "GET /config": SUPABASE_CONFIG });
  renderApp();
  await screen.findByRole("heading", { name: "Sign in" });
  expect(supabase.createClient).toHaveBeenCalledWith(
    "https://project.supabase.test",
    "sb_publishable_key",
    expect.anything(),
  );
});

test("a session Supabase kept is picked up and its token is sent", async () => {
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: "supabase-token" } } });
  mockApi({ "GET /config": SUPABASE_CONFIG, "GET /me": ME });
  renderApp();
  expect(await screen.findByText("Hello Ada Lovelace")).toBeInTheDocument();
  expect(vi.mocked(fetch).mock.calls[1][1]?.headers).toEqual({ Authorization: "Bearer supabase-token" });
  expect(await getAccessToken()).toBe("supabase-token");
});

test("signing in with Supabase asks it to check the password, then loads the person", async () => {
  mockApi({ "GET /config": SUPABASE_CONFIG, "GET /me": ME });
  renderApp();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), "ada@example.com");
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: "fresh" } } });
  await user.type(screen.getByLabelText("Password"), "secret{Enter}");
  expect(await screen.findByText("Hello Ada Lovelace")).toBeInTheDocument();
  expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: "ada@example.com", password: "secret" });
});

test.each([
  ["a refused password", { status: 400, name: "AuthApiError" }, "Wrong email or password"],
  ["an unreachable service", { status: 0, name: "AuthRetryableFetchError" }, "Can't reach the sign-in service"],
  ["an error with no status", { name: "AuthUnknownError" }, "Can't reach the sign-in service"],
])("Supabase failing with %s is shown as the right message", async (_label, error, message) => {
  supabase.auth.signInWithPassword.mockResolvedValue({ error });
  mockApi({ "GET /config": SUPABASE_CONFIG });
  renderApp();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), "ada@example.com");
  await user.type(screen.getByLabelText("Password"), "secret{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
});

test("Supabase throwing is shown as an unreachable service", async () => {
  supabase.auth.signInWithPassword.mockRejectedValue(new TypeError("Failed to fetch"));
  mockApi({ "GET /config": SUPABASE_CONFIG });
  renderApp();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), "ada@example.com");
  await user.type(screen.getByLabelText("Password"), "secret{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service");
});

test("the team time zone from /api/me reaches the clock before the app shows", async () => {
  localStorage.setItem("accountable-local-token", "t");
  mockApi({ "GET /config": LOCAL_CONFIG, "GET /me": ME });
  renderApp();
  await screen.findByText("Hello Ada Lovelace");
  expect(getTimeZone()).toBe("America/New_York");
});

test("signing out clears the query cache and the stored session and shows the sign-in screen", async () => {
  localStorage.setItem("accountable-local-token", "t");
  mockApi({ "GET /config": LOCAL_CONFIG, "GET /me": ME });
  const { client } = renderApp();
  client.setQueryData(["deals"], [{ id: 1 }]);
  await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  await waitFor(() => expect(localStorage.getItem("accountable-local-token")).toBeNull());
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  expect(await getAccessToken()).toBeUndefined();
});

test("signing out of Supabase ends its session on this device only", async () => {
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: "t" } } });
  mockApi({ "GET /config": SUPABASE_CONFIG, "GET /me": ME });
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Sign in" });
  expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});

test("a 401 signs out once, even when several requests fail together", async () => {
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: "expired" } } });
  mockApi({
    "GET /config": SUPABASE_CONFIG,
    "GET /me": ME,
    "GET /deals": respond(401, { detail: "Not signed in" }),
    "GET /contacts": respond(401, { detail: "Not signed in" }),
    "GET /organizations": respond(401, { detail: "Not signed in" }),
  });
  function Requests() {
    useEffect(() => {
      for (const path of ["/deals", "/contacts", "/organizations"]) api.get(path).catch(() => undefined);
    }, []);
    return <p>The app</p>;
  }
  renderApp(<Requests />);
  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalled());
  expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
});

test("useAuth outside the provider, or before anyone is signed in, is a mistake and says so", () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  expect(() => renderWithProviders(<Account />)).toThrow("useAuthState must be used inside AuthProvider");
  expect(() =>
    renderWithProviders(
      <AuthProvider>
        <Account />
      </AuthProvider>,
    ),
  ).toThrow("useAuth must be used while signed in");
  quiet.mockRestore();
});
