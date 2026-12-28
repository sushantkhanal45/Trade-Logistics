"use client";

/* eslint-disable @next/next/no-img-element -- data: and blob: previews; nothing for next/image to optimise */
import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { PaymentQrState } from "@/actions/admin/settings";
import { QR_MAX_BYTES } from "@/lib/validation/payment-qr";
import { buttonClass, errorProps, Field, inputClass } from "@/components/admin/form";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { withSavedToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

type Current = { imageUrl: string | null; bankName: string; accountName: string; accountNumber: string };

/**
 * Upload or replace the payment QR and the account details shown under it (FR-14).
 * The size and type are checked here for a quick answer, and again on the server.
 * Save asks for the admin password in a dialog first; the server checks it on every save.
 */
export function PaymentQrForm({
  action,
  current,
}: {
  action: (prev: PaymentQrState, formData: FormData) => Promise<PaymentQrState>;
  current: Current;
}) {
  const id = useId();
  const [state, dispatch, pending] = useActionState(withSavedToast(action, "Payment details saved"), { status: "idle" });
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // The password dialog. `openedWith` is the result showing when it opened, so an
  // answer from an earlier try isn't shown as if it were this one's.
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState("");
  const [empty, setEmpty] = useState(false);
  const [openedWith, setOpenedWith] = useState<PaymentQrState | null>(null);

  // Release the preview's object URL when it is replaced or the form goes away.
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  // After a save the page shows the stored image; drop the local preview and file.
  // A wrong password keeps the dialog open for another try; a problem with the form
  // itself closes it, and the message shows by that field.
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    setPassword("");
    if (state.status === "saved") {
      setPreview(null);
      setRemove(false);
      setAsking(false);
    } else if (state.status === "invalid" && state.field !== "password") {
      setAsking(false);
    }
  }
  useEffect(() => {
    if (state.status === "saved" && fileRef.current) fileRef.current.value = "";
    if (state.status !== "invalid") return;
    if (state.field === "password") passwordRef.current?.focus();
    else document.getElementById(`${id}-${FIELD_IDS[state.field] ?? state.field}`)?.focus();
  }, [state, id]);

  function onFile(file: File | undefined) {
    setFileError(null);
    setPreview(null);
    if (!file) return;
    if (file.size > QR_MAX_BYTES) {
      setFileError("The image is over 700 KB. Crop it to the QR code or save it smaller.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setFileError("Upload a PNG, JPG or WebP image.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setPreview(URL.createObjectURL(file));
    setRemove(false);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (fileError) return;
    setPassword("");
    setEmpty(false);
    setOpenedWith(state);
    setAsking(true);
  }

  function confirm() {
    if (!password) {
      setEmpty(true);
      passwordRef.current?.focus();
      return;
    }
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    formData.set("password", password);
    startTransition(() => dispatch(formData));
  }

  const err = (field: string) => (state.status === "invalid" && state.field === field ? state.message : undefined);
  const qrError = fileError ?? err("qr");
  const shown = preview ?? (remove ? null : current.imageUrl);
  const fresh = asking && state !== openedWith && !pending;
  const passwordError = empty ? "Enter your password to save." : fresh ? err("password") : undefined;

  return (
    <>
      <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="grid size-48 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-white">
            {shown ? (
              <img src={shown} alt={preview ? "New payment QR (not saved yet)" : "Current payment QR"} className="size-full object-contain p-2" />
            ) : (
              <p className="px-4 text-center text-sm text-muted-foreground">{remove ? "Will be removed when you save" : "No QR uploaded"}</p>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <Field
              label={current.imageUrl ? "Replace QR image" : "QR image"}
              htmlFor={`${id}-qr`}
              error={qrError}
              hint="The QR from your bank or wallet app for the business account. PNG, JPG or WebP, up to 700 KB."
            >
              <input
                ref={fileRef}
                id={`${id}-qr`}
                name="qr"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => onFile(e.target.files?.[0])}
                className={cn(inputClass, "h-auto py-2 file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1.5 file:font-medium")}
                {...errorProps(`${id}-qr`, qrError)}
              />
            </Field>
            {current.imageUrl && !preview && (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" name="removeQr" checked={remove} onChange={(e) => setRemove(e.target.checked)} className="size-4 accent-primary" />
                Remove the QR (buyers are told it will be sent on WhatsApp)
              </label>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id={`${id}-bank`} name="bankName" label="Bank or wallet" defaultValue={current.bankName} error={err("bankName")} />
          <TextField id={`${id}-acname`} name="accountName" label="Account name" defaultValue={current.accountName} error={err("accountName")} hint="Must match what buyers see in their app." />
          <TextField id={`${id}-acno`} name="accountNumber" label="Account number" defaultValue={current.accountNumber} error={err("accountNumber")} />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" disabled={pending} className={buttonClass.primary}>
            {pending ? "Saving…" : "Save"}
          </button>
          <p className="text-sm text-muted-foreground">
            {state.status === "saved" && !pending
              ? "Saved. Buyers see it on their order page now."
              : "You'll be asked for your admin password."}
          </p>
        </div>
      </form>

      <ConfirmDialog
        open={asking}
        onClose={() => {
          setAsking(false);
          setPassword("");
        }}
        onConfirm={confirm}
        title="Enter your password to save"
        tone="primary"
        confirmLabel="Save payment details"
        pendingLabel="Saving…"
        pending={pending}
        error={fresh && state.status === "error" ? state.message : null}
        initialFocus={passwordRef}
        fields={
          <Field label="Your admin password" htmlFor={`${id}-password`} error={passwordError}>
            <input
              ref={passwordRef}
              id={`${id}-password`}
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setEmpty(false);
              }}
              className={inputClass}
              {...errorProps(`${id}-password`, passwordError)}
            />
          </Field>
        }
      >
        The QR and account details decide where buyers send money, so a change needs your password.
      </ConfirmDialog>
    </>
  );
}

/** Where each field's input is, by the `field` the server names in an error. */
const FIELD_IDS: Record<string, string> = { qr: "qr", bankName: "bank", accountName: "acname", accountNumber: "acno" };

function TextField({
  id,
  name,
  label,
  defaultValue,
  error,
  hint,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue: string;
  error?: string;
  hint?: string;
}) {
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} optional>
      <input id={id} name={name} defaultValue={defaultValue} autoComplete="off" className={inputClass} {...errorProps(id, error)} />
    </Field>
  );
}
