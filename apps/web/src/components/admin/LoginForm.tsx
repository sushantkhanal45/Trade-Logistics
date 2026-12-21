"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/actions/admin/auth";
import { buttonClass, Field, inputClass } from "./form";

const messages: Record<NonNullable<LoginState["error"]>, string> = {
  missing: "Enter your email and password.",
  invalid: "That email and password don't match an active account.",
  locked: "Too many failed attempts. Wait 15 minutes, then try again.",
  server: "Something went wrong on our side. Please try again.",
};

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, {});

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {messages[state.error]}
        </p>
      )}
      <input type="hidden" name="next" value={next ?? ""} />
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
