import "server-only";
import { googleAccessToken, serviceAccount } from "./auth";

// The few Google Sheets API v4 calls the record sheet needs (FR-17).

const SCOPE = "https://www.googleapis.com/auth/spreadsheets";

export const sheetsConfigured = () => Boolean(serviceAccount() && process.env.GOOGLE_SHEET_ID);

/** An error from Google, with the HTTP status so callers can tell "retry later" from "fix the setup". */
export class SheetsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new SheetsError("GOOGLE_SHEET_ID is not set.", 0);
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${await googleAccessToken(SCOPE)}`,
      ...(init?.body !== undefined && { "Content-Type": "application/json" }),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new SheetsError(`Sheets ${res.status}: ${json.error?.message ?? res.statusText}`, res.status);
  return json;
}

/** A1 range on a tab; tab names with spaces must be quoted, and quotes doubled. */
const range = (tab: string, cells: string) => encodeURIComponent(`'${tab.replace(/'/g, "''")}'!${cells}`);

/** Column letter for a 1-based index (23 -> "W"). Enough for up to 26 columns. */
const column = (n: number) => String.fromCharCode(64 + n);

// Tabs known to exist, so each sync doesn't have to ask. Reset when the process restarts.
const knownTabs = new Set<string>();

/** For when a tab turns out to be gone (deleted by hand): the next ensureTab recreates it. */
export const forgetTab = (tab: string) => knownTabs.delete(tab);

/**
 * Makes sure the tab exists. A new tab gets the header row in bold, frozen, and
 * protected so that only the website (and the file's owner) can change it.
 */
export async function ensureTab(tab: string, headers: readonly string[]): Promise<void> {
  if (knownTabs.has(tab)) return;

  const meta = await call<{ sheets: { properties: { title: string } }[] }>("?fields=sheets.properties.title");
  for (const s of meta.sheets) knownTabs.add(s.properties.title);
  if (knownTabs.has(tab)) return;

  let sheetId: number;
  try {
    const added = await call<{ replies: { addSheet: { properties: { sheetId: number } } }[] }>(":batchUpdate", {
      method: "POST",
      body: { requests: [{ addSheet: { properties: { title: tab, gridProperties: { frozenRowCount: 1 } } } }] },
    });
    sheetId = added.replies[0].addSheet.properties.sheetId;
  } catch (err) {
    // Someone (another process, or the owner by hand) created it in the meantime.
    if (err instanceof SheetsError && err.status === 400 && /already exists/i.test(err.message)) {
      knownTabs.add(tab);
      return;
    }
    throw err;
  }

  await call(`/values/${range(tab, `A1:${column(headers.length)}1`)}?valueInputOption=RAW`, {
    method: "PUT",
    body: { values: [headers] },
  });
  const header = { sheetId, startRowIndex: 0, endRowIndex: 1 };
  await call(":batchUpdate", {
    method: "POST",
    body: {
      requests: [
        { repeatCell: { range: header, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: "userEnteredFormat.textFormat.bold" } },
        {
          addProtectedRange: {
            protectedRange: {
              range: header,
              description: "Header row, managed by the website",
              editors: { users: [serviceAccount()!.email] },
            },
          },
        },
      ],
    },
  });
  knownTabs.add(tab);
}

/**
 * Writes the row whose key column (B, the reference number) matches, or appends one.
 * RAW input, so a name that starts with "=" is stored as text, never run as a formula.
 * Rows may be sorted or filtered by hand; the match is by reference, not position.
 */
export async function upsertRow(tab: string, key: string, row: (string | number)[]): Promise<void> {
  const keys = await call<{ values?: string[][] }>(`/values/${range(tab, "B:B")}?majorDimension=COLUMNS`);
  const index = keys.values?.[0]?.indexOf(key) ?? -1;
  const end = column(row.length);
  if (index > 0) {
    const n = index + 1;
    await call(`/values/${range(tab, `A${n}:${end}${n}`)}?valueInputOption=RAW`, { method: "PUT", body: { values: [row] } });
  } else {
    await call(`/values/${range(tab, `A:${end}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: "POST",
      body: { values: [row] },
    });
  }
}
