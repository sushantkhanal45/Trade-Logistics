"use client";

import { useActionState, useSyncExternalStore } from "react";
import { login, type LoginState } from "@/actions/admin/auth";
import { buttonClass, Field, inputClass } from "./form";

const messages: Record<NonNullable<LoginState["error"]>, string> = {
  missing: "Enter your email and password.",
  invalid: "That email and password don't match an active account.",
  locked: "Too many failed attempts. Wait 15 minutes, then try again.",
  server: "Something went wrong on our side. Please try again.",
};

// The page has no other way to change its address, so there is nothing to subscribe to.
const subscribe = () => () => {};
const readNext = () => new URLSearchParams(window.location.search).get("next") ?? "";
const noNext = () => "";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  // Where the proxy sent the visitor from (?next=). Read in the browser: reading the
  // request's search params on the server would keep the form out of the static page.
  // The server action accepts only /admin paths.
  const next = useSyncExternalStore(subscribe, readNext, noNext);

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {messages[state.error]}
        </p>
      )}
      <input type="hidden" name="next" value={next} />
      <Field label="Email" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state.email}
          className={inputClass}
        />
      </Field>
      <Field label="Password" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </Field>
      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
