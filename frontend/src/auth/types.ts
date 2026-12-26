/** What `GET /api/config` says: which sign-in the app uses, and what the browser needs for Supabase. */
export type AppConfig = {
  mode: "local" | "supabase";
  supabase_url: string | null;
  supabase_publishable_key: string | null;
};

/** The signed-in person, from `GET /api/me`. */
export type User = {
  id: string;
  name: string | null;
  email: string;
  time_zone: string;
};

export type SignInResult = "ok" | "wrong-credentials" | "unreachable";

/** Where a session lives: Supabase's own, or the local one. */
export type SessionSource = {
  getToken: () => Promise<string | undefined>;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
};

export type AuthState =
  { status: "loading" } | { status: "signed-out"; unreachable: boolean } | { status: "signed-in"; user: User };
