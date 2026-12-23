import "server-only";

// Writes rows to the record sheet (FR-17) through the Apps Script web app bound to it
// (apps/web/apps-script/Code.gs). The script finds the month's tab, creating it with the
// header row, and rewrites the row with the same reference number or adds a new one.
// No Google Cloud project or key is needed; the shared secret is the only credential.

const scriptUrl = () => process.env.GOOGLE_SCRIPT_URL?.trim() ?? "";
const scriptSecret = () => process.env.GOOGLE_SCRIPT_SECRET?.trim() ?? "";

export const sheetsConfigured = () => Boolean(scriptUrl() && scriptSecret());

type Reply = { ok: true; action: "added" | "updated" } | { ok: false; error: string };

/**
 * Writes the row whose reference number (column C; column A is the owner's "Seen" tick) matches `key`, or appends one.
 * Throws on any failure so the outbox retries it later.
 */
export async function upsertSheetRow(
  tab: string,
  key: string,
  headers: readonly string[],
  row: (string | number)[],
): Promise<"added" | "updated"> {
  if (!sheetsConfigured()) throw new Error("The Google Sheet script is not configured.");

  // Apps Script answers with a redirect to the result, which fetch follows as a GET.
  const res = await fetch(scriptUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: scriptSecret(), tab, key, headers, row }),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();

  let reply: Reply;
  try {
    reply = JSON.parse(text) as Reply;
  } catch {
    // A Google sign-in or error page: wrong URL, or the deployment isn't open to "Anyone".
    throw new Error(`Sheet script ${res.status}: no JSON reply. Check the URL ends in /exec and access is "Anyone".`);
  }
  if (!reply.ok) throw new Error(`Sheet script: ${reply.error}`);
  return reply.action;
}
