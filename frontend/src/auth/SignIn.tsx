import { useRef, useState, type FormEvent } from "react";
import { Field } from "../forms/Field";
import "./signIn.css";
import type { SignInResult } from "./types";

const FAILURES: Record<Exclude<SignInResult, "ok">, string> = {
  "wrong-credentials": "Wrong email or password",
  unreachable: "Can't reach the sign-in service. Check your connection.",
};

type Props = {
  onSignIn: (email: string, password: string) => Promise<SignInResult>;
  /** The app couldn't reach the service while starting, so say so before anyone tries. */
  startupFailed?: boolean;
};

export function SignIn({ onSignIn, startupFailed = false }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [failure, setFailure] = useState<string | undefined>(startupFailed ? FAILURES.unreachable : undefined);
  const [waiting, setWaiting] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (waiting) return;
    const errors = {
      email: email.trim() ? undefined : "Enter your email",
      password: password ? undefined : "Enter your password",
    };
    setFieldErrors(errors);
    if (errors.email || errors.password) {
      (errors.email ? emailInput : passwordInput).current?.focus();
      return;
    }
    setFailure(undefined);
    setWaiting(true);
    const result = await onSignIn(email.trim(), password);
    // On success the gate swaps this screen for the app, so there is nothing left to update.
    if (result === "ok") return;
    setWaiting(false);
    setFailure(FAILURES[result]);
  }

  return (
    <div className="sign-in-page">
      <form className="panel sign-in-panel" onSubmit={submit} noValidate>
        <div className="sign-in-mark" aria-hidden="true">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--midnight)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 18 10 8l4 6 6-9" />
          </svg>
        </div>
        <h1>Sign in</h1>
        <Field label="Email" error={fieldErrors.email}>
          <input
            ref={emailInput}
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field label="Password" error={fieldErrors.password}>
          <input
            ref={passwordInput}
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        {failure && (
          <div className="form-error" role="alert">
            {failure}
          </div>
        )}
        <button type="submit" className="btn sign-in-button" disabled={waiting}>
          {waiting ? "Signing in" : "Sign in"}
        </button>
        <p className="muted sign-in-note">Accounts are added by whoever runs your Accountable.</p>
      </form>
    </div>
  );
}
