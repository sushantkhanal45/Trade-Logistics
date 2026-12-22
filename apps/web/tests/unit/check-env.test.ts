import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const dir = mkdtempSync(join(tmpdir(), "pitl-env-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Runs scripts/check-env.ts on a temporary env file. */
function check(contents: string, ...args: string[]) {
  const file = join(dir, `${Math.random().toString(36).slice(2)}.env`);
  writeFileSync(file, contents);
  // A clean environment, so the developer's own variables don't leak into the check.
  const env: NodeJS.ProcessEnv = { NODE_ENV: "test", PATH: process.env.PATH, SystemRoot: process.env.SystemRoot };
  const r = spawnSync(process.execPath, ["--import", "tsx", "scripts/check-env.ts", "--file", file, ...args], {
    cwd: join(__dirname, "../.."),
    env,
    encoding: "utf8",
  });
  return { code: r.status, out: r.stdout + r.stderr };
}

const SECRET = "x".repeat(40);
const LIVE = `
MONGODB_URI="mongodb+srv://user:SuperSecretPw1@cluster.mongodb.net/pitl"
NEXT_PUBLIC_SITE_URL="https://pawantrade.com.np"
CRON_SECRET="${SECRET}"
OUTBOX_SECRET="${SECRET}y"
RESEND_API_KEY="re_live_key_123456"
EMAIL_FROM="Pawan Trade <orders@pawantrade.com.np>"
OWNER_EMAIL="owner@pawantrade.com.np"
NEXT_PUBLIC_WHATSAPP_NUMBER="9779800000000"
CLOUDINARY_CLOUD_NAME="demo"
CLOUDINARY_API_KEY="123"
CLOUDINARY_API_SECRET="abc"
GOOGLE_SERVICE_ACCOUNT_EMAIL="sheets@project.iam.gserviceaccount.com"
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"
GOOGLE_SHEET_ID="sheet-id"
`;

describe("env:check", () => {
  it("passes a complete live configuration", () => {
    const r = check(LIVE, "--launch");
    expect(r.out).toContain("All required variables are set.");
    expect(r.code).toBe(0);
  });

  it("never prints a value", () => {
    const r = check(LIVE + 'ADMIN_PASSWORD="AdminPw-999"\n', "--launch");
    for (const secret of ["SuperSecretPw1", SECRET, "re_live_key_123456", "AdminPw-999", "abc"]) {
      expect(r.out).not.toContain(secret);
    }
  });

  it("only needs the database and site URL outside launch mode", () => {
    const r = check('MONGODB_URI="mongodb://127.0.0.1:27017/pitl"\nNEXT_PUBLIC_SITE_URL="http://localhost:3000"\n');
    expect(r.code).toBe(0);
  });

  it("flags local and test settings at launch", () => {
    const r = check(
      LIVE.replace(/MONGODB_URI=.*/, 'MONGODB_URI="mongodb://127.0.0.1:27017/pitl"')
        .replace(/NEXT_PUBLIC_SITE_URL=.*/, 'NEXT_PUBLIC_SITE_URL="http://localhost:3000"') + 'ADMIN_PASSWORD="x"\n',
      "--launch",
    );
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/MONGODB_URI\s+INVALID: points at a local database/);
    expect(r.out).toMatch(/NEXT_PUBLIC_SITE_URL\s+INVALID/);
    expect(r.out).toMatch(/ADMIN_PASSWORD\s+remove from the host/);
  });

  it("explains malformed values", () => {
    const r = check(
      LIVE.replace(/CRON_SECRET=.*/, 'CRON_SECRET="short"')
        .replace(/RESEND_API_KEY=.*/, 'RESEND_API_KEY="abc123"')
        .replace(/NEXT_PUBLIC_WHATSAPP_NUMBER=.*/, 'NEXT_PUBLIC_WHATSAPP_NUMBER="+977 98"')
        .replace(/OWNER_EMAIL=.*/, 'OWNER_EMAIL="owner"'),
      "--launch",
    );
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/CRON_SECRET\s+INVALID/);
    expect(r.out).toMatch(/RESEND_API_KEY\s+INVALID/);
    expect(r.out).toMatch(/NEXT_PUBLIC_WHATSAPP_NUMBER\s+INVALID/);
    expect(r.out).toMatch(/OWNER_EMAIL\s+INVALID/);
  });

  it("fails when the file is missing", () => {
    const r = spawnSync(process.execPath, ["--import", "tsx", "scripts/check-env.ts", "--file", join(dir, "nope.env")], {
      cwd: join(__dirname, "../.."),
      encoding: "utf8",
    });
    expect(r.status).toBe(1);
  });
});
