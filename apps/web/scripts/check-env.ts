/**
 * Checks the environment variables before launch. Prints only whether each one is set
 * and well-formed, never its value.
 *
 *   npm run env:check -w @pitl/web                    reads apps/web/.env
 *   npm run env:check -w @pitl/web -- --launch        launch items become required
 *   npm run env:check -w @pitl/web -- --file .env.production --launch
 *
 * To check what the live site uses: `vercel env pull .env.production` in apps/web,
 * run with --file .env.production, then delete that file.
 * Exits with 1 when a required variable is missing or malformed.
 */
import { existsSync } from "node:fs";
import { config } from "dotenv";

const args = process.argv.slice(2);
const launch = args.includes("--launch");
const fileArg = args.indexOf("--file");
const file = fileArg >= 0 ? args[fileArg + 1] : ".env";

if (!file || !existsSync(file)) {
  console.error(`No env file at ${file ?? "(missing path)"}.`);
  process.exit(1);
}
config({ path: file, quiet: true });

type Need = "always" | "launch" | "optional" | "local";
type Check = { key: string; need: Need; test?: (v: string) => string | null };

const email = (v: string) => (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) ? null : "not an email address");
const longSecret = (v: string) => (v.length >= 32 ? null : "use at least 32 random characters");

const CHECKS: Check[] = [
  {
    key: "MONGODB_URI",
    need: "always",
    test: (v) => {
      if (!/^mongodb(\+srv)?:\/\//.test(v)) return "must start with mongodb:// or mongodb+srv://";
      if (launch && /127\.0\.0\.1|localhost/.test(v)) return "points at a local database";
      return null;
    },
  },
  {
    key: "NEXT_PUBLIC_SITE_URL",
    need: "always",
    test: (v) => {
      let url: URL;
      try {
        url = new URL(v);
      } catch {
        return "not a URL";
      }
      if (url.pathname !== "/" || url.search) return "use the bare origin, e.g. https://example.com";
      if (launch && url.protocol !== "https:") return "must be https at launch";
      if (launch && /localhost|127\.0\.0\.1|\.example$/.test(url.hostname)) return "still a test domain";
      return null;
    },
  },
  { key: "CRON_SECRET", need: "launch", test: longSecret },
  { key: "OUTBOX_SECRET", need: "launch", test: longSecret },
  { key: "RESEND_API_KEY", need: "launch", test: (v) => (v.startsWith("re_") ? null : "Resend keys start with re_") },
  {
    key: "EMAIL_FROM",
    need: "launch",
    test: (v) => email(v.match(/<([^>]+)>\s*$/)?.[1] ?? v) && 'use "Name <name@your-domain>"',
  },
  { key: "OWNER_EMAIL", need: "launch", test: email },
  {
    key: "NEXT_PUBLIC_WHATSAPP_NUMBER",
    need: "launch",
    test: (v) => (/^\d{8,15}$/.test(v) ? null : "digits only, with country code (e.g. 977…)"),
  },
  { key: "NEXT_PUBLIC_CONTACT_EMAIL", need: "optional", test: email },
  { key: "CLOUDINARY_CLOUD_NAME", need: "launch" },
  { key: "CLOUDINARY_API_KEY", need: "launch" },
  { key: "CLOUDINARY_API_SECRET", need: "launch" },
  { key: "GOOGLE_SERVICE_ACCOUNT_EMAIL", need: "launch", test: email },
  {
    key: "GOOGLE_PRIVATE_KEY",
    need: "launch",
    test: (v) => (v.includes("BEGIN PRIVATE KEY") ? null : "paste the whole private_key from the JSON key"),
  },
  { key: "GOOGLE_SHEET_ID", need: "launch" },
  // Used only by `npm run admin:create` on a developer's machine.
  { key: "ADMIN_EMAIL", need: "local" },
  { key: "ADMIN_NAME", need: "local" },
  { key: "ADMIN_PASSWORD", need: "local" },
];

let failed = 0;
const rows: string[] = [];
for (const { key, need, test } of CHECKS) {
  const value = process.env[key]?.trim() ?? "";
  const required = need === "always" || (need === "launch" && launch);
  let status: string;
  if (need === "local") {
    status = launch && value ? "remove from the host (only admin:create uses it)" : value ? "set" : "-";
  } else if (!value) {
    status = required ? "MISSING" : "not set";
    if (required) failed++;
  } else {
    const problem = test?.(value) ?? null;
    status = problem ? `INVALID: ${problem}` : "ok";
    if (problem) failed++;
  }
  rows.push(`${key.padEnd(30)} ${status}`);
}

console.log(`Checking ${file}${launch ? " for launch" : ""}\n`);
console.log(rows.join("\n"));
console.log(failed ? `\n${failed} problem(s).` : "\nAll required variables are set.");
process.exit(failed ? 1 : 0);
