"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { savePrices } from "@/actions/admin/price-table";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { buttonClass, inputClass } from "@/components/admin/form";
import {
  checkDraft,
  draftOf,
  isBigPriceChange,
  type CheckedDraft,
  type PriceDraft,
  type PriceEdit,
  type PriceRow,
  type PriceValues,
} from "@/lib/admin/price-table";
import { formatNpr } from "@/lib/format";
import { cn } from "@/lib/utils";

type Category = { id: string; name: string };
type Filters = { q: string; category: string };
type Column = "price" | "minOrder";

const nprText = (paisa: number | null) => (paisa === null ? "Ask for price" : formatNpr(paisa / 100, "en"));
const qtyText = (qty: number | null) => (qty === null ? "none" : qty.toLocaleString("en-IN"));
/** The same record without one key. */
function without<T>(all: Record<string, T>, key: string): Record<string, T> {
  const next = { ...all };
  delete next[key];
  return next;
}

const valuesOf = (r: PriceRow): PriceValues => ({ pricePaisa: r.pricePaisa, minOrderQty: r.minOrderQty, inStock: r.inStock });

/**
 * Admin → Products → Prices: every product's price, minimum order and stock in one table,
 * edited in place and saved together. Changed rows are marked with what they were; nothing
 * is saved until "Save changes", and leaving with unsaved changes asks first.
 */
export function PriceTable({
  rows,
  total,
  categories,
  filters,
}: {
  rows: PriceRow[];
  total: number;
  categories: Category[];
  filters: Filters;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, PriceDraft>>({});
  // Values saved here that the page hasn't reloaded yet, so a saved row doesn't flash its old price.
  const [saved, setSaved] = useState<Record<string, PriceValues>>({});
  const [serverErrors, setServerErrors] = useState<Record<string, Partial<Record<Column, string>>>>({});
  // What the save bar says after a try: what to fix, or what wasn't saved. A successful save is a toast.
  const [notice, setNotice] = useState<{ tone: "error"; text: string } | null>(null);
  // Asked in a dialog: leaving with unsaved changes (to `to`; a filter form is reset on Stay), or discarding them.
  const [leave, setLeave] = useState<{ to: string; form?: HTMLFormElement } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, startSaving] = useTransition();
  const inputs = useRef(new Map<string, HTMLInputElement>());

  // Fresh rows from the server (after a save or a new filter) replace what this page kept.
  const [seenRows, setSeenRows] = useState(rows);
  if (seenRows !== rows) {
    setSeenRows(rows);
    setSaved({});
    setDrafts({});
    setServerErrors({});
    setShowErrors(false);
  }

  const baseOf = (r: PriceRow) => saved[r.id] ?? valuesOf(r);

  const checked = useMemo(() => {
    const out = new Map<string, CheckedDraft>();
    for (const r of rows) {
      const d = drafts[r.id];
      if (d) out.set(r.id, checkDraft(saved[r.id] ?? valuesOf(r), d));
    }
    return out;
  }, [rows, drafts, saved]);

  const isChanged = (id: string) => {
    const c = checked.get(id);
    return c !== undefined && (!c.ok || c.changed.length > 0);
  };
  const changedIds = rows.filter((r) => isChanged(r.id)).map((r) => r.id);
  const invalidIds = changedIds.filter((id) => checked.get(id)?.ok === false);
  const dirty = changedIds.length > 0;

  // Leaving with unsaved changes asks first: links in the admin open the dialog below; closing
  // or reloading the tab gets the browser's own question (a page can't replace that one).
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation(); // before the link's own handler
      setLeave({ to: link.href });
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  function edit(row: PriceRow, patch: Partial<PriceDraft>) {
    setDrafts((all) => ({ ...all, [row.id]: { ...(all[row.id] ?? draftOf(baseOf(row))), ...patch } }));
    setServerErrors((all) => (all[row.id] ? without(all, row.id) : all));
  }

  function undo(id: string) {
    setDrafts((all) => without(all, id));
  }

  /** Enter moves down a row in the same column, as in a spreadsheet. */
  function onFieldKey(e: KeyboardEvent<HTMLInputElement>, column: Column, index: number) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const next = inputs.current.get(`${column}:${index + (e.shiftKey ? -1 : 1)}`);
    next?.focus();
    next?.select();
  }

  function focusRow(id: string) {
    const c = checked.get(id);
    const column: Column = c && !c.ok && !c.errors.price ? "minOrder" : "price";
    const index = rows.findIndex((r) => r.id === id);
    inputs.current.get(`${column}:${index}`)?.focus();
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!dirty || saving) return;
    if (invalidIds.length > 0) {
      setShowErrors(true);
      setNotice({ tone: "error", text: fixText(invalidIds.length) });
      focusRow(invalidIds[0]);
      return;
    }
    const edits: PriceEdit[] = rows
      .filter((r) => changedIds.includes(r.id))
      .map((r) => ({ id: r.id, ...drafts[r.id], was: baseOf(r) }));

    startSaving(async () => {
      const result = await savePrices(edits);
      if (!result.ok) {
        setServerErrors(result.errors ?? {});
        setShowErrors(true);
        setNotice({ tone: "error", text: result.message });
        const first = Object.keys(result.errors ?? {})[0];
        if (first) focusRow(first);
        return;
      }
      const skipped = new Map(result.skipped.map((s) => [s.id, s.current]));
      const next: Record<string, PriceValues> = { ...saved };
      for (const ed of edits) {
        const c = checked.get(ed.id);
        if (skipped.has(ed.id)) {
          const current = skipped.get(ed.id);
          if (current) next[ed.id] = current;
        } else if (c?.ok) next[ed.id] = c.values;
      }
      setSaved(next);
      setDrafts({});
      setShowErrors(false);
      const names = rows.filter((r) => skipped.has(r.id)).map((r) => r.nameEn);
      if (result.saved > 0) {
        toast.success(`Saved ${result.saved === 1 ? "1 product" : `${result.saved} products`}. The website shows the new prices.`, {
          duration: 6000,
        });
      }
      // Rows someone else changed meanwhile: named in the save bar until the next edit.
      setNotice(
        names.length
          ? {
              tone: "error",
              text: `Not saved, changed by someone else while you were editing: ${names.join(", ")}. Their latest values are shown; enter your change again if it's still needed.`,
            }
          : null,
      );
      router.refresh();
    });
  }

  function discard() {
    setDrafts({});
    setServerErrors({});
    setShowErrors(false);
    setNotice(null);
    setDiscarding(false);
  }

  function applyFilters(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(e.currentTarget)) {
      if (typeof value === "string" && value.trim() !== "") params.set(key, value.trim());
    }
    const qs = params.toString();
    const to = qs ? `/admin/products/prices?${qs}` : "/admin/products/prices";
    if (dirty) setLeave({ to, form: e.currentTarget });
    else router.push(to);
  }

  function goOn(to: string) {
    setLeave(null);
    const url = new URL(to, window.location.href);
    if (url.origin === window.location.origin) router.push(url.pathname + url.search + url.hash);
    else window.location.assign(url.href);
  }

  function stay() {
    leave?.form?.reset(); // the search and category go back to the list that is shown
    setLeave(null);
  }

  const changedText = changedIds.length === 1 ? "1 product" : `${changedIds.length} products`;

  const groups = useMemo(() => {
    const out: { name: string; rows: { row: PriceRow; index: number }[] }[] = [];
    rows.forEach((row, index) => {
      const last = out.at(-1);
      if (last?.name === row.categoryName) last.rows.push({ row, index });
      else out.push({ name: row.categoryName, rows: [{ row, index }] });
    });
    return out;
  }, [rows]);

  const filtered = Boolean(filters.q || filters.category);

  return (
    <>
      <form
        key={`${filters.q}|${filters.category}`}
        onSubmit={applyFilters}
        role="search"
        aria-label="Filter the price list"
        className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]"
      >
        <label className="relative col-span-2 sm:col-span-1">
          <span className="sr-only">Search products</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input name="q" type="search" defaultValue={filters.q} placeholder="Name or URL name" className={cn(inputClass, "pl-9")} />
        </label>
        <label className="min-w-0">
          <span className="sr-only">Category</span>
          <select
            name="category"
            defaultValue={filters.category}
            className={inputClass}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonClass.outline}>
          Filter
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <p>
          {total > rows.length
            ? `Showing the first ${rows.length} of ${total} products. Pick a category or search to see the rest.`
            : `${total} ${total === 1 ? "product" : "products"}${filtered ? " match" : ""}. Empty price means “Ask for price”; Enter moves down.`}
        </p>
        {filtered && (
          <Link href="/admin/products/prices" className="inline-flex items-center gap-1 text-primary hover:underline">
            <X aria-hidden className="size-4" />
            Clear filters
          </Link>
        )}
      </div>

      {/* Room for the save bar, so it never covers the last rows. */}
      <form onSubmit={save} noValidate className={cn((dirty || notice) && "pb-28 sm:pb-20")}>
        <div className="mt-4 overflow-hidden rounded-lg border border-border bg-card">
          {rows.length === 0 ? (
            <p className="px-5 py-12 text-center text-muted-foreground">
              {filtered ? "No products match these filters." : "No products yet."}
            </p>
          ) : (
            <table className="w-full text-sm">
              <caption className="sr-only">Prices, minimum orders and stock</caption>
              <thead className="hidden border-b border-border text-left text-muted-foreground md:table-header-group">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Product</th>
                  <th scope="col" className="w-44 px-4 py-3 text-right font-medium">Price (NPR)</th>
                  <th scope="col" className="w-36 px-4 py-3 text-right font-medium">Min. order</th>
                  <th scope="col" className="w-24 px-4 py-3 text-center font-medium">In stock</th>
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.name} className="border-b border-border last:border-b-0">
                  <tr className="block md:table-row">
                    <th
                      colSpan={4}
                      scope="colgroup"
                      className="block bg-muted px-4 py-2 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase md:table-cell"
                    >
                      {g.name}
                    </th>
                  </tr>
                  {g.rows.map(({ row, index }) => (
                    <Row
                      key={row.id}
                      row={row}
                      index={index}
                      base={baseOf(row)}
                      draft={drafts[row.id] ?? draftOf(baseOf(row))}
                      check={checked.get(row.id)}
                      changed={isChanged(row.id)}
                      showErrors={showErrors}
                      serverErrors={serverErrors[row.id]}
                      disabled={saving}
                      register={(column, el) => {
                        const key = `${column}:${index}`;
                        if (el) inputs.current.set(key, el);
                        else inputs.current.delete(key);
                      }}
                      onEdit={(patch) => edit(row, patch)}
                      onUndo={() => undo(row.id)}
                      onFieldKey={(e, column) => onFieldKey(e, column, index)}
                    />
                  ))}
                </tbody>
              ))}
            </table>
          )}
        </div>

        <p role="status" className="sr-only">
          {notice?.text}
        </p>
        {(dirty || notice) && (
          // Fixed, not sticky: a message appearing in the table can't move Save from under the pointer.
          // Its left edge matches the admin sidebar's width, open or shrunk to icons
          // (app/(admin)/admin/(panel)/layout.tsx).
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] md:left-[240px] md:px-10 sidebar-collapsed:left-[4.5rem]">
            <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 md:mx-0">
              <p
                aria-hidden
                className={cn(
                  "min-w-0 flex-1 basis-64 text-sm",
                  notice ? "text-destructive" : "text-foreground",
                )}
              >
                {notice?.text ?? `${changedText} changed, not saved yet.`}
              </p>
              {dirty && (
                <div className="ml-auto flex shrink-0 gap-2">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setDiscarding(true)}
                    disabled={saving}
                    className={buttonClass.outline}
                  >
                    Discard
                  </button>
                  <button type="submit" disabled={saving} className={buttonClass.primary}>
                    {saving ? "Saving…" : `Save ${changedIds.length === 1 ? "1 change" : `${changedIds.length} changes`}`}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </form>

      <ConfirmDialog
        open={leave !== null}
        onClose={stay}
        onConfirm={() => leave && goOn(leave.to)}
        title="Leave without saving?"
        confirmLabel="Leave"
        cancelLabel="Stay"
      >
        Your changes to {changedText} in the price table aren&apos;t saved yet. Leave and they are lost.
      </ConfirmDialog>
      <ConfirmDialog
        open={discarding}
        onClose={() => setDiscarding(false)}
        onConfirm={discard}
        title={`Discard your changes to ${changedText}?`}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
      >
        The table goes back to the saved prices.
      </ConfirmDialog>
    </>
  );
}

/**
 * The line under a box in a changed row ("was NPR 3,100", or what to fix). Every box of a
 * changed row keeps the line even when empty, so a message appearing when staff leave a box
 * never moves the rows below while they click.
 */
function Note({ id, show, className, children }: { id: string; show: boolean; className?: string; children: ReactNode }) {
  if (!show) return null;
  return (
    <span id={id} className={cn("mt-1 block min-h-4 text-xs text-muted-foreground", className)}>
      {children}
    </span>
  );
}

const fixText = (n: number) => `Fix ${n === 1 ? "the entry" : `${n} entries`} marked in red, then save.`;

function Row({
  row,
  index,
  base,
  draft,
  check,
  changed,
  showErrors,
  serverErrors,
  disabled,
  register,
  onEdit,
  onUndo,
  onFieldKey,
}: {
  row: PriceRow;
  index: number;
  base: PriceValues;
  draft: PriceDraft;
  check: CheckedDraft | undefined;
  changed: boolean;
  showErrors: boolean;
  serverErrors: Partial<Record<Column, string>> | undefined;
  disabled: boolean;
  register: (column: Column, el: HTMLInputElement | null) => void;
  onEdit: (patch: Partial<PriceDraft>) => void;
  onUndo: () => void;
  onFieldKey: (e: KeyboardEvent<HTMLInputElement>, column: Column) => void;
}) {
  const errors = check && !check.ok ? check.errors : {};
  // A mistake shows once staff leave the box or try to save, not while they are still typing;
  // it takes the line the row already keeps under the box, so nothing below moves.
  const [touched, setTouched] = useState<Record<Column, boolean>>({ price: false, minOrder: false });
  const errorFor = (c: Column) => serverErrors?.[c] ?? (showErrors || touched[c] ? errors[c] : undefined);
  const values = check?.ok ? check.values : null;
  const priceChanged = check?.ok && check.changed.includes("price");
  const minChanged = check?.ok && check.changed.includes("minOrder");
  const big = priceChanged && isBigPriceChange(base.pricePaisa, values!.pricePaisa);

  const field = (column: Column) => {
    const id = `${column}-${row.id}`;
    const error = errorFor(column);
    const isPrice = column === "price";
    const wasChanged = isPrice ? priceChanged : minChanged;
    const note = error ? (
      <span className="text-destructive">{error}</span>
    ) : wasChanged ? (
      <>
        <span>was {isPrice ? nprText(base.pricePaisa) : qtyText(base.minOrderQty)}</span>
        {isPrice && big && (
          <span className="block font-medium text-accent">
            {values!.pricePaisa! > base.pricePaisa! ? "Check: over double" : "Check: under half"}
          </span>
        )}
      </>
    ) : null;
    return (
      <td className="min-w-0 md:px-4 md:py-3 md:align-top">
        <label htmlFor={id} className="mb-1 block text-xs text-muted-foreground md:sr-only">
          {isPrice ? "Price (NPR)" : "Min. order"}
          <span className="sr-only"> for {row.nameEn}</span>
        </label>
        <input
          ref={(el) => register(column, el)}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={isPrice ? draft.price : draft.minOrder}
          placeholder={isPrice ? "Ask for price" : "None"}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          onChange={(e) => onEdit(isPrice ? { price: e.target.value } : { minOrder: e.target.value })}
          onBlur={() => setTouched((t) => (t[column] ? t : { ...t, [column]: true }))}
          onKeyDown={(e) => onFieldKey(e, column)}
          className={cn(inputClass, "text-right tabular-nums", wasChanged && !error && "border-primary")}
        />
        <Note id={`${id}-note`} show={changed} className="md:text-right">
          {note}
        </Note>
      </td>
    );
  };

  return (
    <tr
      data-row={index}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4.5rem] items-start gap-x-3 gap-y-2 border-t border-border px-4 py-3 md:table-row md:p-0",
        changed && "bg-primary-soft",
      )}
    >
      <td className="col-span-3 min-w-0 md:px-4 md:py-3 md:align-top">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/admin/products/${row.id}`} className="font-medium hover:text-primary hover:underline">
              {row.nameEn}
            </Link>
            {row.status === "DRAFT" && (
              <span className="ml-2 rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground">Draft</span>
            )}
            <span className="block text-muted-foreground">
              {row.nameNe && (
                <span lang="ne" className="mr-2">
                  {row.nameNe}
                </span>
              )}
              per {row.unit}
            </span>
          </div>
          {changed && (
            <button
              type="button"
              onClick={onUndo}
              disabled={disabled}
              className={cn(buttonClass.ghost, "-my-2 -mr-3 shrink-0 px-3 text-sm")}
            >
              <RotateCcw aria-hidden className="size-4" strokeWidth={1.5} />
              Undo
              <span className="sr-only"> changes to {row.nameEn}</span>
            </button>
          )}
        </div>
      </td>
      {field("price")}
      {field("minOrder")}
      <td className="md:px-4 md:py-3 md:text-center md:align-top">
        <label htmlFor={`stock-${row.id}`} className="mb-1 block text-xs text-muted-foreground md:sr-only">
          In stock<span className="sr-only">: {row.nameEn}</span>
        </label>
        <span className="flex h-11 items-center md:justify-center">
          <input
            id={`stock-${row.id}`}
            type="checkbox"
            checked={draft.inStock}
            disabled={disabled}
            aria-describedby={check?.ok && check.changed.includes("inStock") ? `stock-${row.id}-note` : undefined}
            onChange={(e) => onEdit({ inStock: e.target.checked })}
            className="size-5 accent-primary"
          />
        </span>
        <Note id={`stock-${row.id}-note`} show={changed} className="md:text-center">
          {check?.ok && check.changed.includes("inStock") ? `was ${base.inStock ? "in stock" : "out"}` : null}
        </Note>
      </td>
    </tr>
  );
}
