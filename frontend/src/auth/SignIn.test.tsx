import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignIn } from "./SignIn";
import type { SignInResult } from "./types";

function setup(result: SignInResult | Promise<SignInResult> = "ok", startupFailed = false) {
  const onSignIn = vi.fn(async () => result);
  render(<SignIn onSignIn={onSignIn} startupFailed={startupFailed} />);
  return { onSignIn, user: userEvent.setup() };
}

async function fill(user: ReturnType<typeof userEvent.setup>, email = "ada@example.com", password = "secret") {
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
}

test("shows the title, both fields, the button and the note", () => {
  setup();
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
  expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  expect(screen.getByText("Accounts are added by whoever runs your Accountable.")).toBeInTheDocument();
});

test("the button sends what was typed", async () => {
  const { onSignIn, user } = setup();
  await fill(user, " ada@example.com ");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(onSignIn).toHaveBeenCalledWith("ada@example.com", "secret");
});

test("Enter in a field submits", async () => {
  const { onSignIn, user } = setup();
  await fill(user);
  await user.type(screen.getByLabelText("Password"), "{Enter}");
  expect(onSignIn).toHaveBeenCalledTimes(1);
});

test("while waiting the button reads Signing in and can't be pressed again", async () => {
  let finish: (result: SignInResult) => void = () => {};
  const { onSignIn, user } = setup(new Promise<SignInResult>((resolve) => (finish = resolve)));
  await fill(user);
  await user.type(screen.getByLabelText("Password"), "{Enter}");
  const button = await screen.findByRole("button", { name: "Signing in" });
  expect(button).toBeDisabled();
  await user.type(screen.getByLabelText("Password"), "{Enter}");
  expect(onSignIn).toHaveBeenCalledTimes(1);
  finish("wrong-credentials");
  expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
});

test("a wrong email or password is said so above the button", async () => {
  const { user } = setup("wrong-credentials");
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Wrong email or password");
});

test("an unreachable service is said so", async () => {
  const { user } = setup("unreachable");
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service. Check your connection.");
});

test("the message goes away when trying again", async () => {
  const { onSignIn, user } = setup("wrong-credentials");
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("alert");
  onSignIn.mockImplementation(() => new Promise<SignInResult>(() => {}));
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("empty fields are marked under the field and nothing is sent", async () => {
  const { onSignIn, user } = setup();
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(onSignIn).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter your email");
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password");
  expect(screen.getByLabelText("Email")).toHaveFocus();
});

test("a filled email with no password marks only the password", async () => {
  const { onSignIn, user } = setup();
  await user.type(screen.getByLabelText("Email"), "ada@example.com");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(onSignIn).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Email")).not.toHaveAccessibleDescription();
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password");
  expect(screen.getByLabelText("Password")).toHaveFocus();
});

test("a failed start shows the connection message at once", () => {
  setup("ok", true);
  expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the sign-in service. Check your connection.");
});
