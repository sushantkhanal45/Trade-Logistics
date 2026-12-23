"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { OrderActionState } from "@/actions/admin/orders";
import {
  CANCELLABLE,
  CHARGE_EDITABLE,
  nextStep,
  REFUNDABLE,
  STEP_ACTION_LABELS,
  VERIFIABLE,
  type Fulfilment,
  type OrderStatus,
} from "@/lib/admin/order-workflow";
import { buttonClass, errorProps, Field, inputClass, textareaClass } from "@/components/admin/form";
import { cn } from "@/lib/utils";

const nprText = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * What the admin can do next with an order. Only offers the steps the workflow allows for
 * this status; the server checks again. Forms submit through a
 * transition, so a failed save keeps what was typed; a successful one clears them.
 */
export function OrderActions({
  action,
  status,
  fulfilment,
  abroad,
  subtotalPaisa,
  deliveryChargePaisa,
  deliveryConfirmed,
  transactionId,
  overdue,
  paymentWindowHours,
  buyerMessage,
}: {
  action: (prev: OrderActionState, formData: FormData) => Promise<OrderActionState>;
  status: OrderStatus;
  fulfilment: Fulfilment;
  abroad: boolean;
  subtotalPaisa: number;
  deliveryChargePaisa: number;
  deliveryConfirmed: boolean;
  transactionId: string | null;
  /** Waiting for payment past its deadline: the buyer no longer sees the QR. */
  overdue: boolean;
  paymentWindowHours: number;
  /** WhatsApp update that fits the order's status (FR-15); null when there is nothing to tell. */
  buyerMessage: { label: string; href: string } | null;
}) {
  const [state, dispatch, pending] = useActionState(action, { status: "idle" });
  const messageRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") messageRef.current?.focus();
  }, [state]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  }

  // Forms remount after each successful save, which clears their fields.
  const formKey = state.status === "saved" ? state.at : 0;
  const fieldError = (name: string) => (state.status === "invalid" && state.field === name ? state.message : undefined);
  const step = nextStep(status, fulfilment);

  const shared = { from: status, submit, pending, fieldError };

  return (
    <div className="flex flex-col gap-6">
      {(state.status === "invalid" || state.status === "error") && (
        <p ref={messageRef} tabIndex={-1} role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive outline-none">
          {state.message}
        </p>
      )}
      <p aria-live="polite" className={cn("text-sm text-primary", state.status !== "saved" && "sr-only")}>
        {state.status === "saved" && !pending ? state.message : ""}
      </p>

      {CHARGE_EDITABLE.includes(status) && (
        <ChargeForm
          key={`charge-${formKey}`}
          {...shared}
          awaiting={status === "AWAITING_CONFIRMATION"}
          abroad={abroad}
          subtotalPaisa={subtotalPaisa}
          defaultCharge={deliveryConfirmed ? deliveryChargePaisa : null}
        />
      )}

      {buyerMessage && (
        <a href={buyerMessage.href} target="_blank" rel="noopener noreferrer" className={buttonClass.outline}>
          {buyerMessage.label}
        </a>
      )}

      {overdue && (
        <IntentForm key={`reopen-${formKey}`} {...shared} intent="reopenPayment" title="Payment time passed">
          <p className="text-sm text-muted-foreground">
            The buyer no longer sees the QR. If they still want the order at this price, give them more time and they see it again.
          </p>
          <Submit pending={pending} tone="outline">
            Give {paymentWindowHours} more hours to pay
          </Submit>
        </IntentForm>
      )}

      {VERIFIABLE.includes(status) && (
          <IntentForm key={`verify-${formKey}`} {...shared} intent="verifyPayment" title="Confirm payment">
            <p className="text-sm text-muted-foreground">
              Only after the money shows in the account. {status !== "PAYMENT_SUBMITTED" && "Use this too when the buyer paid by another way."}
            </p>
            <TextInput name="transactionId" label="Transaction ID" defaultValue={transactionId ?? ""} maxLength={60} error={fieldError("transactionId")} />
            <TextInput name="manualBillNo" label="Bill number" optional maxLength={40} hint="If you also wrote a paper bill." error={fieldError("manualBillNo")} />
            <Submit pending={pending}>Payment received</Submit>
          </IntentForm>
      )}

      {status === "PAYMENT_SUBMITTED" && (
        <Disclosure summary="Payment not found">
          <IntentForm key={`reject-${formKey}`} {...shared} intent="rejectPayment">
            <Reason name="reason" label="What to tell the buyer" placeholder="e.g. No payment with this ID yet. Please check the ID or send a screenshot on WhatsApp." error={fieldError("reason")} />
            <Submit pending={pending} tone="outline">
              Ask the buyer to check
            </Submit>
          </IntentForm>
        </Disclosure>
      )}

      {step && (
        <IntentForm key={`step-${formKey}`} {...shared} intent="advance" title="Next step">
          <NoteInput error={fieldError("note")} />
          <Submit pending={pending}>{STEP_ACTION_LABELS[step]}</Submit>
        </IntentForm>
      )}

      {CANCELLABLE.includes(status) && (
        <Disclosure summary="Cancel order">
          <IntentForm key={`cancel-${formKey}`} {...shared} intent="cancel">
            <Reason name="reason" label="Reason" placeholder="e.g. Buyer asked to cancel; out of stock" error={fieldError("reason")} />
            <Submit pending={pending} tone="danger">
              Cancel order
            </Submit>
          </IntentForm>
        </Disclosure>
      )}

      {REFUNDABLE.includes(status) && (
        <Disclosure summary="Refund">
          <IntentForm key={`refund-${formKey}`} {...shared} intent="refund">
            <p className="text-sm text-muted-foreground">Mark it refunded once the money has been sent back.</p>
            <Reason name="reason" label="Reason and how it was refunded" error={fieldError("reason")} />
            <Submit pending={pending} tone="danger">
              Mark refunded
            </Submit>
          </IntentForm>
        </Disclosure>
      )}

      <Disclosure summary="Add a note">
        <IntentForm key={`note-${formKey}`} {...shared} intent="note">
          <NoteInput error={fieldError("note")} required />
          <Submit pending={pending} tone="outline">
            Add note
          </Submit>
        </IntentForm>
      </Disclosure>
    </div>
  );
}

type Shared = {
  from: OrderStatus;
  submit: (e: FormEvent<HTMLFormElement>) => void;
  pending: boolean;
  fieldError: (name: string) => string | undefined;
};

function IntentForm({ from, submit, intent, title, children }: Shared & { intent: string; title?: string; children: ReactNode }) {
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="from" value={from} />
      <input type="hidden" name="intent" value={intent} />
      {title && <h3 className="font-medium">{title}</h3>}
      {children}
    </form>
  );
}

function ChargeForm({
  awaiting,
  abroad,
  subtotalPaisa,
  defaultCharge,
  ...shared
}: Shared & { awaiting: boolean; abroad: boolean; subtotalPaisa: number; defaultCharge: number | null }) {
  const id = useId();
  const [charge, setCharge] = useState(defaultCharge === null ? "" : String(defaultCharge / 100));
  const parsed = /^\d{1,9}(\.\d{1,2})?$/.test(charge.replace(/,/g, "").trim()) ? Math.round(Number(charge.replace(/,/g, "")) * 100) : null;
  const error = shared.fieldError("deliveryCharge");
  const label = abroad ? "Freight and export charges (NPR)" : "Delivery charge (NPR)";
  return (
    <IntentForm {...shared} intent="confirmTotal" title={awaiting ? "Confirm the total" : "Change the charge"}>
      {awaiting && (
        <p className="text-sm text-muted-foreground">Check stock, freight and export papers first. The buyer is asked to pay this total.</p>
      )}
      <Field label={label} htmlFor={`${id}-charge`} error={error} hint="Enter 0 if there is no charge.">
        <input
          id={`${id}-charge`}
          name="deliveryCharge"
          inputMode="decimal"
          autoComplete="off"
          value={charge}
          onChange={(e) => setCharge(e.target.value)}
          className={inputClass}
          {...errorProps(`${id}-charge`, error)}
        />
      </Field>
      <p className="text-sm tabular-nums">
        Total to pay: <span className="font-semibold">{parsed === null ? "—" : nprText(subtotalPaisa + parsed)}</span>
      </p>
      <NoteInput error={shared.fieldError("note")} />
      <Submit pending={shared.pending}>{awaiting ? "Confirm total" : "Save charge"}</Submit>
    </IntentForm>
  );
}

function TextInput({
  name,
  label,
  optional,
  hint,
  error,
  ...rest
}: { name: string; label: string; optional?: boolean; hint?: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} optional={optional} hint={hint} error={error}>
      <input id={id} name={name} autoComplete="off" className={inputClass} {...errorProps(id, error)} {...rest} />
    </Field>
  );
}

function Reason({ name, label, placeholder, error }: { name: string; label: string; placeholder?: string; error?: string }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} error={error}>
      <textarea id={id} name={name} rows={3} maxLength={1000} placeholder={placeholder} className={cn(textareaClass, "min-h-20")} {...errorProps(id, error)} />
    </Field>
  );
}

function NoteInput({ error, required }: { error?: string; required?: boolean }) {
  const id = useId();
  return (
    <Field label="Note for the team" htmlFor={id} optional={!required} error={error}>
      <textarea id={id} name="note" rows={2} maxLength={1000} className={cn(textareaClass, "min-h-16")} {...errorProps(id, error)} />
    </Field>
  );
}

function Submit({ pending, tone = "primary", children }: { pending: boolean; tone?: "primary" | "outline" | "danger"; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        tone === "danger"
          ? "inline-flex h-11 items-center justify-center rounded-md bg-destructive px-5 font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          : buttonClass[tone],
        "self-start",
      )}
    >
      {pending ? "Saving…" : children}
    </button>
  );
}

function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group rounded-md border border-border">
      <summary className="flex h-11 cursor-pointer list-none items-center px-3 font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="mr-2 inline-block transition-transform group-open:rotate-90">›</span>
        {summary}
      </summary>
      <div className="border-t border-border p-3">{children}</div>
    </details>
  );
}
