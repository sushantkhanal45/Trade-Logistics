"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { ContactNumbersState } from "@/actions/admin/settings";
import { CONTACT_MAX_NUMBERS, contactNumbersSchema, displayNumber, type ContactNumber } from "@/lib/contact-numbers";
import { buttonClass, errorProps, Field, inputClass } from "@/components/admin/form";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { withSavedToast } from "@/lib/toast";

type Row = { key: number; number: string; labelEn: string; labelNe: string; whatsapp: boolean; call: boolean };

const toRow = (n: ContactNumber, key: number): Row => ({
  key,
  number: displayNumber(n.number),
  labelEn: n.labelEn ?? "",
  labelNe: n.labelNe ?? "",
  whatsapp: n.whatsapp,
  call: n.call,
});

/**
 * The business's numbers. The main one gets every pre-filled WhatsApp message on the
 * site (chat button, product, cart, contact, order); the rest are listed on the contact page.
 * Checked here for a quick answer, and again on the server.
 */
export function ContactNumbersForm({
  action,
  current,
}: {
  action: (prev: ContactNumbersState, formData: FormData) => Promise<ContactNumbersState>;
  current: ContactNumber[];
}) {
  const id = useId();
  const [state, dispatch, pending] = useActionState(withSavedToast(action, "Contact numbers saved"), { status: "idle" });
  const [rows, setRows] = useState<Row[]>(() => current.map((n, i) => toRow(n, i)));
  const [mainKey, setMainKey] = useState<number | null>(current.length ? 0 : null);
  const [problem, setProblem] = useState<{ path: string; message: string } | null>(null);
  const nextKey = useRef(current.length);
  const alertRef = useRef<HTMLParagraphElement>(null);

  // After a save the server keeps the main number first; show the list in that order too.
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "saved") {
      setProblem(null);
      setRows((rs) => [...rs.filter((r) => r.key === mainKey), ...rs.filter((r) => r.key !== mainKey)]);
    }
    if (state.status === "invalid") setProblem({ path: state.path, message: state.message });
  }
  useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
  }, [state]);

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function add() {
    const key = nextKey.current++;
    setRows((rs) => [...rs, { key, number: "", labelEn: "", labelNe: "", whatsapp: true, call: true }]);
    if (mainKey === null) setMainKey(key);
  }

  // The row waiting for "Remove this number?" to be confirmed.
  const [confirmKey, setConfirmKey] = useState<number | null>(null);
  const confirmRow = rows.find((r) => r.key === confirmKey) ?? null;

  function remove(key: number) {
    const rest = rows.filter((r) => r.key !== key);
    setRows(rest);
    if (mainKey === key) setMainKey(rest[0]?.key ?? null);
    setProblem(null);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = {
      numbers: rows.map(({ number, labelEn, labelNe, whatsapp, call }) => ({ number, labelEn, labelNe, whatsapp, call })),
      main: Math.max(0, rows.findIndex((r) => r.key === mainKey)),
    };
    const parsed = contactNumbersSchema.safeParse(payload);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const path = issue?.path.join(".") ?? "";
      setProblem({ path, message: issue?.message ?? "Check the numbers." });
      // Put the cursor on the field with the problem.
      const [, index, field] = path.split(".");
      const row = rows[Number(index)];
      if (row) document.getElementById(`${id}-${row.key}-${field === "number" ? "number" : "whatsapp"}`)?.focus();
      return;
    }
    setProblem(null);
    const formData = new FormData();
    formData.set("payload", JSON.stringify(payload));
    startTransition(() => dispatch(formData));
  }

  /** The message for one field of one row, if that is where the problem is. */
  const errorAt = (index: number, field: "number" | "labelEn" | "labelNe" | "whatsapp") =>
    problem?.path === `numbers.${index}.${field}` ? problem.message : undefined;
  const generalError = problem && !/^numbers\.\d+\./.test(problem.path) ? problem.message : undefined;

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        {state.status === "error" && (
          <p ref={alertRef} tabIndex={-1} role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive outline-none">
            {state.message}
          </p>
        )}

        {rows.length === 0 && (
          <p className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
            No numbers yet. Until you add one, the WhatsApp buttons on the site open the contact page instead.
          </p>
        )}

        {rows.map((r, i) => {
          const isMain = r.key === mainKey;
          const numberError = errorAt(i, "number");
          const ticksError = errorAt(i, "whatsapp");
          const base = `${id}-${r.key}`;
          return (
            <fieldset key={r.key} className="rounded-md border border-border p-4">
              <legend className="px-1 text-sm font-medium">
                Number {i + 1}
                {isMain && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">Main</span>}
              </legend>

              <div className="grid gap-4 md:grid-cols-[1.3fr_1fr_1fr]">
                <Field label="Phone number" htmlFor={`${base}-number`} error={numberError} hint="With the country code, e.g. +977 98XXXXXXXX.">
                  <input
                    id={`${base}-number`}
                    value={r.number}
                    onChange={(e) => update(r.key, { number: e.target.value })}
                    inputMode="tel"
                    autoComplete="off"
                    placeholder="+977 98XXXXXXXX"
                    className={inputClass}
                    {...errorProps(`${base}-number`, numberError)}
                  />
                </Field>
                <Field label="Label" htmlFor={`${base}-en`} error={errorAt(i, "labelEn")} optional hint="e.g. Sales, India orders">
                  <input id={`${base}-en`} value={r.labelEn} onChange={(e) => update(r.key, { labelEn: e.target.value })} maxLength={40} autoComplete="off" className={inputClass} {...errorProps(`${base}-en`, errorAt(i, "labelEn"))} />
                </Field>
                <Field label="Label in Nepali" htmlFor={`${base}-ne`} error={errorAt(i, "labelNe")} optional hint="Shown on Nepali pages.">
                  <input id={`${base}-ne`} lang="ne" value={r.labelNe} onChange={(e) => update(r.key, { labelNe: e.target.value })} maxLength={40} autoComplete="off" className={inputClass} {...errorProps(`${base}-ne`, errorAt(i, "labelNe"))} />
                </Field>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-6">
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    id={`${base}-whatsapp`}
                    type="checkbox"
                    checked={r.whatsapp}
                    onChange={(e) => update(r.key, { whatsapp: e.target.checked })}
                    className="size-4 accent-primary"
                    {...errorProps(`${base}-ticks`, ticksError)}
                  />
                  WhatsApp
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
                  <input type="checkbox" checked={r.call} onChange={(e) => update(r.key, { call: e.target.checked })} className="size-4 accent-primary" />
                  Takes calls
                </label>
                {rows.length > 1 && (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
                    <input type="radio" name={`${id}-main`} checked={isMain} onChange={() => setMainKey(r.key)} className="size-4 accent-primary" />
                    Main number
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmKey(r.key)}
                  className="ml-auto inline-flex h-11 items-center justify-center gap-2 rounded-md bg-destructive px-4 font-semibold text-white transition-colors hover:bg-destructive/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Trash2 aria-hidden className="size-4" strokeWidth={1.75} />
                  Remove<span className="sr-only"> number {i + 1}</span>
                </button>
              </div>
              {ticksError && (
                <p id={`${base}-ticks-error`} className="text-sm text-destructive">
                  {ticksError}
                </p>
              )}
            </fieldset>
          );
        })}

        {generalError && <p className="text-sm text-destructive">{generalError}</p>}

        <div className="flex flex-wrap items-center gap-3">
          {rows.length < CONTACT_MAX_NUMBERS && (
            <button type="button" onClick={add} className={buttonClass.outline}>
              <Plus aria-hidden className="size-4" strokeWidth={2} />
              Add number
            </button>
          )}
          <button type="submit" disabled={pending} className={buttonClass.primary}>
            {pending ? "Saving…" : "Save numbers"}
          </button>
          <p className="text-sm text-muted-foreground">
            {state.status === "saved" && !pending && !problem && "Saved. The site uses the new numbers now."}
          </p>
        </div>
      </form>

      {/* Outside the form: the dialog has its own form, and forms can't be nested. */}
      <ConfirmDialog
        open={confirmRow !== null}
        onClose={() => setConfirmKey(null)}
        onConfirm={() => {
          if (confirmRow) remove(confirmRow.key);
          setConfirmKey(null);
        }}
        title="Remove this number?"
        confirmLabel="Remove number"
        cancelLabel="Keep it"
      >
        {confirmRow?.number.trim() ? <span className="font-medium tabular-nums text-foreground">{confirmRow.number.trim()}</span> : "This number"}{" "}
        will be taken off the list. The website stops showing it once you click “Save numbers”.
      </ConfirmDialog>
    </>
  );
}
