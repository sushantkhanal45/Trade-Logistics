/**
 * Sets up the admin account. The site has exactly one: there is no public sign-up and no roles.
 *
 *   npm run admin:create -w @pitl/web -- --email owner@example.com --name "Pawan"
 *
 * --email and --name default to ADMIN_EMAIL and ADMIN_NAME in apps/web/.env, so with
 * those and ADMIN_PASSWORD set, `npm run admin:create -w @pitl/web` needs no arguments.
 *
 * Run it again with the same email to reset the password. To hand the account to a new
 * email address, add --replace. Either way, every signed-in device is signed out.
 *
 * The password is asked for without echoing it. For CI or scripts, set ADMIN_PASSWORD instead.
 */
import { config } from "dotenv";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline";
import mongoose from "mongoose";
import { hashPassword } from "../src/lib/auth/password";
import { AdminSessionModel, AdminUserModel } from "../src/models";

config({ path: ".env" });

// Sign-in locks for 15 minutes after 5 wrong passwords (actions/admin/auth.ts), so 8 is enough here.
const MIN_PASSWORD = 8;

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    // Print the question, then stop echoing typed characters.
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput.bind(rl);
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s) => {
      if (s.startsWith(question)) write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      replace: { type: "boolean", default: false },
    },
  });

  const email = (values.email ?? process.env.ADMIN_EMAIL)?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Pass a valid --email (or set ADMIN_EMAIL in apps/web/.env).");

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (apps/web/.env).");
  await mongoose.connect(uri);

  const accounts = await AdminUserModel.find().select("email name").lean();
  if (accounts.length > 1) {
    throw new Error(
      `Found ${accounts.length} admin accounts (${accounts.map((a) => a.email).join(", ")}); the site expects one. Remove the extra ones first.`,
    );
  }
  const existing = accounts[0];
  if (existing && existing.email !== email && !values.replace) {
    throw new Error(`The admin account is ${existing.email}. To move it to ${email}, run again with --replace.`);
  }

  const name = (values.name ?? process.env.ADMIN_NAME)?.trim() || existing?.name;
  if (!name) throw new Error("Pass --name (or set ADMIN_NAME in apps/web/.env).");

  const password = process.env.ADMIN_PASSWORD || (await askHidden(`Password for ${email}: `));
  if (password.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters.`);
  if (!process.env.ADMIN_PASSWORD && password !== (await askHidden("Repeat password: "))) {
    throw new Error("Passwords don't match.");
  }

  const passwordHash = await hashPassword(password);
  if (existing) {
    // Same document, so the audit log and price history still point at it.
    await AdminUserModel.updateOne({ _id: existing._id }, { $set: { email, name, passwordHash, isActive: true } });
    await AdminSessionModel.deleteMany({ adminId: existing._id });
    const what = existing.email === email ? "Password reset" : `Moved from ${existing.email}`;
    console.log(`${what} for ${email}; signed out of every device.`);
  } else {
    await AdminUserModel.create({ email, name, passwordHash });
    console.log(`Created the admin account ${email}.`);
  }
}

main()
  .catch((e: Error) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
