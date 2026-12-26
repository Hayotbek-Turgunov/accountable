import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, request, setAuthHooks } from "../api/client";
import { setTimeZone } from "../lib/clock";
import { createLocalSession } from "./localSession";
import { createSupabaseSession } from "./supabaseClient";
import type { AppConfig, AuthState, SessionSource, SignInResult, User } from "./types";

type AuthContextValue = {
  state: AuthState;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

let activeSource: SessionSource | undefined;

/** The current access token, or nothing when nobody is signed in. */
export function getAccessToken(): Promise<string | undefined> | undefined {
  return activeSource?.getToken();
}

async function createSource(): Promise<SessionSource> {
  const config = await request<AppConfig>("GET", "/config");
  if (config.mode === "local") return createLocalSession();
  return createSupabaseSession(config.supabase_url ?? "", config.supabase_publishable_key ?? "");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const source = useRef<SessionSource | undefined>(undefined);
  const hasSession = useRef(false);
  const started = useRef(false);

  const getSource = useCallback(async () => {
    source.current ??= await createSource();
    activeSource = source.current;
    return source.current;
  }, []);

  const signOut = useCallback(async () => {
    hasSession.current = false;
    setState({ status: "signed-out", unreachable: false });
    await queryClient.cancelQueries();
    queryClient.clear();
    await source.current?.signOut().catch(() => undefined);
  }, [queryClient]);

  // The first 401 ends the session. Others that arrive while it ends, or after, find no session and do nothing.
  const onUnauthorized = useCallback(() => {
    if (hasSession.current) void signOut();
  }, [signOut]);

  const loadUser = useCallback(async (): Promise<"ok" | "unauthorized" | "unreachable"> => {
    hasSession.current = true;
    try {
      const user = await request<User>("GET", "/me");
      setTimeZone(user.time_zone);
      setState({ status: "signed-in", user });
      return "ok";
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return "unauthorized";
      hasSession.current = false;
      return "unreachable";
    }
  }, []);

  useEffect(() => {
    setAuthHooks({ getToken: getAccessToken, onUnauthorized });
    activeSource = source.current;
    return () => {
      setAuthHooks();
      activeSource = undefined;
    };
  }, [onUnauthorized]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      let session: SessionSource;
      try {
        session = await getSource();
      } catch {
        setState({ status: "signed-out", unreachable: true });
        return;
      }
      if (!(await session.getToken())) return setState({ status: "signed-out", unreachable: false });
      // Nothing else is requested until this answers, so a new person's row is made by one request only.
      if ((await loadUser()) === "unreachable") setState({ status: "signed-out", unreachable: true });
    })();
  }, [getSource, loadUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      let session: SessionSource;
      try {
        session = await getSource();
      } catch {
        return "unreachable";
      }
      const result = await session.signIn(email, password);
      if (result !== "ok") return result;
      return (await loadUser()) === "ok" ? "ok" : "unreachable";
    },
    [getSource, loadUser],
  );

  const value = useMemo(() => ({ state, signIn, signOut }), [state, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** For the sign-in gate: the whole state, and the way to sign in. */
export function useAuthState(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuthState must be used inside AuthProvider");
  return context;
}

/** For the signed-in app: who is signed in, and how to sign out. */
export function useAuth(): { user: User; signOut: () => Promise<void> } {
  const { state, signOut } = useAuthState();
  if (state.status !== "signed-in") throw new Error("useAuth must be used while signed in");
  return { user: state.user, signOut };
}
