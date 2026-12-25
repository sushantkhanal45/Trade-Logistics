"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { submitPaymentReference, type PaymentRefState } from "@/actions/order";
import type { Dictionary } from "@/i18n/dictionaries";
import { Field, FormAlert, SubmitButton } from "@/components/forms/Field";

type Labels = Dictionary["order"];

const initialState: PaymentRefState = { status: "idle" };

/** FR-14: the buyer reports the transaction ID; the admin still checks the account before confirming. */
export function PaymentReferenceForm({ orderNo, token, labels: t }: { orderNo: string; token: string; labels: Labels }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(submitPaymentReference, initialState);

  // The page shows "Payment submitted" from the server once it reloads.
  useEffect(() => {
    if (state.status === "success") toast.success(t.refSentToast);
    if (state.status === "success" || state.status === "notPayable") router.refresh();
  }, [state, router, t.refSentToast]);

  const message =
    state.status === "invalid"
      ? t.refInvalid
      : state.status === "notPayable"
        ? t.refNotPayable
        : state.status === "error"
          ? t.refError
          : null;

  return (
    <form action={formAction} noValidate className="space-y-4">
      <input type="hidden" name="orderNo" value={orderNo} />
      <input type="hidden" name="token" value={token} />
      {message && <FormAlert>{message}</FormAlert>}
      <Field label={t.refLabel} name="transactionId" error={state.status === "invalid" ? t.refInvalid : undefined}>
        {(props) => <input {...props} autoComplete="off" maxLength={60} required />}
      </Field>
      <SubmitButton pending={pending} label={t.refSubmit} pendingLabel={t.refSubmitting} />
    </form>
  );
}
