import { describe, expect, it } from "vitest";
import { parseCell, parseCsv, toCsv } from "@/lib/csv";

const cells = (input: string) => parseCsv(input).map((r) => r.cells);

describe("parseCsv", () => {
  it("reads quoted fields, doubled quotes and line breaks inside quotes", () => {
    expect(cells('name,notes\n"Rice, Basmati","He said ""fresh""\nsecond line"\n')).toEqual([
      ["name", "notes"],
      ["Rice, Basmati", 'He said "fresh"\nsecond line'],
    ]);
  });

  it("handles CRLF line endings and a byte-order mark", () => {
    expect(cells("\uFEFFa,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("detects semicolon and tab delimiters from the header", () => {
    expect(cells("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(cells("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("drops blank rows but keeps Excel's row numbers", () => {
    const rows = parseCsv("h\n\nx\n\n\ny\n");
    expect(rows.map((r) => [r.row, r.cells[0]])).toEqual([
      [1, "h"],
      [3, "x"],
      [6, "y"],
    ]);
  });

  it("reads the last row without a trailing newline", () => {
    expect(cells("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("toCsv", () => {
  it("quotes only the cells that need it", () => {
    expect(toCsv([["plain", "with,comma", 'with "quote"', "two\nlines"]])).toContain(
      'plain,"with,comma","with ""quote""","two\nlines"',
    );
  });

  it("round-trips through parseCsv", () => {
    const rows = [
      ["slug", "name", "notes"],
      ["basmati-rice", "Basmati Rice, 25 kg", 'Says "premium"\nfor export'],
      ["dal", "मसुरो दाल", ""],
    ];
    expect(cells(toCsv(rows))).toEqual(rows);
  });

  it("guards cells that a spreadsheet would run as formulas", () => {
    const out = toCsv([["=HYPERLINK(\"x\")", "+1", "-2", "@SUM(A1)", "safe"]]);
    const [row] = cells(out);
    for (const cell of row.slice(0, 4)) expect(cell.startsWith("'")).toBe(true);
    expect(row[4]).toBe("safe");
  });
});

describe("parseCell", () => {
  it("trims and removes the formula guard again", () => {
    expect(parseCell("  '=SUM(A1) ")).toBe("=SUM(A1)");
    expect(parseCell("'-5")).toBe("-5");
    expect(parseCell("'plain")).toBe("'plain");
  });
});
