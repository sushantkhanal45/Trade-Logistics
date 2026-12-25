/**
 * Pawan International Trade and Logistics: record sheet (FR-17).
 *
 * The website sends two kinds of record here, each to its own tab per month:
 *   - Orders go to "2026-12 Dec": record type, reference, date, buyer, products, payment...
 *   - Contact-form messages go to "2026-12 Dec Contact": Topic (Buying products,
 *     Import / export or Something else), reference, date, name, mobile, email, message
 *     and status. The Topic and Status cells are coloured, so new messages are easy to spot,
 *     and the newest message is always at the top.
 * This script finds the tab, creating it with a bold, frozen, protected header row, then
 * rewrites the row whose reference number matches, or adds one. The website sends the
 * column names with every record and each value goes under its own heading. A new column is
 * added at the right-hand end of the tab, so nothing here needs to change when they do.
 *
 * Column A is the owner's "Seen" checkbox. Tick it once you have looked at a row and the
 * whole row turns gray. The website never writes to column A, except to untick a row whose
 * status changed (see below). Tabs made by an earlier version of this script are brought up
 * to date the next time a record arrives.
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
const KEY_HEADER = "Reference no.";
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
/** Contact tabs: the Status cell's colour, using the names the website's admin shows. */
const STATUS_COLOURS = {
  "New": "#fde9c8", // light amber
  "In progress": "#dbe8f6", // light blue
  "Handled": "#dcefd9", // light green
};
/** Long text columns that wrap instead of running into the next cell. */
const WRAP_HEADERS = ["Message", "Notes", "Products and quantities"];

/** Raise this when setUpSheet changes, so tabs that already exist get the new look too. */
const LAYOUT_VERSION = "2";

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

  if (headers.length !== row.length || headers.indexOf(KEY_HEADER) < 0) {
    return reply({ ok: false, error: "The columns and the row don't match." });
  }

  // One write at a time, so two updates to the same record can't both add a row. Gives up
  // before the website stops waiting (30 seconds), so it is told why and tries again later.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return reply({ ok: false, error: "The sheet is busy. Try again." });
  try {
    const sheet = monthTab(tab, headers);
    const columns = columnsFor(sheet, headers);
    refreshLayout(sheet);

    const keyColumn = sheet.getRange(1, columns[headers.indexOf(KEY_HEADER)], sheet.getMaxRows(), 1);
    const found = keyColumn.createTextFinder(key).matchEntireCell(true).findNext();
    if (found && found.getRow() > 1) {
      const at = found.getRow();
      if (UNTICK_WHEN_STATUS_CHANGES) untickIfStatusChanged(sheet, at, headers, columns, row);
      writeRow(sheet, at, columns, row);
      return reply({ ok: true, action: "updated" });
    }

    const at = sheet.getLastRow() + 1;
    if (at > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), 200); // The tab is full: make room.
      refreshLayout(sheet);
    }
    writeRow(sheet, at, columns, row);
    sheet.getRange(at, 1).insertCheckboxes(); // Unticked: a new row stays white until seen.
    if (headers.indexOf(TOPIC_HEADER) >= 0) newestFirst(sheet, columns[headers.indexOf(KEY_HEADER)]);
    return reply({ ok: true, action: "added" });
  } catch (err) {
    return reply({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    SpreadsheetApp.flush(); // Finish writing before the next record may start.
    lock.releaseLock();
  }
}

/** Opening the URL in a browser shows that the deployment works. */
function doGet() {
  return reply({ ok: true, message: "Record sheet script is running. The website sends records by POST." });
}

/** The month's tab, created with the "Seen" column and the header row if it isn't there yet. */
function monthTab(name, headers) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const existing = book.getSheetByName(name);
  if (existing) {
    if (existing.getRange(1, 1).getValue() !== SEEN_HEADER) addSeenColumn(existing);
    return existing;
  }

  const sheet = book.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length + 1).setValues([[SEEN_HEADER].concat(headers)]);
  return sheet;
}

/** A tab from the first version of this script: move everything one column right and add the checkboxes. */
function addSeenColumn(sheet) {
  sheet.insertColumnBefore(1);
  sheet.getRange(1, 1).setValue(SEEN_HEADER);
  const rows = sheet.getLastRow() - 1;
  if (rows > 0) sheet.getRange(2, 1, rows, 1).insertCheckboxes();
}

/** The headings in row 1, left to right. */
function headerRow(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
}

/** The sheet column of each heading the website sent. Headings the tab lacks are added at the end. */
function columnsFor(sheet, headers) {
  const present = headerRow(sheet);
  return headers.map(function (name) {
    let i = present.indexOf(name);
    if (i < 0) {
      i = present.push(name) - 1;
      if (i + 1 > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), 1);
      sheet.getRange(1, i + 1).setValue(name);
    }
    return i + 1;
  });
}

/** Writes each value under its heading, side-by-side columns in one go. Other columns are left alone. */
function writeRow(sheet, at, columns, row) {
  let start = 0;
  for (let i = 1; i <= columns.length; i++) {
    if (i < columns.length && columns[i] === columns[i - 1] + 1) continue;
    sheet.getRange(at, columns[start], 1, i - start).setValues([row.slice(start, i).map(asCell)]);
    start = i;
  }
}

/**
 * Contact tabs: newest message at the top. Reference numbers count up, so sorting on them is
 * sorting by time, even when a message arrives late. Whole rows move, ticks and all.
 */
function newestFirst(sheet, keyColumn) {
  const rows = sheet.getLastRow() - 1;
  if (rows > 1) sheet.getRange(2, 1, rows, sheet.getLastColumn()).sort({ column: keyColumn, ascending: false });
}

/** Styles the tab when it is new, has gained rows or columns, or was styled by an older version. */
function refreshLayout(sheet) {
  const store = PropertiesService.getDocumentProperties();
  const name = "layout-" + sheet.getSheetId();
  const now = [LAYOUT_VERSION, sheet.getMaxRows(), headerRow(sheet).join("|")].join(":");
  if (store.getProperty(name) === now) return;
  setUpSheet(sheet);
  store.setProperty(name, now);
}

/** Header style and protection, checkbox column look, and the gray-when-ticked rule. */
function setUpSheet(sheet) {
  const headers = headerRow(sheet); // "Seen" included, so a heading's column is its index + 1.
  const lastColumn = headers.length;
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
    sheet.getRange(1, i + 1, sheet.getMaxRows(), 1).setWrap(true);
    sheet.setColumnWidth(i + 1, 360);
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

  // Contact tabs: colour the Topic and Status cells.
  const cellRules = [];
  function colourCells(header, colours) {
    const column = headers.indexOf(header) + 1;
    const cells = sheet.getRange(2, column, rows, 1);
    Object.keys(colours).forEach(function (text) {
      cellRules.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenTextEqualTo(text)
          .setBackground(colours[text])
          .setRanges([cells])
          .build(),
      );
      ours.push(text);
    });
  }
  if (headers.indexOf(TOPIC_HEADER) >= 0) {
    colourCells(TOPIC_HEADER, TOPIC_COLOURS);
    if (headers.indexOf(STATUS_HEADER) >= 0) colourCells(STATUS_HEADER, STATUS_COLOURS);
  }

  // Keep any rules the owner added; replace only the ones this script makes.
  const others = sheet.getConditionalFormatRules().filter(function (rule) {
    const condition = rule.getBooleanCondition();
    return !(condition && ours.indexOf(String(condition.getCriteriaValues()[0])) >= 0);
  });
  sheet.setConditionalFormatRules([seen].concat(cellRules, others));
}

/** Untick column A when the incoming row has a different status from the one in the sheet. */
function untickIfStatusChanged(sheet, at, headers, columns, row) {
  const i = headers.indexOf(STATUS_HEADER);
  if (i < 0) return;
  const was = String(sheet.getRange(at, columns[i]).getValue());
  const now = String(row[i] === null || row[i] === undefined ? "" : row[i]);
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
