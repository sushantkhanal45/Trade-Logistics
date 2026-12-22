import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sheetsConfigured, upsertSheetRow } from "@/lib/google/sheets";

const URL = "https://script.google.com/macros/s/AKfy-test/exec";
const SECRET = "s".repeat(40);
const HEADERS = ["Record type", "Reference no."] as const;

function replyWith(body: string, status = 200) {
  const fetchMock = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Google Sheet script client", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_SCRIPT_URL", URL);
    vi.stubEnv("GOOGLE_SCRIPT_SECRET", SECRET);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("posts the tab, reference, headers, row and secret to the script", async () => {
    const fetchMock = replyWith(JSON.stringify({ ok: true, action: "added" }));
    const action = await upsertSheetRow("2026-12 Dec", "RFQ-2026-12-00001", HEADERS, ["Quote", "RFQ-2026-12-00001"]);

    expect(action).toBe("added");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(URL);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      secret: SECRET,
      tab: "2026-12 Dec",
      key: "RFQ-2026-12-00001",
      headers: [...HEADERS],
      row: ["Quote", "RFQ-2026-12-00001"],
    });
  });

  it("reports an update of an existing row", async () => {
    replyWith(JSON.stringify({ ok: true, action: "updated" }));
    await expect(upsertSheetRow("2026-12 Dec", "PITL-2026-12-00001", HEADERS, ["Order", "x"])).resolves.toBe("updated");
  });

  it("throws the script's error, so the outbox retries", async () => {
    replyWith(JSON.stringify({ ok: false, error: "Wrong secret." }));
    await expect(upsertSheetRow("2026-12 Dec", "k", HEADERS, [])).rejects.toThrow("Sheet script: Wrong secret.");
  });

  it("explains a Google sign-in page instead of JSON (wrong URL or access)", async () => {
    replyWith("<!DOCTYPE html><title>Sign in</title>", 200);
    await expect(upsertSheetRow("2026-12 Dec", "k", HEADERS, [])).rejects.toThrow(/no JSON reply.*Anyone/);
  });

  it("is not configured, and sends nothing, without both settings", async () => {
    vi.stubEnv("GOOGLE_SCRIPT_SECRET", "");
    const fetchMock = replyWith("{}");
    expect(sheetsConfigured()).toBe(false);
    await expect(upsertSheetRow("2026-12 Dec", "k", HEADERS, [])).rejects.toThrow("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
