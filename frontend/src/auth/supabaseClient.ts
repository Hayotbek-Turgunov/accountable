import type { SessionSource, SignInResult } from "./types";

const REFUSED_BY_SUPABASE = [400, 401, 422];

/**
 * The session for Supabase mode. The library is imported here, when it's needed, so local mode and the
 * sign-in screen's first paint never load it.
 */
export async function createSupabaseSession(url: string, publishableKey: string): Promise<SessionSource> {
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(url, publishableKey, { auth: { persistSession: true, autoRefreshToken: true } });

  return {
    async getToken() {
      const { data } = await client.auth.getSession();
      return data.session?.access_token;
    },

    async signIn(email, password): Promise<SignInResult> {
      try {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (!error) return "ok";
        return REFUSED_BY_SUPABASE.includes(error.status ?? 0) ? "wrong-credentials" : "unreachable";
      } catch {
        return "unreachable";
      }
    },

    async signOut() {
      await client.auth.signOut({ scope: "local" });
    },
  };
}
