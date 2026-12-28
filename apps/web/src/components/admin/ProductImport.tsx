"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { previewImport, runImport, type ImportState } from "@/actions/admin/product-import";
import type { PlannedRow } from "@/lib/admin/product-import";
import { buttonClass } from "./form";
import { cn } from "@/lib/utils";

/** Long files: show this many rows per list, then a count. */
const LIST_LIMIT = 100;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

export function ProductImport() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [state, dispatch, pending] = useActionState(async (prev: ImportState, data: FormData) => {
    if (data.get("intent") !== "run") return previewImport(prev, data);
    const next = await runImport(prev, data);
    if (next.status === "done") {
      toast.success(`Imported: ${plural(next.created, "new product")}, ${plural(next.updated, "product")} updated.`, {
        duration: 8000,
        action: { label: "See products", onClick: () => router.push("/admin/products") },
      });
    }
    return next;
  }, { status: "idle" });

  // Submitted by hand: React resets a form after an action, which would empty the
  // file input between the preview and the import.
  const submit = (intent: "preview" | "run") => {
    if (!formRef.current) return;
    const data = new FormData(formRef.current);
    data.set("intent", intent);
    startTransition(() => dispatch(data));
  };
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submit("preview");
  };

  // After an import (told in a toast) the file box is emptied and focused, ready for the next file.
  useEffect(() => {
    if (state.status === "idle") return;
    if (state.status === "done") {
      if (fileRef.current) fileRef.current.value = "";
      fileRef.current?.focus();
    } else resultRef.current?.focus();
  }, [state]);

  const plan = state.status === "preview" ? state.plan : null;
  const ready = plan?.ok && plan.rowErrors.length === 0 && plan.counts.create + plan.counts.update > 0;

  return (
    <div className="mt-8 flex flex-col gap-6">
      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold">1. Download</h2>
        <p className="mt-1 max-w-[65ch] text-muted-foreground">
          Edit the current list in Excel to change many products at once, or start from the template for new ones. Keep the
          url_name of a product to update it; a new url_name adds a new product.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="/admin/products/export" className={buttonClass.outline} download>
            <Download aria-hidden className="size-5" strokeWidth={1.5} />
            All products
          </a>
          <a href="/admin/products/export?template=1" className={buttonClass.ghost} download>
            <FileSpreadsheet aria-hidden className="size-5" strokeWidth={1.5} />
            Blank template
          </a>
        </div>
        <details className="mt-5 text-sm">
          <summary className="-my-3 cursor-pointer py-3 font-medium text-primary">How each column is read</summary>
          <dl className="mt-3 grid max-w-[75ch] grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[10rem_1fr]">
            <ColumnHelp name="url_name">How a row finds its product. Left empty, it is made from name_en.</ColumnHelp>
            <ColumnHelp name="name_en, category, unit">Required for a new product. Category is its URL name or English name.</ColumnHelp>
            <ColumnHelp name="price_npr">Per unit, like 3250 or 3250.50. Empty means “Ask for price”.</ColumnHelp>
            <ColumnHelp name="real_price">yes: buyers see it as the price. no: as an estimated price. Empty keeps the current value; new products are estimates.</ColumnHelp>
            <ColumnHelp name="in_stock, quote_only, export">yes or no. Empty keeps the current value.</ColumnHelp>
            <ColumnHelp name="status">published or draft. New products are drafts unless you say otherwise.</ColumnHelp>
            <ColumnHelp name="Any column">Leave a column out of the file and it isn’t changed. A file with only url_name and price_npr updates prices only.</ColumnHelp>
          </dl>
          <p className="mt-3 text-muted-foreground">Photos are added on each product’s page, not in the file.</p>
        </details>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold">2. Upload and check</h2>
        <p className="mt-1 text-muted-foreground">
          In Excel, save as “CSV UTF-8 (Comma delimited)”. Nothing is saved until you confirm the import below.
        </p>
        <form ref={formRef} onSubmit={onSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label htmlFor="import-file" className="sr-only">
            CSV file
          </label>
          <input
            ref={fileRef}
            id="import-file"
            name="file"
            type="file"
            accept=".csv,text/csv"
            required
            onChange={(e) => e.currentTarget.files?.length && submit("preview")}
            className="block w-full max-w-md text-sm file:mr-3 file:h-11 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-muted file:px-4 file:font-semibold file:text-foreground hover:file:bg-border/60"
          />
          <button type="submit" disabled={pending} className={buttonClass.outline}>
            {pending ? "Checking…" : "Check file"}
          </button>
        </form>
      </section>

      <div ref={resultRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {state.status === "error" && <Problem>{state.message}</Problem>}

        {plan && !plan.ok && (
          <Problem>
            <p className="font-semibold">This file can’t be imported.</p>
            <ul className="mt-1 list-disc pl-5">
              {plan.fileErrors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </Problem>
        )}

        {plan?.ok && state.status === "preview" && (
          <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">3. Review and import</h2>
            <p className="mt-1 break-all text-sm text-muted-foreground">{state.fileName}</p>

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Count label="New" value={plan.counts.create} />
              <Count label="Updated" value={plan.counts.update} />
              <Count label="No change" value={plan.counts.unchanged} />
              <Count label="With errors" value={plan.rowErrors.length} alert={plan.rowErrors.length > 0} />
            </dl>

            {plan.rowErrors.length > 0 && (
              <div className="mt-6">
                <h3 className="font-semibold text-destructive">Fix these rows, save the file and upload it again</h3>
                <ul className="mt-2 divide-y divide-border rounded-md border border-destructive/30">
                  {plan.rowErrors.slice(0, LIST_LIMIT).map((e) => (
                    <li key={e.row} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[5rem_1fr]">
                      <span className="font-medium tabular-nums">Row {e.row}</span>
                      <ul>
                        {e.messages.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
                <More total={plan.rowErrors.length} />
              </div>
            )}

            <RowList title="New products" rows={plan.rows.filter((r) => r.kind === "create")} />
            <RowList title="Changes" rows={plan.rows.filter((r) => r.kind === "update")} />

            <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
              <button type="button" disabled={!ready || pending} onClick={() => submit("run")} className={buttonClass.primary}>
                {pending ? "Importing…" : ready ? `Import ${plural(plan.counts.create + plan.counts.update, "product")}` : "Import"}
              </button>
              <p className="text-sm text-muted-foreground">
                {plan.rowErrors.length > 0
                  ? "Nothing is imported while any row has an error."
                  : !ready
                    ? "Everything in this file already matches the catalogue."
                    : "All rows are saved together; if anything fails, nothing changes."}
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function ColumnHelp({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-mono text-[13px] font-medium">{name}</dt>
      <dd className="text-muted-foreground">{children}</dd>
    </>
  );
}

function Count({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className={cn("rounded-md border px-4 py-3", alert ? "border-destructive/40 bg-destructive/5" : "border-border")}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("text-2xl font-semibold tabular-nums", alert && "text-destructive")}>{value.toLocaleString("en-IN")}</dd>
    </div>
  );
}

function RowList({ title, rows }: { title: string; rows: PlannedRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="font-semibold">
        {title} <span className="font-normal text-muted-foreground">({rows.length.toLocaleString("en-IN")})</span>
      </h3>
      <ul className="mt-2 divide-y divide-border rounded-md border border-border">
        {rows.slice(0, LIST_LIMIT).map((r) => (
          <li key={r.row} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[5rem_1fr]">
            <span className="text-muted-foreground tabular-nums">Row {r.row}</span>
            <div className="min-w-0">
              <p className="font-medium">
                {r.name} <span className="font-normal text-muted-foreground">· {r.slug}</span>
              </p>
              {r.changes.length > 0 && (
                <ul className="mt-1 flex flex-col gap-0.5">
                  {r.changes.map((c) => (
                    <li key={c.column} className="break-words">
                      <span className="text-muted-foreground">{c.column}:</span> <Value text={c.from} /> <span aria-label="changes to">→</span>{" "}
                      <Value text={c.to} strong />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ul>
      <More total={rows.length} />
    </div>
  );
}

/** Long descriptions are cut in the preview; the full text is still imported. */
function Value({ text, strong = false }: { text: string; strong?: boolean }) {
  const shown = text === "" ? "empty" : text.length > 80 ? `${text.slice(0, 80)}…` : text;
  return <span className={cn(text === "" && "italic text-muted-foreground", strong && text !== "" && "font-medium")}>{shown}</span>;
}

function More({ total }: { total: number }) {
  if (total <= LIST_LIMIT) return null;
  return <p className="mt-2 text-sm text-muted-foreground">And {(total - LIST_LIMIT).toLocaleString("en-IN")} more.</p>;
}

/** Why a file can't be checked or imported. A finished import is a toast instead. */
function Problem({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-destructive">
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.5} />
      <div>{children}</div>
    </div>
  );
}

