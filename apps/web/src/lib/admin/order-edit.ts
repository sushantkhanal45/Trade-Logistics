import { z } from "zod";

// FR-16 / FR-18: before payment is confirmed, staff may correct an order's quantities and
// prices or remove a line (e.g. a discount agreed on WhatsApp, or goods not in stock).
// The invoice is built from the order's lines, so it uses the corrected figures.
// Plain functions, shared by the server action and the admin form, so both agree.

export type EditableLine = { lineId: string; name: string; unit: string; quantity: number; unitPricePaisa: number };

/** What changed, for the audit log and the order's activity list. */
export type LineChange =
  | { name: string; unit: string; removed: true }
  | { name: string; unit: string; quantity?: [number, number]; unitPricePaisa?: [number, number] };

export const MAX_QUANTITY = 1_000_000;
export const MAX_PRICE_PAISA = 100_000_000_00; // NPR 10 crore a unit is far beyond anything sold here

/** One line as the form sends it: quantity, and the unit price in paisa. */
export const lineEditSchema = z.object({
  lineId: z.string().min(1),
  quantity: z
    .number("Enter a quantity.")
    .positive("Quantity must be more than 0.")
    .max(MAX_QUANTITY, "That quantity is too large."),
  unitPricePaisa: z
    .number("Enter a price.")
    .int("Use at most 2 decimal places.")
    .min(0, "The price can't be negative.")
    .max(MAX_PRICE_PAISA, "That price is too large."),
});
export type LineEdit = z.infer<typeof lineEditSchema>;

export const lineEditsSchema = z.array(lineEditSchema).max(200);

/** A line's total in paisa, rounded the way checkout rounds it. */
export const lineTotal = (unitPricePaisa: number, quantity: number) => Math.round(unitPricePaisa * quantity);

/**
 * Applies the edits to the order's lines. Lines left out of `edits` are removed. Returns
 * the new lines and subtotal, the list of changes, or a problem to show the admin.
 */
export function applyLineEdits(
  current: readonly EditableLine[],
  edits: readonly LineEdit[],
):
  | { ok: true; lines: (EditableLine & { lineTotalPaisa: number })[]; subtotalPaisa: number; changes: LineChange[] }
  | { ok: false; message: string } {
  const byId = new Map(current.map((l) => [l.lineId, l]));
  const seen = new Set<string>();
  for (const e of edits) {
    if (!byId.has(e.lineId)) return { ok: false, message: "The order changed meanwhile. Reload the page and try again." };
    if (seen.has(e.lineId)) return { ok: false, message: "A line appears twice. Reload the page and try again." };
    seen.add(e.lineId);
  }
  if (edits.length === 0) return { ok: false, message: "An order needs at least one item. To drop everything, cancel the order." };

  const changes: LineChange[] = [];
  const editsById = new Map(edits.map((e) => [e.lineId, e]));
  const lines: (EditableLine & { lineTotalPaisa: number })[] = [];
  for (const line of current) {
    const edit = editsById.get(line.lineId);
    if (!edit) {
      changes.push({ name: line.name, unit: line.unit, removed: true });
      continue;
    }
    const change: LineChange = { name: line.name, unit: line.unit };
    if (edit.quantity !== line.quantity) change.quantity = [line.quantity, edit.quantity];
    if (edit.unitPricePaisa !== line.unitPricePaisa) change.unitPricePaisa = [line.unitPricePaisa, edit.unitPricePaisa];
    if (change.quantity || change.unitPricePaisa) changes.push(change);
    lines.push({ ...line, quantity: edit.quantity, unitPricePaisa: edit.unitPricePaisa, lineTotalPaisa: lineTotal(edit.unitPricePaisa, edit.quantity) });
  }
  if (changes.length === 0) return { ok: false, message: "Nothing changed." };

  return { ok: true, lines, subtotalPaisa: lines.reduce((sum, l) => sum + l.lineTotalPaisa, 0), changes };
}

/** Rupees as typed ("1,500", "1500.50") → paisa, or null when it isn't an amount. */
export function rupeesToPaisa(text: string): number | null {
  const v = text.trim().replace(/,/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(v)) return null;
  return Math.round(Number(v) * 100);
}
