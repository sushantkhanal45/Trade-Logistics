/**
 * Pawan International Trade and Logistics: record sheet (FR-17).
 *
 * The website sends each order, quote request and enquiry here. This script finds the
 * month's tab (e.g. "2026-12 Dec"), creating it with a bold, frozen, protected header
 * row, then rewrites the row whose reference number (column B) matches, or adds one.
 *
 * Setup: paste into Extensions > Apps Script of the record sheet, set SECRET to the same
 * value as GOOGLE_SCRIPT_SECRET on the website, then Deploy > New deployment > Web app,
 * Execute as: Me, Who has access: Anyone. The /exec URL is GOOGLE_SCRIPT_URL.
 * After editing this file, use Deploy > Manage deployments > Edit > New version,
 * so the URL stays the same.
 *
 * @OnlyCurrentDoc  Asks for access to this spreadsheet only, not all of the owner's files.
 */
const SECRET = "PASTE_GOOGLE_SCRIPT_SECRET_HERE";

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply({ ok: false, error: "Request is not JSON." });
  }
  if (SECRET.indexOf("PASTE_") === 0 || body.secret !== SECRET) {
    return reply({ ok: false, error: "Wrong secret." });
  }

  const tab = body.tab;
  const key = body.key;
  const headers = body.headers;
  const row = body.row;
  if (!tab || !key || !Array.isArray(headers) || !Array.isArray(row)) {
    return reply({ ok: false, error: "Missing tab, key, headers or row." });
  }

  // One write at a time, so two updates to the same record can't both add a row.
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = monthTab(tab, headers);
    const values = [row.map(asCell)];
    const found = sheet.getRange("B:B").createTextFinder(key).matchEntireCell(true).findNext();
    if (found && found.getRow() > 1) {
      sheet.getRange(found.getRow(), 1, 1, row.length).setValues(values);
      return reply({ ok: true, action: "updated" });
    }
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, row.length).setValues(values);
    return reply({ ok: true, action: "added" });
  } catch (err) {
    return reply({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the URL in a browser shows that the deployment works. */
function doGet() {
  return reply({ ok: true, message: "Record sheet script is running. The website sends records by POST." });
}

/** The month's tab, created with the header row on first use. */
function monthTab(name, headers) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const existing = book.getSheetByName(name);
  if (existing) return existing;

  const sheet = book.insertSheet(name);
  const header = sheet.getRange(1, 1, 1, headers.length);
  header.setValues([headers]).setFontWeight("bold");
  sheet.setFrozenRows(1);
  // Only the sheet's owner (and this script, which runs as the owner) can edit the header.
  const protection = header.protect().setDescription("Header row, managed by the website");
  protection.removeEditors(protection.getEditors());
  if (protection.canDomainEdit()) protection.setDomainEdit(false);
  return sheet;
}

/**
 * Text is stored exactly as sent: the leading apostrophe stops Sheets from reading
 * "=..." as a formula, "+977..." as a number or "2026-12-22 14:05" as a date.
 * Amounts arrive as numbers and stay numbers.
 */
function asCell(value) {
  if (typeof value === "number") return value;
  if (value === null || value === undefined || value === "") return "";
  return "'" + value;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
