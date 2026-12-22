/**
 * Minimal CSV for spreadsheets (RFC 4180): quoted fields, doubled quotes, line breaks
 * inside quotes, CRLF or LF. Excel writes semicolons or tabs in some regions, so the
 * delimiter is taken from the header line.
 */

const DELIMITERS = [",", ";", "\t"] as const;

function detectDelimiter(text: string): string {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const counts = DELIMITERS.map((d) => firstLine.split(d).length);
  return DELIMITERS[counts.indexOf(Math.max(...counts))];
}

/**
 * Records with their spreadsheet row number (1 = header), counting blank rows so the
 * number matches what Excel shows. Blank rows themselves are dropped.
 */
export type CsvRecord = { row: number; cells: string[] };

export function parseCsv(input: string): CsvRecord[] {
  const text = input.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(text);
  const rows: CsvRecord[] = [];
  let rowNumber = 0;
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  const endRow = () => {
    row.push(cell);
    rowNumber++;
    if (row.some((c) => c.trim() !== "")) rows.push({ row: rowNumber, cells: row });
    row = [];
    cell = "";
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      endRow();
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) endRow();
  return rows;
}

/**
 * Cells that start with = + - @ are run as formulas when the file is opened in Excel.
 * They are written with a leading apostrophe, which Excel hides; parseCell removes it.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

const quote = (v: string) => (/[",;\t\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(rows: readonly (readonly string[])[]): string {
  // The byte-order mark makes Excel read the file as UTF-8, so Nepali text survives.
  return "\uFEFF" + rows.map((r) => r.map((v) => quote(FORMULA_START.test(v) ? `'${v}` : v)).join(",")).join("\r\n") + "\r\n";
}

/** Undoes the formula guard added by toCsv and trims the cell. */
export const parseCell = (v: string) => v.trim().replace(/^'(?=[=+\-@])/, "");
