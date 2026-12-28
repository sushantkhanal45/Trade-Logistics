/**
 * Makes the key pair the site signs order alerts with (web push "VAPID" keys) and adds it to
 * an env file, without printing the private key.
 *
 *   npm run push:keys -w @pitl/web                         # adds them to apps/web/.env
 *   npm run push:keys -w @pitl/web -- --file .env.vercel   # a pair for the live site
 *
 * Use a different pair for the live site than on your computer: each phone that switches
 * alerts on is tied to the pair it was switched on with, so alerts from a local test never
 * reach the owner's phone. Copy the two lines from that file into Vercel → Settings →
 * Environment Variables (Production), then delete the file.
 *
 * A file that already has keys is left alone; --replace makes a new pair. After replacing,
 * every device has to switch alerts off and on again (Settings → Order alerts shows which).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import webpush from "web-push";

const { values } = parseArgs({
  options: { file: { type: "string", default: ".env" }, replace: { type: "boolean", default: false } },
});
const file = values.file;
const NAMES = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"] as const;

const text = existsSync(file) ? readFileSync(file, "utf8") : "";
const has = (name: string) => new RegExp(`^${name}=["']?[A-Za-z0-9_-]{20,}`, "m").test(text);

if (NAMES.every(has) && !values.replace) {
  console.log(`${file} already has push keys. Nothing changed (add --replace for a new pair).`);
  process.exit(0);
}

const keys = webpush.generateVAPIDKeys();
const lines: Record<(typeof NAMES)[number], string> = {
  VAPID_PUBLIC_KEY: `VAPID_PUBLIC_KEY=${keys.publicKey}`,
  VAPID_PRIVATE_KEY: `VAPID_PRIVATE_KEY=${keys.privateKey}`,
};

let next = text;
const added: string[] = [];
for (const name of NAMES) {
  const line = new RegExp(`^${name}=.*$`, "m");
  if (line.test(next)) {
    next = next.replace(line, lines[name]);
  } else {
    added.push(lines[name]);
  }
}
if (added.length) {
  if (next && !next.endsWith("\n")) next += "\n";
  next += `${next ? "\n" : ""}# Order alerts (web push), made by npm run push:keys\n${added.join("\n")}\n`;
}
writeFileSync(file, next);

console.log(`Push keys ${values.replace ? "replaced" : "added"} in ${file} (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY).`);
console.log("Restart the dev server to use them. The private key stays in the file: keep it out of chats and git.");
