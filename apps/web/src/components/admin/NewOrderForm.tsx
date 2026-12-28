"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, MessageCircle, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { NewOrderState } from "@/actions/admin/new-order";
import { lineTotal, rupeesToPaisa } from "@/lib/admin/order-edit";
import { MANUAL_MAX_LINES, manualOrderErrors, manualOrderSchema, type ManualOrderInput } from "@/lib/admin/manual-order";
import { HOME_COUNTRY } from "@/lib/countries";
import { buttonClass, errorProps, Field, inputClass, Section, textareaClass } from "@/components/admin/form";
import { CopyButton } from "@/components/order/CopyButton";
import { cn } from "@/lib/utils";

export type ProductOption = {
  id: string;
  name: string;
  unit: string;
  pricePaisa: number | null;
  inStock: boolean;
  published: boolean;
  category: string;
};

/** The product select's value for an item typed in by hand. */
const OTHER = "other";

type Row = { key: number; productId: string; name: string; unit: string; qtyText: string; priceText: string };

const npr = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const emptyRow = (key: number): Row => ({ key, productId: "", name: "", unit: "", qtyText: "1", priceText: "" });
const optionLabel = (p: ProductOption) =>
  `${p.name} (${p.unit})${p.inStock ? "" : " · out of stock"}${p.published ? "" : " · draft"}`;

/** Quantity as typed; NaN when it isn't a number, so the shared rules report it. */
const quantityOf = (text: string) => (text.trim() === "" ? Number.NaN : Number(text.trim().replace(/,/g, "")));

/**
 * FR-04: staff enter an order a buyer placed on WhatsApp. Checked with the same rules as
 * the server (lib/admin/manual-order.ts); on success the buyer's link is shown once, with
 * a button that sends it to them on WhatsApp.
 */
type FormProps = {
  action: (prev: NewOrderState, formData: FormData) => Promise<NewOrderState>;
  products: ProductOption[];
  countries: { code: string; name: string }[];
};

export function NewOrderForm(props: FormProps) {
  // A new key starts the next order from an empty form, with the action state reset.
  const [round, setRound] = useState(0);
  return <OrderEntry key={round} {...props} onAnother={() => setRound((r) => r + 1)} />;
}

function OrderEntry({ action, products, countries, onAnother }: FormProps & { onAnother: () => void }) {
  const id = useId();
  const [state, dispatch, pending] = useActionState(async (prev: NewOrderState, data: FormData) => {
    const next = await action(prev, data);
    if (next.status === "created") toast.success(`Order ${next.orderNo} saved`);
    return next;
  }, { status: "idle" });
  const [clientErrors, setClientErrors] = useState<Record<string, string> | null>(null);
  const [country, setCountry] = useState(HOME_COUNTRY);
  const [fulfilment, setFulfilment] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [rows, setRows] = useState<Row[]>([emptyRow(0)]);
  const [chargeText, setChargeText] = useState("");
  const nextKey = useRef(1);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);

  const domestic = country === HOME_COUNTRY;
  const effectiveFulfilment = domestic ? fulfilment : "DELIVERY";
  const byId = new Map(products.map((p) => [p.id, p]));
  const categories = [...new Set(products.map((p) => p.category))];

  const errors = clientErrors ?? (state.status === "invalid" ? state.errors : {});
  const err = (path: string) => errors[path];

  // Errors render first, then the first invalid field takes the focus.
  useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
    else formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  }, [state, clientErrors]);

  const lineFigures = rows.map((r) => {
    const quantity = quantityOf(r.qtyText);
    const price = rupeesToPaisa(r.priceText);
    return Number.isFinite(quantity) && quantity > 0 && price !== null ? lineTotal(price, quantity) : null;
  });
  const subtotal = lineFigures.reduce<number>((sum, t) => sum + (t ?? 0), 0);
  const charge = chargeText.trim() ? rupeesToPaisa(chargeText) : null;
  const total = subtotal + (charge ?? 0);

  const updateRow = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function pickProduct(row: Row, value: string) {
    const p = byId.get(value);
    // A catalogue product brings its estimated price; staff change it if they agreed another.
    updateRow(row.key, p ? { productId: value, priceText: p.pricePaisa === null ? "" : String(p.pricePaisa / 100) } : { productId: value });
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? "");
    const order: ManualOrderInput = {
      locale: get("locale") === "ne" ? "ne" : "en",
      country,
      name: get("name"),
      phone: get("phone"),
      email: get("email"),
      fulfilment: effectiveFulfilment,
      address: get("address"),
      city: get("city"),
      region: get("region"),
      postalCode: get("postalCode"),
      preferredDate: get("preferredDate"),
      notes: get("notes"),
      lines: rows.map((r) => ({
        productId: r.productId && r.productId !== OTHER ? r.productId : null,
        name: r.productId === OTHER ? r.name : "",
        unit: r.productId === OTHER ? r.unit : "",
        quantity: quantityOf(r.qtyText),
        unitPricePaisa: rupeesToPaisa(r.priceText) ?? Number.NaN,
      })),
      deliveryChargePaisa: chargeText.trim() ? (rupeesToPaisa(chargeText) ?? Number.NaN) : null,
    };
    const result = manualOrderSchema.safeParse(order);
    const found = result.success ? {} : manualOrderErrors(result.error.issues);
    // A row with no product picked yet reads better as "pick one" than as a name/unit error.
    rows.forEach((r, i) => {
      if (!r.productId) {
        delete found[`lines.${i}.name`];
        delete found[`lines.${i}.unit`];
        found[`lines.${i}.productId`] = "Pick a product, or Other item to type one.";
      }
    });
    if (Object.keys(found).length) {
      setClientErrors(found);
      return;
    }
    setClientErrors(null);
    const formData = new FormData();
    formData.set("order", JSON.stringify(order));
    startTransition(() => dispatch(formData));
  }

  if (state.status === "created") return <Created state={state} onAnother={onAnother} />;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-6">
      {state.status === "error" && (
        <p ref={alertRef} tabIndex={-1} role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive outline-none">
          {state.message}
        </p>
      )}
      {Object.keys(errors).length > 0 && (
        <p role="status" className="text-sm text-destructive">
          Please fix the highlighted fields.
        </p>
      )}

      <Section title="Buyer">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" htmlFor={`${id}-name`} error={err("name")}>
            <input id={`${id}-name`} name="name" maxLength={80} autoComplete="off" className={inputClass} {...errorProps(`${id}-name`, err("name"))} />
          </Field>
          <Field
            label="Mobile"
            htmlFor={`${id}-phone`}
            error={err("phone")}
            hint={domestic ? "The number they messaged from, e.g. 98XXXXXXXX." : "With the country code, e.g. +91 98765 43210."}
          >
            <input id={`${id}-phone`} name="phone" inputMode="tel" maxLength={20} className={inputClass} {...errorProps(`${id}-phone`, err("phone"))} />
          </Field>
          <Field label="Country" htmlFor={`${id}-country`} error={err("country")}>
            <select id={`${id}-country`} value={country} onChange={(e) => setCountry(e.target.value)} className={inputClass}>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Email" optional htmlFor={`${id}-email`} error={err("email")}>
            <input id={`${id}-email`} name="email" type="email" maxLength={120} className={inputClass} {...errorProps(`${id}-email`, err("email"))} />
          </Field>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">Language</legend>
            <p className="text-sm text-muted-foreground">Their order page and your WhatsApp messages use it.</p>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
              {(
                [
                  ["en", "English"],
                  ["ne", "नेपाली (Nepali)"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2">
                  <input type="radio" name="locale" value={value} defaultChecked={value === "en"} className="size-4 accent-primary" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </Section>

      <Section title="Items" description="Prices are per unit, in NPR. A catalogue product brings its estimated price; change it if you agreed another.">
        <ul className="flex flex-col gap-4">
          {rows.map((row, i) => {
            const base = `${id}-line-${row.key}`;
            const product = byId.get(row.productId);
            return (
              <li key={row.key} className="rounded-md border border-border p-4">
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem_10rem]">
                  <Field label={`Item ${i + 1}`} htmlFor={`${base}-product`} error={err(`lines.${i}.productId`)}>
                    <select
                      id={`${base}-product`}
                      value={row.productId}
                      onChange={(e) => pickProduct(row, e.target.value)}
                      className={inputClass}
                      {...errorProps(`${base}-product`, err(`lines.${i}.productId`))}
                    >
                      <option value="">Pick a product…</option>
                      {categories.map((c) => (
                        <optgroup key={c} label={c}>
                          {products
                            .filter((p) => p.category === c)
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {optionLabel(p)}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                      <option value={OTHER}>Other item (type it in)</option>
                    </select>
                  </Field>
                  <Field label="Quantity" htmlFor={`${base}-qty`} error={err(`lines.${i}.quantity`)} hint={product ? product.unit : undefined}>
                    <input
                      id={`${base}-qty`}
                      inputMode="decimal"
                      value={row.qtyText}
                      onChange={(e) => updateRow(row.key, { qtyText: e.target.value })}
                      className={inputClass}
                      {...errorProps(`${base}-qty`, err(`lines.${i}.quantity`))}
                    />
                  </Field>
                  <Field
                    label="Price per unit"
                    htmlFor={`${base}-price`}
                    error={err(`lines.${i}.unitPricePaisa`)}
                    hint={product && product.pricePaisa === null ? "No estimated price set." : undefined}
                  >
                    <input
                      id={`${base}-price`}
                      inputMode="decimal"
                      value={row.priceText}
                      onChange={(e) => updateRow(row.key, { priceText: e.target.value })}
                      className={inputClass}
                      {...errorProps(`${base}-price`, err(`lines.${i}.unitPricePaisa`))}
                    />
                  </Field>
                </div>
                {row.productId === OTHER && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
                    <Field label="Item name" htmlFor={`${base}-name`} error={err(`lines.${i}.name`)}>
                      <input
                        id={`${base}-name`}
                        value={row.name}
                        maxLength={120}
                        onChange={(e) => updateRow(row.key, { name: e.target.value })}
                        className={inputClass}
                        {...errorProps(`${base}-name`, err(`lines.${i}.name`))}
                      />
                    </Field>
                    <Field label="Unit" htmlFor={`${base}-unit`} error={err(`lines.${i}.unit`)} hint="e.g. kg, bag, piece">
                      <input
                        id={`${base}-unit`}
                        value={row.unit}
                        maxLength={40}
                        onChange={(e) => updateRow(row.key, { unit: e.target.value })}
                        className={inputClass}
                        {...errorProps(`${base}-unit`, err(`lines.${i}.unit`))}
                      />
                    </Field>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between gap-4">
                  {rows.length > 1 ? (
                    <button type="button" onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))} className={cn(buttonClass.ghost, "-ml-3")}>
                      <Trash2 aria-hidden className="size-4" strokeWidth={1.75} />
                      Remove<span className="sr-only"> item {i + 1}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <p className="text-sm tabular-nums">{lineFigures[i] !== null ? npr(lineFigures[i]!) : "—"}</p>
                </div>
              </li>
            );
          })}
        </ul>
        {err("lines") && <p className="mt-3 text-sm text-destructive">{err("lines")}</p>}
        {rows.length < MANUAL_MAX_LINES && (
          <button type="button" onClick={() => setRows((rs) => [...rs, emptyRow(nextKey.current++)])} className={cn(buttonClass.outline, "mt-4")}>
            <Plus aria-hidden className="size-4" strokeWidth={1.75} />
            Add another item
          </button>
        )}
      </Section>

      <Section title="Delivery">
        <div className="flex flex-col gap-5">
          {domestic ? (
            <fieldset>
              <legend className="text-sm font-medium">Delivery or pickup</legend>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                {(
                  [
                    ["DELIVERY", "Delivery"],
                    ["PICKUP", "Pickup from Kapilvastu"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2">
                    <input type="radio" checked={fulfilment === value} onChange={() => setFulfilment(value)} className="size-4 accent-primary" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="text-sm text-muted-foreground">Orders abroad are delivered; pickup is only in Nepal.</p>
          )}

          {effectiveFulfilment === "DELIVERY" &&
            (domestic ? (
              <Field label="Delivery location" htmlFor={`${id}-address`} error={err("address")} hint="Municipality, ward, tole and district.">
                <input id={`${id}-address`} name="address" maxLength={200} className={inputClass} {...errorProps(`${id}-address`, err("address"))} />
              </Field>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Address" htmlFor={`${id}-address`} error={err("address")} className="sm:col-span-2">
                  <input id={`${id}-address`} name="address" maxLength={200} className={inputClass} {...errorProps(`${id}-address`, err("address"))} />
                </Field>
                <Field label="City" htmlFor={`${id}-city`} error={err("city")}>
                  <input id={`${id}-city`} name="city" maxLength={80} className={inputClass} {...errorProps(`${id}-city`, err("city"))} />
                </Field>
                <Field label="State or region" optional htmlFor={`${id}-region`} error={err("region")}>
                  <input id={`${id}-region`} name="region" maxLength={80} className={inputClass} />
                </Field>
                <Field label="Postal code" optional htmlFor={`${id}-postalCode`} error={err("postalCode")}>
                  <input id={`${id}-postalCode`} name="postalCode" maxLength={20} className={inputClass} />
                </Field>
              </div>
            ))}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label={effectiveFulfilment === "PICKUP" ? "Pickup charge" : domestic ? "Delivery charge" : "Freight charge"}
              optional
              htmlFor={`${id}-charge`}
              error={err("deliveryChargePaisa")}
              hint={domestic ? "In NPR. Leave empty if not agreed yet." : "In NPR. Leave empty and the order waits for you to confirm it, like a website order from abroad."}
            >
              <input
                id={`${id}-charge`}
                inputMode="decimal"
                value={chargeText}
                onChange={(e) => setChargeText(e.target.value)}
                className={inputClass}
                {...errorProps(`${id}-charge`, err("deliveryChargePaisa"))}
              />
            </Field>
            <Field label="Preferred date" optional htmlFor={`${id}-date`} error={err("preferredDate")}>
              <input id={`${id}-date`} name="preferredDate" type="date" className={inputClass} {...errorProps(`${id}-date`, err("preferredDate"))} />
            </Field>
          </div>

          <Field label="Notes" optional htmlFor={`${id}-notes`} error={err("notes")} hint="Anything agreed in the chat: landmark, timing, discounts.">
            <textarea id={`${id}-notes`} name="notes" maxLength={500} className={cn(textareaClass, "min-h-20")} />
          </Field>
        </div>
      </Section>

      <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 md:p-6">
        <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-sm tabular-nums">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="text-right">{npr(subtotal)}</dd>
          <dt className="text-muted-foreground">{domestic ? "Delivery" : "Freight"}</dt>
          <dd className="text-right">{charge !== null ? npr(charge) : "To be confirmed"}</dd>
          <dt className="font-medium">Total</dt>
          <dd className="text-right text-base font-semibold">{npr(total)}</dd>
        </dl>
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Saving…" : "Save order"}
        </button>
      </div>
    </form>
  );
}

/** Shown once: the buyer's link can't be shown again later (only its hash is stored). */
function Created({ state, onAnother }: { state: Extract<NewOrderState, { status: "created" }>; onAnother: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <section className="rounded-lg border border-border bg-card p-4 sm:p-5 md:p-6">
      <h2 ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold outline-none">
        <CheckCircle2 aria-hidden className="size-5 text-primary" strokeWidth={1.75} />
        Order {state.orderNo} saved
      </h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Send the buyer their order page now. That is where they pay by QR, send the transaction ID and, once paid, find
        their invoice. This link is shown only once; if it gets lost, make a new one on the order page.
      </p>
      <label htmlFor="buyer-link" className="mt-5 block text-sm font-medium">
        Buyer&apos;s link
      </label>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input id="buyer-link" readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} className={cn(inputClass, "font-mono text-sm")} />
        <CopyButton value={state.link} labels={{ copy: "Copy link", copied: "Copied", failed: "Couldn't copy. Select the link and copy it by hand." }} className="shrink-0" />
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={state.whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClass.primary}>
          <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
          Send to buyer on WhatsApp
        </a>
        <Link href={`/admin/orders/${state.id}`} className={buttonClass.outline}>
          Open the order
        </Link>
        <button type="button" onClick={onAnother} className={buttonClass.ghost}>
          Add another order
        </button>
      </div>
    </section>
  );
}
