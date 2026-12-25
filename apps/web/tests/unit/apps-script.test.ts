import { readFileSync } from "node:fs";
import vm from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEAD_STATUS_LABELS } from "@/models/enums";
import { CONTACT_SHEET_HEADERS, CONTACT_TOPIC_LABELS, SHEET_HEADERS } from "@/lib/sheets/records";

vi.mock("server-only", () => ({}));

/*
 * Runs apps-script/Code.gs against a small stand-in for Google Sheets: enough to check where
 * values land. Colours, widths and protection are accepted and ignored, except the rules' count.
 */
type Cell = string | number | boolean;

class FakeSheet {
  cells: Cell[][] = [];
  rules: { value: string }[] = [];
  constructor(
    public name: string,
    public id: number,
    public maxRows = 1000,
    public maxColumns = 26,
  ) {}
  get(r: number, c: number): Cell {
    return this.cells[r - 1]?.[c - 1] ?? "";
  }
  set(r: number, c: number, v: Cell) {
    if (r > this.maxRows || c > this.maxColumns) throw new Error("The coordinates of the range are outside the dimensions of the sheet.");
    // Sheets keeps a leading apostrophe as "this is text", not as part of the value.
    (this.cells[r - 1] ??= [])[c - 1] = typeof v === "string" ? v.replace(/^'/, "") : v;
  }
  getSheetId = () => this.id;
  getMaxRows = () => this.maxRows;
  getMaxColumns = () => this.maxColumns;
  getLastRow = () => this.cells.reduce((n, row, i) => (row?.some((v) => v !== "" && v !== undefined) ? i + 1 : n), 0);
  getLastColumn = () => Math.max(1, ...this.cells.map((row) => (row ?? []).reduce<number>((n, v, i) => (v !== "" && v !== undefined ? i + 1 : n), 0)));
  insertRowsAfter = (_: number, n: number) => void (this.maxRows += n);
  insertColumnsAfter = (_: number, n: number) => void (this.maxColumns += n);
  insertColumnBefore = () => {
    this.maxColumns++;
    this.cells = this.cells.map((row) => ["", ...row]);
  };
  setFrozenRows = () => {};
  setColumnWidth = () => {};
  getProtections = () => [];
  getConditionalFormatRules = () => this.rules.map((r) => ({ ...r, getBooleanCondition: () => ({ getCriteriaValues: () => [r.value] }) }));
  setConditionalFormatRules = (rules: { value: string }[]) => void (this.rules = rules);
  getRange = (r: number, c: number, rows = 1, cols = 1) => {
    const range = {
      getValue: () => this.get(r, c),
      getValues: () => Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => this.get(r + i, c + j))),
      setValue: (v: Cell) => this.set(r, c, v),
      setValues: (v: Cell[][]) => v.forEach((row, i) => row.forEach((x, j) => this.set(r + i, c + j, x))),
      insertCheckboxes: () => Array.from({ length: rows }, (_, i) => this.set(r + i, c, false)),
      sort: ({ column, ascending }: { column: number; ascending: boolean }) => {
        const sorted = this.cells.slice(r - 1, r - 1 + rows).sort((a, b) => String(a[column - 1]).localeCompare(String(b[column - 1])) * (ascending ? 1 : -1));
        this.cells.splice(r - 1, rows, ...sorted);
      },
      setFontWeight: () => {},
      setHorizontalAlignment: () => {},
      setWrap: () => {},
      protect: () => {
        const p = { setDescription: () => p, removeEditors: () => {}, getEditors: () => [], canDomainEdit: () => false };
        return p;
      },
      createTextFinder: (text: string) => ({
        matchEntireCell: () => ({
          findNext: () => {
            for (let i = 0; i < rows; i++) if (String(this.get(r + i, c)) === text) return { getRow: () => r + i };
            return null;
          },
        }),
      }),
    };
    return range;
  };
  /** A data row as { heading: value }. */
  row(at: number) {
    return Object.fromEntries((this.cells[0] ?? []).map((h, i) => [h, this.get(at, i + 1)]));
  }
}

const TAB = "2026-12 Dec Contact";
const REF = "INQ-2026-12-00001";
const contact = (ref = REF, status = "New") => ["Buying products", ref, "2026-12-25 14:05", "Sita", "+9779800000000", "", "=Rice?", status];

let sheets: Map<string, FakeSheet>;
let lockFree: boolean;
let post: (body: object) => { ok: boolean; action?: string; error?: string };
const send = (row = contact(), headers: readonly string[] = CONTACT_SHEET_HEADERS) =>
  post({ secret: "test", tab: TAB, key: row[headers.indexOf("Reference no.")], headers, row });

beforeEach(() => {
  sheets = new Map();
  lockFree = true;
  const properties = new Map<string, string>();
  const rule = () => {
    const made = { value: "" };
    const b = {
      whenFormulaSatisfied: (v: string) => ((made.value = v), b),
      whenTextEqualTo: (v: string) => ((made.value = v), b),
      setBackground: () => b,
      setFontColor: () => b,
      setRanges: () => b,
      build: () => made,
    };
    return b;
  };
  const context = vm.createContext({
    SpreadsheetApp: {
      ProtectionType: { RANGE: "RANGE" },
      flush: () => {},
      newConditionalFormatRule: rule,
      getActiveSpreadsheet: () => ({
        getSheetByName: (n: string) => sheets.get(n) ?? null,
        insertSheet: (n: string) => {
          const s = new FakeSheet(n, sheets.size + 1);
          sheets.set(n, s);
          return s;
        },
      }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => lockFree, releaseLock: () => {} }) },
    PropertiesService: {
      getDocumentProperties: () => ({ getProperty: (k: string) => properties.get(k) ?? null, setProperty: (k: string, v: string) => properties.set(k, v) }),
    },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
  });
  const code = readFileSync("apps-script/Code.gs", "utf8").replace("PASTE_GOOGLE_SCRIPT_SECRET_HERE", "test");
  vm.runInContext(code, context);
  post = (body) => JSON.parse(vm.runInContext("doPost", context)({ postData: { contents: JSON.stringify(body) } }));
});

describe("record sheet script (Code.gs)", () => {
  it("adds a contact message under the contact form's headings", () => {
    expect(send()).toEqual({ ok: true, action: "added" });
    const sheet = sheets.get(TAB)!;
    expect(sheet.cells[0]).toEqual(["Seen", ...CONTACT_SHEET_HEADERS]);
    expect(sheet.row(2)).toMatchObject({ Seen: false, Topic: "Buying products", Name: "Sita", Message: "=Rice?", Status: "New" });
  });

  it("colours every topic and status the website can send", () => {
    send();
    const coloured = sheets.get(TAB)!.rules.map((r) => r.value);
    expect(coloured).toEqual(expect.arrayContaining([...Object.values(CONTACT_TOPIC_LABELS), ...Object.values(LEAD_STATUS_LABELS)]));
  });

  it("updates the same row, and unticks it only when the status changed", () => {
    send();
    const sheet = sheets.get(TAB)!;
    sheet.set(2, 1, true);
    expect(send().action).toBe("updated");
    expect(sheet.get(2, 1)).toBe(true);
    send(contact(REF, "Handled"));
    expect(sheet.row(2)).toMatchObject({ Seen: false, Status: "Handled" });
    expect(sheet.getLastRow()).toBe(2);
  });

  it("puts values under their own headings when the tab's columns differ, and keeps the rest", () => {
    const old = new FakeSheet(TAB, 9, 1000, 6);
    old.cells = [["Seen", "Topic", "Reference no.", "Owner's note", "Name", "Status"], [true, "Something else", REF, "call back", "Sita", "New"]];
    sheets.set(TAB, old);
    expect(send().action).toBe("updated");
    expect(old.row(2)).toMatchObject({ Topic: "Buying products", "Owner's note": "call back", Name: "Sita", Mobile: "+9779800000000", Message: "=Rice?" });
  });

  it("upgrades a tab made before the Seen column", () => {
    const old = new FakeSheet(TAB, 9);
    old.cells = [[...CONTACT_SHEET_HEADERS], contact()];
    sheets.set(TAB, old);
    expect(send(contact("INQ-2026-12-00002")).action).toBe("added");
    expect(old.row(2)).toMatchObject({ Seen: false, "Reference no.": "INQ-2026-12-00002" });
    expect(old.row(3)).toMatchObject({ Seen: false, "Reference no.": REF });
  });

  it("keeps the newest message at the top, each tick staying with its row", () => {
    const ref = (n: number) => `INQ-2026-12-0000${n}`;
    send(contact(ref(1)));
    const sheet = sheets.get(TAB)!;
    sheet.set(2, 1, true);
    send(contact(ref(3)));
    send(contact(ref(2))); // delivered late
    expect([2, 3, 4].map((r) => [sheet.row(r)["Reference no."], sheet.row(r).Seen])).toEqual([[ref(3), false], [ref(2), false], [ref(1), true]]);
    expect(send(contact(ref(1), "Handled")).action).toBe("updated");
    expect(sheet.row(4)).toMatchObject({ "Reference no.": ref(1), Status: "Handled" });
  });

  it("makes room when the tab is full, without repeating its colour rules", () => {
    send();
    const sheet = sheets.get(TAB)!;
    const rules = sheet.rules.length;
    sheet.maxRows = 2;
    expect(send(contact("INQ-2026-12-00002")).action).toBe("added");
    expect(sheet.rules).toHaveLength(rules);
  });

  it("writes an order with all its columns", () => {
    const row = SHEET_HEADERS.map((h) => (h === "Reference no." ? "PITL-2026-12-00001" : h === "Amount (NPR)" ? 3200 : h));
    expect(post({ secret: "test", tab: "2026-12 Dec", key: "PITL-2026-12-00001", headers: SHEET_HEADERS, row }).action).toBe("added");
    expect(sheets.get("2026-12 Dec")!.row(2)).toMatchObject({ "Amount (NPR)": 3200, Notes: "Notes" });
  });

  it("refuses a wrong secret and says when the sheet is busy", () => {
    expect(post({ secret: "no" })).toEqual({ ok: false, error: "Wrong secret." });
    lockFree = false;
    expect(send()).toEqual({ ok: false, error: "The sheet is busy. Try again." });
    expect(sheets.size).toBe(0);
  });
});
