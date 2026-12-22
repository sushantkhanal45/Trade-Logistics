"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { submitContactInquiry, type InquiryFormState } from "@/actions/inquiry";
import type { Dictionary } from "@/i18n/dictionaries";
import { fieldErrors, type FieldErrors } from "@/lib/validation/common";
import { contactInquirySchema } from "@/lib/validation/inquiry";
import { cn } from "@/lib/utils";
import { Field, FormAlert, Honeypot, SubmitButton } from "@/components/forms/Field";
import { RequiredNote } from "@/components/forms/FormSection";
import { FormSuccess, SecondaryButton } from "@/components/forms/FormSuccess";

type Labels = Dictionary["contact"];

const initialState: InquiryFormState = { status: "idle" };

/** Remounting on "Send another message" clears the action state and every field. */
export function ContactForm({ labels }: { labels: Labels }) {
  const [round, setRound] = useState(0);
  return <ContactFormRound key={round} labels={labels} onReset={() => setRound((r) => r + 1)} />;
}

function ContactFormRound({ labels: t, onReset }: { labels: Labels; onReset: () => void }) {
  const [state, formAction, pending] = useActionState(submitContactInquiry, initialState);
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const errors = clientErrors ?? (state.status === "invalid" ? state.errors : {});
  const errorText = (key: string) => {
    const e = errors[key];
    return e ? t.errors[e] : undefined;
  };

  // Runs after the error messages render, so the first invalid field exists to receive focus.
  useEffect(() => {
    if (clientErrors || state.status === "invalid") {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    }
  }, [clientErrors, state]);

  if (state.status === "success") {
    return (
      <FormSuccess title={t.successTitle} refLabel={t.successText} refNo={state.refNo} next={t.successNext}>
        <SecondaryButton onClick={onReset}>{t.newMessage}</SecondaryButton>
      </FormSuccess>
    );
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const form = new FormData(e.currentTarget);
        const result = contactInquirySchema.safeParse({
          name: form.get("name"),
          mobile: form.get("mobile"),
          email: form.get("email"),
          message: form.get("message"),
        });
        if (result.success) {
          setClientErrors(null);
          return;
        }
        e.preventDefault();
        setClientErrors(fieldErrors(result.error.issues));
      }}
      className="space-y-5"
    >
      {(clientErrors || state.status === "invalid" || state.status === "error") && (
        <FormAlert>{state.status === "error" && !clientErrors ? t.errors.server : t.errors.summary}</FormAlert>
      )}
      <Honeypot />
      <RequiredNote>{t.requiredNote}</RequiredNote>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.name} name="name" error={errorText("name")}>
          {(props) => <input {...props} autoComplete="name" maxLength={80} />}
        </Field>
        <Field label={t.mobile} name="mobile" hint={t.mobileHint} error={errorText("mobile")}>
          {(props) => <input {...props} type="tel" inputMode="tel" autoComplete="tel" maxLength={16} />}
        </Field>
      </div>
      <Field label={t.email} optional={t.optional} name="email" error={errorText("email")}>
        {(props) => <input {...props} type="email" autoComplete="email" maxLength={120} />}
      </Field>
      <Field label={t.message} name="message" error={errorText("message")}>
        {(props) => (
          <textarea
            {...props}
            rows={5}
            maxLength={1000}
            placeholder={t.messagePlaceholder}
            className={cn(props.className, "h-auto py-3")}
          />
        )}
      </Field>

      <p className="text-sm text-muted-foreground">{t.privacy}</p>
      <SubmitButton pending={pending} label={t.submit} pendingLabel={t.submitting} />
    </form>
  );
}
