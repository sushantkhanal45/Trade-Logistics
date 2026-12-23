"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Pencil, Trash2, Undo2 } from "lucide-react";
import type { OrderActionState } from "@/actions/admin/orders";
import { lineTotal, MAX_QUANTITY, rupeesToPaisa } from "@/lib/admin/order-edit";
import type { OrderStatus } from "@/lib/admin/order-workflow";
import { buttonClass, errorProps, Field, inputClass, textareaClass } from "@/components/admin/form";
import { cn } from "@/lib/utils";

type Line = { lineId: string; name: string; unit: string; quantity: number; unitPricePaisa: number };
type Row = Line & { qtyText: string; priceText: string; removed: boolean };

const npr = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const rupeesText = (paisa: number) => String(paisa / 100);

const toRows = (lines: readonly Line[]): Row[] =>
  lines.map((l) => ({ ...l, qtyText: String(l.quantity), priceText: rupeesText(l.unitPricePaisa), removed: false }));

function parseQty(text: string): number | null {
  const v = Number(text.trim().replace(/,/g, ""));
  return text.trim() !== "" && Number.isFinite(v) && v > 0 && v <= MAX_QUANTITY ? v : null;
}

/**
 * FR-16: correct quantities and prices, or remove a line, before payment is confirmed.
 * The server recalculates everything and logs the change with the reason.
 */
export function OrderItemsEditor({
  action,
  status,
  lines,
  deliveryChargePaisa,
  totalPaisa,
  paymentReported,
}: {
  action: (prev: OrderActionState, formData: FormData) => Promise<OrderActionState>;
  status: OrderStatus;
  lines: Line[];
  deliveryChargePaisa: number;
  totalPaisa: number;
  /** The buyer already sent a payment ID: warn that the amount they paid may now differ. */
  paymentReported: boolean;
}) {
  const id = useId();
  const [state, dispatch, pending] = useActionState(action, { status: "idle" });
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>(() => toRows(lines));
  const [showErrors, setShowErrors] = useState(false);
  const [reason, setReason] = useState("");
  const alertRef = useRef<HTMLParagraphElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);

  // A successful save closes the editor; the page then shows the corrected order.
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "saved") {
      setOpen(false);
      setShowErrors(false);
      setReason("");
    }
  }
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") alertRef.current?.focus();
    if (state.status === "saved") openButtonRef.current?.focus();
  }, [state]);

  function start() {
    setRows(toRows(lines)); // always start from what the order holds now
    setShowErrors(false);
    setOpen(true);
  }

  const update = (lineId: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.lineId === lineId ? { ...r, ...patch } : r)));

  const checked = rows.map((r) => {
    const quantity = parseQty(r.qtyText);
    const unitPricePaisa = rupeesToPaisa(r.priceText);
    return {
      row: r,
      quantity,
      unitPricePaisa,
      qtyError: quantity === null ? `Enter a quantity above 0.` : undefined,
      priceError: unitPricePaisa === null ? "Enter a price in rupees, e.g. 1500 or 1500.50." : undefined,
    };
  });
  const kept = checked.filter((c) => !c.row.removed);
  const valid = kept.every((c) => c.quantity !== null && c.unitPricePaisa !== null);
  const subtotal = kept.reduce((sum, c) => sum + (c.quantity !== null && c.unitPricePaisa !== null ? lineTotal(c.unitPricePaisa, c.quantity) : 0), 0);
  const newTotal = subtotal + deliveryChargePaisa;
  const reasonError = reason.trim() ? undefined : "Say why, so the team and the buyer know.";

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setShowErrors(true);
    if (!valid || kept.length === 0 || reasonError) {
      requestAnimationFrame(() => (e.target as HTMLFormElement).querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      return;
    }
    const formData = new FormData();
    formData.set("from", status);
    formData.set("intent", "editItems");
    formData.set("seenTotalPaisa", String(totalPaisa));
    formData.set("reason", reason);
    formData.set("lines", JSON.stringify(kept.map((c) => ({ lineId: c.row.lineId, quantity: c.quantity, unitPricePaisa: c.unitPricePaisa }))));
    startTransition(() => dispatch(formData));
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-4">
        <button ref={openButtonRef} type="button" onClick={start} className={buttonClass.outline}>
          <Pencil aria-hidden className="size-4" strokeWidth={1.75} />
          Correct items
        </button>
        <p aria-live="polite" className="text-sm text-primary">
          {state.status === "saved" && !pending ? state.message : ""}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 border-t border-border px-5 py-5">
      <div>
        <h3 className="font-semibold">Correct items</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Change a quantity or price, or remove an item. Prices are per unit, in NPR. The buyer sees the new total on their
          order page, and the invoice will use it.
        </p>
      </div>

      {(state.status === "invalid" || state.status === "error") && (
        <p ref={alertRef} tabIndex={-1} role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive outline-none">
          {state.message}
        </p>
      )}

      <ul className="flex flex-col gap-4">
        {checked.map(({ row, quantity, unitPricePaisa, qtyError, priceError }) => {
          const base = `${id}-${row.lineId}`;
          const showQty = showErrors && !row.removed ? qtyError : undefined;
          const showPrice = showErrors && !row.removed ? priceError : undefined;
          return (
            <li key={row.lineId} className={cn("rounded-md border border-border p-4", row.removed && "bg-muted")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className={cn("font-medium", row.removed && "text-muted-foreground line-through")}>
                  {row.name} <span className="font-normal text-muted-foreground">({row.unit})</span>
                </p>
                <p className="text-sm tabular-nums">
                  {row.removed ? "Removed" : quantity !== null && unitPricePaisa !== null ? npr(lineTotal(unitPricePaisa, quantity)) : "—"}
                </p>
              </div>
              {!row.removed && (
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Field label="Quantity" htmlFor={`${base}-qty`} error={showQty} hint={row.quantity !== quantity ? `Was ${row.quantity}` : undefined}>
                    <input
                      id={`${base}-qty`}
                      inputMode="decimal"
                      value={row.qtyText}
                      onChange={(e) => update(row.lineId, { qtyText: e.target.value })}
                      className={inputClass}
                      {...errorProps(`${base}-qty`, showQty)}
                    />
                  </Field>
                  <Field
                    label="Price per unit (NPR)"
                    htmlFor={`${base}-price`}
                    error={showPrice}
                    hint={row.unitPricePaisa !== unitPricePaisa ? `Was ${npr(row.unitPricePaisa)}` : undefined}
                  >
                    <input
                      id={`${base}-price`}
                      inputMode="decimal"
                      value={row.priceText}
                      onChange={(e) => update(row.lineId, { priceText: e.target.value })}
                      className={inputClass}
                      {...errorProps(`${base}-price`, showPrice)}
                    />
                  </Field>
                </div>
              )}
              <button type="button" onClick={() => update(row.lineId, { removed: !row.removed })} className={cn(buttonClass.ghost, "mt-2 -ml-3")}>
                {row.removed ? <Undo2 aria-hidden className="size-4" strokeWidth={1.75} /> : <Trash2 aria-hidden className="size-4" strokeWidth={1.75} />}
                {row.removed ? "Keep this item" : "Remove this item"}
                <span className="sr-only">: {row.name}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {showErrors && kept.length === 0 && (
        <p className="text-sm text-destructive">An order needs at least one item. To drop everything, cancel the order.</p>
      )}

      <dl className="ml-auto grid w-full max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm tabular-nums">
        <dt className="text-muted-foreground">New subtotal</dt>
        <dd className="text-right">{npr(subtotal)}</dd>
        {deliveryChargePaisa > 0 && (
          <>
            <dt className="text-muted-foreground">Delivery/freight (unchanged)</dt>
            <dd className="text-right">{npr(deliveryChargePaisa)}</dd>
          </>
        )}
        <dt className="font-medium">New total</dt>
        <dd className="text-right font-semibold">{npr(newTotal)}</dd>
        <dt className="text-muted-foreground">Was</dt>
        <dd className="text-right text-muted-foreground">{npr(totalPaisa)}</dd>
      </dl>

      {paymentReported && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
          The buyer already sent a payment ID. After correcting, check the amount they paid matches the new total before
          you confirm the payment.
        </p>
      )}

      <Field label="Reason" htmlFor={`${id}-reason`} error={showErrors ? reasonError : undefined} hint="e.g. Discount agreed on WhatsApp; only 2 bags in stock.">
        <textarea
          id={`${id}-reason`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={1000}
          className={cn(textareaClass, "min-h-20")}
          {...errorProps(`${id}-reason`, showErrors ? reasonError : undefined)}
        />
      </Field>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Saving…" : "Save corrections"}
        </button>
        <button type="button" onClick={() => setOpen(false)} disabled={pending} className={buttonClass.outline}>
          Cancel
        </button>
      </div>
    </form>
  );
}
