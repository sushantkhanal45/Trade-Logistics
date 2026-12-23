/**
 * Pawan International Trade and Logistics: record sheet (FR-17).
 *
 * The website sends two kinds of record here, each to its own tab per month:
 *   - Orders go to "2026-12 Dec": record type, reference, date, buyer, products, payment...
 *   - Contact-form messages go to "2026-12 Dec Contact": Topic (Buying products,
 *     Import / export or Something else), reference, date, name, mobile, email, message
 *     and status. The Topic cell is coloured so each kind is easy to spot.
 * This script finds the tab, creating it with a bold, frozen, protected header row, then
 * rewrites the row whose reference number matches, or adds one. The website sends the
 * column names with every record, so nothing here needs to change when they do.
 *
 * Column A is the owner's "Seen" checkbox. Tick it once you have looked at a row and the
 * whole row turns gray. The website never writes to column A: its columns start at B, and
 * the reference number it matches on is in column C on both kinds of tab. Tabs made by the earlier version of
 * this script (no "Seen" column) get the column added the next time a record arrives.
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

/**
 * When a row you already ticked changes status (for example the buyer sends a payment
 * transaction ID), untick it so the row turns white again and you notice. Set to false to
 * keep ticked rows gray whatever happens.
 */
const UNTICK_WHEN_STATUS_CHANGES = true;

const SEEN_HEADER = "Seen";
const FIRST_DATA_COLUMN = 2; // Column B: the website's first column ("Record type").
const KEY_COLUMN = 3; // Column C: "Reference no."
const STATUS_HEADER = "Status";
const SEEN_FILL = "#e5e7eb"; // Light gray background for ticked rows.
const SEEN_TEXT = "#6b7280"; // Gray text for ticked rows.
const SEEN_RULE_FORMULA = "=$A2=TRUE";

/** Contact tabs: the Topic cell's colour for each contact-form topic. */
const TOPIC_HEADER = "Topic";
const TOPIC_COLOURS = {
  "Buying products": "#dcefd9", // light green
  "Import / export": "#dbe8f6", // light blue
  "Something else": "#f1ece0", // light sand
};
/** Long text columns that wrap instead of running into the next cell. */
const WRAP_HEADERS = ["Message", "Notes", "Products and quantities"];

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
    const keyColumn = sheet.getRange(1, KEY_COLUMN, sheet.getMaxRows(), 1);
    const found = keyColumn.createTextFinder(key).matchEntireCell(true).findNext();

    if (found && found.getRow() > 1) {
      const at = found.getRow();
      const target = sheet.getRange(at, FIRST_DATA_COLUMN, 1, row.length);
      if (UNTICK_WHEN_STATUS_CHANGES) untickIfStatusChanged(sheet, at, headers, target.getValues()[0], row);
      target.setValues(values);
      return reply({ ok: true, action: "updated" });
    }

    const at = sheet.getLastRow() + 1;
    sheet.getRange(at, FIRST_DATA_COLUMN, 1, row.length).setValues(values);
    sheet.getRange(at, 1).insertCheckboxes(); // Unticked: a new row stays white until seen.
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

/** The month's tab, created (or upgraded) with the "Seen" column and the header row. */
function monthTab(name, headers) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const existing = book.getSheetByName(name);
  if (existing) {
    if (existing.getRange(1, 1).getValue() !== SEEN_HEADER) addSeenColumn(existing, headers);
    return existing;
  }

  const sheet = book.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length + 1).setValues([[SEEN_HEADER].concat(headers)]);
  setUpSheet(sheet, headers);
  return sheet;
}

/** A tab from the earlier script: move everything one column right and add the checkboxes. */
function addSeenColumn(sheet, headers) {
  sheet.insertColumnBefore(1);
  sheet.getRange(1, 1).setValue(SEEN_HEADER);
  const rows = sheet.getLastRow() - 1;
  if (rows > 0) sheet.getRange(2, 1, rows, 1).insertCheckboxes();
  setUpSheet(sheet, headers);
}

/** Header style and protection, checkbox column look, and the gray-when-ticked rule. */
function setUpSheet(sheet, headers) {
  const lastColumn = headers.length + 1;
  const header = sheet.getRange(1, 1, 1, lastColumn);
  header.setFontWeight("bold");
  sheet.setFrozenRows(1);
  sheet.setColumnWidth(1, 56);
  sheet.getRange(1, 1, sheet.getMaxRows(), 1).setHorizontalAlignment("center");

  // Only the sheet's owner (and this script, which runs as the owner) can edit the header.
  sheet
    .getProtections(SpreadsheetApp.ProtectionType.RANGE)
    .filter(function (p) {
      return p.getDescription() === "Header row, managed by the website";
    })
    .forEach(function (p) {
      p.remove();
    });
  const protection = header.protect().setDescription("Header row, managed by the website");
  protection.removeEditors(protection.getEditors());
  if (protection.canDomainEdit()) protection.setDomainEdit(false);

  // Long text wraps, so a whole message can be read in its row.
  WRAP_HEADERS.forEach(function (name) {
    const i = headers.indexOf(name);
    if (i < 0) return;
    sheet.getRange(1, i + 2, sheet.getMaxRows(), 1).setWrap(true);
    sheet.setColumnWidth(i + 2, 360);
  });

  // Ticking A turns the whole row gray. The rule covers every row below the header,
  // including rows added later. It comes first, so a ticked row is gray all the way across.
  const rows = sheet.getMaxRows() - 1;
  const body = sheet.getRange(2, 1, rows, lastColumn);
  const ours = [SEEN_RULE_FORMULA];
  const seen = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied(SEEN_RULE_FORMULA)
    .setBackground(SEEN_FILL)
    .setFontColor(SEEN_TEXT)
    .setRanges([body])
    .build();

  // Contact tabs: colour the Topic cell by topic.
  const topicRules = [];
  const t = headers.indexOf(TOPIC_HEADER);
  if (t >= 0) {
    const topicCells = sheet.getRange(2, t + 2, rows, 1);
    Object.keys(TOPIC_COLOURS).forEach(function (topic) {
      topicRules.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenTextEqualTo(topic)
          .setBackground(TOPIC_COLOURS[topic])
          .setRanges([topicCells])
          .build(),
      );
      ours.push(topic);
    });
  }

  // Keep any rules the owner added; replace only the ones this script makes.
  const others = sheet.getConditionalFormatRules().filter(function (rule) {
    const condition = rule.getBooleanCondition();
    return !(condition && ours.indexOf(String(condition.getCriteriaValues()[0])) >= 0);
  });
  sheet.setConditionalFormatRules([seen].concat(topicRules, others));
}

/** Untick column A when the incoming row has a different status from the one in the sheet. */
function untickIfStatusChanged(sheet, at, headers, before, after) {
  const i = headers.indexOf(STATUS_HEADER);
  if (i < 0) return;
  const was = String(before[i] === undefined || before[i] === null ? "" : before[i]);
  const now = String(after[i] === undefined || after[i] === null ? "" : after[i]);
  if (was !== now) sheet.getRange(at, 1).setValue(false);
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
