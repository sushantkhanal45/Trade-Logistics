"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { CircleCheck, Plus, Trash2 } from "lucide-react";
import { submitQuote, type QuoteFormState } from "@/actions/quote";
import type { Dictionary } from "@/i18n/dictionaries";
import type { QuoteProductOption } from "@/lib/quote";
import {
  HONEYPOT_FIELD,
  QUOTE_MAX_ITEMS,
  quoteSchema,
  type FieldErrorKey,
} from "@/lib/validation/quote";
import { cn } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";
import { useCart } from "@/store/cart";

type Labels = Dictionary["quote"];

type Row = { key: number; productId?: string; name: string; quantity: string; unit: string };

const initialState: QuoteFormState = { status: "idle" };

function rowFromOption(key: number, o: QuoteProductOption, quantity?: number): Row {
  return { key, productId: o.id, name: o.name, unit: o.unit, quantity: String(quantity ?? o.minQty ?? "") };
}

type QuoteFormProps = {
  options: QuoteProductOption[];
  preselectedSlug?: string;
  fromCart: boolean;
  labels: Labels;
};

/** Remounting on "Send another request" clears the action state and every field. */
export function QuoteForm(props: QuoteFormProps) {
  const [round, setRound] = useState(0);
  return (
    <QuoteFormRound
      key={round}
      {...props}
      fromCart={props.fromCart && round === 0}
      onReset={() => setRound((r) => r + 1)}
    />
  );
}

function QuoteFormRound({
  options,
  preselectedSlug,
  fromCart,
  labels: t,
  onReset,
}: QuoteFormProps & { onReset: () => void }) {
  const [state, formAction, pending] = useActionState(submitQuote, initialState);
  const [clientErrors, setClientErrors] = useState<Partial<Record<string, FieldErrorKey>> | null>(null);
  const nextKey = useRef(1);
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const cartItems = useCart((s) => s.items);

  const [rows, setRows] = useState<Row[]>(() => {
    const preselected = options.find((o) => o.slug === preselectedSlug);
    return [preselected ? rowFromOption(0, preselected) : { key: 0, name: "", quantity: "", unit: "" }];
  });
  // null until the cart has been read; then how many cart lines became rows.
  const [cartRowsAdded, setCartRowsAdded] = useState<number | null>(null);

  // "Buying in bulk? Request a quote instead" from the cart: carry the cart lines over once.
  useEffect(() => {
    if (!fromCart || cartRowsAdded !== null || cartItems.length === 0) return;
    const byId = new Map(options.map((o) => [o.id, o]));
    const fromCartRows = cartItems.flatMap((i) => {
      const o = byId.get(i.productId);
      return o ? [rowFromOption(nextKey.current++, o, i.quantity)] : [];
    });
    if (fromCartRows.length) setRows(fromCartRows);
    setCartRowsAdded(fromCartRows.length);
  }, [fromCart, cartRowsAdded, cartItems, options]);

  const errors = clientErrors ?? (state.status === "invalid" ? state.errors : {});

  // Runs after the error messages render, so the first invalid field exists to receive focus.
  useEffect(() => {
    if (clientErrors || state.status === "invalid") {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    }
    if (state.status === "success") successRef.current?.focus();
  }, [clientErrors, state]);
  const err = (key: string) => errors[key];
  const errorText = (key: string) => {
    const e = err(key);
    return e ? t.errors[e] : undefined;
  };

  if (state.status === "success") {
    const waHref = whatsappLink(t.whatsappMessage.replace("{ref}", state.refNo));
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className="scroll-mt-24 rounded-lg border border-border bg-card p-6 outline-none md:p-8"
      >
        <CircleCheck aria-hidden className="size-8 text-primary" strokeWidth={1.5} />
        <h2 className="mt-4 text-2xl font-semibold">{t.successTitle}</h2>
        <p className="mt-3 text-muted-foreground">{t.successText}</p>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-wide">{state.refNo}</p>
        <p className="mt-4 text-muted-foreground">{t.successNext}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover"
            >
              {t.successWhatsApp}
            </a>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-11 items-center rounded-md border border-border px-5 font-semibold hover:bg-muted"
          >
            {t.newRequest}
          </button>
        </div>
      </div>
    );
  }

  const updateRow = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const onProductInput = (key: number, value: string) => {
    const match = options.find((o) => o.name.toLowerCase() === value.trim().toLowerCase());
    updateRow(
      key,
      match ? { name: match.name, productId: match.id, unit: match.unit } : { name: value, productId: undefined },
    );
  };

  const itemsPayload = rows.map((r) => ({
    productId: r.productId,
    name: r.name,
    quantity: r.quantity,
    unit: r.unit,
  }));

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onSubmit={(e) => {
        const form = new FormData(e.currentTarget);
        const result = quoteSchema.safeParse({
          name: form.get("name"),
          mobile: form.get("mobile"),
          email: form.get("email"),
          businessName: form.get("businessName"),
          deliveryLocation: form.get("deliveryLocation"),
          message: form.get("message"),
          items: itemsPayload,
        });
        if (result.success) {
          setClientErrors(null);
          return;
        }
        e.preventDefault();
        const next: Partial<Record<string, FieldErrorKey>> = {};
        for (const issue of result.error.issues) next[issue.path.join(".")] ??= issue.message as FieldErrorKey;
        setClientErrors(next);
      }}
      className="space-y-10"
    >
      {(clientErrors || state.status === "invalid" || state.status === "error") && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {state.status === "error" && !clientErrors ? t.errors.server : t.errors.summary}
        </p>
      )}

      {/* Honeypot: off-screen and skipped by keyboard and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Website
          <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">{t.itemsSection}</legend>
        <p className="text-sm text-muted-foreground">{t.productHint}</p>
        {Boolean(cartRowsAdded) && (
          <p className="rounded-md bg-muted px-4 py-3 text-sm">{t.fromCart}</p>
        )}
        <datalist id={listId}>
          {options.map((o) => (
            <option key={o.id} value={o.name} />
          ))}
        </datalist>

        <ol className="space-y-3">
          {rows.map((row, i) => {
            const base = `items.${i}`;
            return (
              <li
                key={row.key}
                className="grid grid-cols-[1fr_auto] gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-[1fr_120px_140px_auto] sm:items-start"
              >
                <Field label={t.product} error={errorText(`${base}.name`)} className="col-span-2 sm:col-span-1">
                  {(props) => (
                    <input
                      {...props}
                      list={listId}
                      value={row.name}
                      maxLength={120}
                      onChange={(e) => onProductInput(row.key, e.target.value)}
                    />
                  )}
                </Field>
                <Field label={t.quantity} error={errorText(`${base}.quantity`)}>
                  {(props) => (
                    <input
                      {...props}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={row.quantity}
                      onChange={(e) => updateRow(row.key, { quantity: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={t.unit} error={errorText(`${base}.unit`)}>
                  {(props) => (
                    <input
                      {...props}
                      value={row.unit}
                      placeholder={t.unitPlaceholder}
                      maxLength={40}
                      readOnly={Boolean(row.productId)}
                      className={cn(props.className, row.productId && "bg-muted text-muted-foreground")}
                      onChange={(e) => updateRow(row.key, { unit: e.target.value })}
                    />
                  )}
                </Field>
                <button
                  type="button"
                  onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                  disabled={rows.length === 1}
                  aria-label={`${t.removeItem} ${i + 1}`}
                  className="col-start-2 row-start-1 grid size-11 place-items-center self-end rounded-md text-muted-foreground hover:bg-muted hover:text-destructive disabled:invisible sm:col-start-auto sm:row-start-auto sm:mt-7"
                >
                  <Trash2 aria-hidden className="size-4" strokeWidth={1.5} />
                </button>
              </li>
            );
          })}
        </ol>
        {errorText("items") && <p className="text-sm text-destructive">{errorText("items")}</p>}

        {rows.length < QUOTE_MAX_ITEMS && (
          <button
            type="button"
            onClick={() =>
              setRows((rs) => [...rs, { key: nextKey.current++, name: "", quantity: "", unit: "" }])
            }
            className="inline-flex h-11 items-center gap-2 rounded-md border border-dashed border-border px-4 text-sm font-medium hover:border-primary hover:text-primary"
          >
            <Plus aria-hidden className="size-4" strokeWidth={1.5} />
            {t.addItem}
          </button>
        )}
        <input type="hidden" name="items" value={JSON.stringify(itemsPayload)} />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">{t.contactSection}</legend>
        <Field label={t.name} name="name" error={errorText("name")}>
          {(props) => <input {...props} autoComplete="name" maxLength={80} />}
        </Field>
        <Field label={t.mobile} name="mobile" hint={t.mobileHint} error={errorText("mobile")}>
          {(props) => <input {...props} type="tel" inputMode="tel" autoComplete="tel" maxLength={16} />}
        </Field>
        <Field label={t.email} optional={t.optional} name="email" error={errorText("email")}>
          {(props) => <input {...props} type="email" autoComplete="email" maxLength={120} />}
        </Field>
        <Field label={t.businessName} optional={t.optional} name="businessName" error={errorText("businessName")}>
          {(props) => <input {...props} autoComplete="organization" maxLength={120} />}
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 text-lg font-semibold">{t.deliverySection}</legend>
        <Field label={t.deliveryLocation} name="deliveryLocation" hint={t.deliveryHint} error={errorText("deliveryLocation")}>
          {(props) => <input {...props} autoComplete="street-address" maxLength={160} />}
        </Field>
        <Field label={t.message} optional={t.optional} name="message" error={errorText("message")}>
          {(props) => (
            <textarea {...props} rows={4} maxLength={1000} placeholder={t.messagePlaceholder} className={cn(props.className, "h-auto py-3")} />
          )}
        </Field>
      </fieldset>

      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-md bg-primary px-8 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60 sm:w-auto"
      >
        {pending ? t.submitting : t.submit}
      </button>
    </form>
  );
}

type FieldProps = {
  id: string;
  name?: string;
  className: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
};

/** Label, control, hint and error wired together for screen readers. */
function Field({
  label,
  name,
  hint,
  error,
  optional,
  className,
  children,
}: {
  label: string;
  name?: string;
  hint?: string;
  error?: string;
  optional?: string;
  className?: string;
  children: (props: FieldProps) => React.ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional && <span className="ml-1 font-normal text-muted-foreground">({optional})</span>}
      </label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy,
        className: cn(
          "h-11 w-full rounded-md border bg-card px-3 outline-none transition-colors focus:border-primary",
          error ? "border-destructive" : "border-border",
        ),
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
