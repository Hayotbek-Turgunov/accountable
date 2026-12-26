import type { SessionSource, SignInResult } from "./types";

const TOKEN_KEY = "accountable-local-token";

function readStoredToken(): string | undefined {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

function storeToken(token: string | undefined) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Without storage the session lasts until the page is closed.
  }
}

/** The session for local mode: a token from `/api/local/sign-in`, kept in localStorage. */
export function createLocalSession(): SessionSource {
  let token = readStoredToken();

  return {
    getToken: async () => token,

    async signIn(email, password): Promise<SignInResult> {
      let response: Response;
      try {
        response = await fetch("/api/local/sign-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        return "unreachable";
      }
      if (response.status === 401) return "wrong-credentials";
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.access_token !== "string") return "unreachable";
      token = data.access_token;
      storeToken(token);
      return "ok";
    },

    async signOut() {
      token = undefined;
      storeToken(undefined);
    },
  };
}
