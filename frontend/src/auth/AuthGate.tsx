import type { ReactNode } from "react";
import { useAuthState } from "./AuthProvider";
import { SignIn } from "./SignIn";

/** Shows the page color until it's known who is signed in, then the sign-in screen or the app. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { state, signIn } = useAuthState();
  if (state.status === "loading") return <div className="auth-pending" aria-busy="true" />;
  if (state.status === "signed-out") return <SignIn onSignIn={signIn} startupFailed={state.unreachable} />;
  return <>{children}</>;
}
