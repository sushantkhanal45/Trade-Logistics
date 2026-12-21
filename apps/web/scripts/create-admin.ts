/**
 * Creates an admin account, or resets the password of an existing one.
 * There is no public sign-up: the first owner is created here.
 *
 *   npm run admin:create -w @pitl/web -- --email owner@example.com --name "Pawan" --role OWNER
 *
 * The password is asked for without echoing it. For CI or scripts, set ADMIN_PASSWORD instead.
 */
import { config } from "dotenv";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline";
import mongoose from "mongoose";
import { hashPassword } from "../src/lib/auth/password";
import { ADMIN_ROLES, AdminSessionModel, AdminUserModel } from "../src/models";

config({ path: ".env.local" });

const MIN_PASSWORD = 10;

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
      role: { type: "string", default: "OWNER" },
    },
  });

  const email = values.email?.trim().toLowerCase();
  const role = values.role?.toUpperCase() as (typeof ADMIN_ROLES)[number];
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Pass a valid --email.");
  if (!ADMIN_ROLES.includes(role)) throw new Error(`--role must be one of ${ADMIN_ROLES.join(", ")}.`);

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (apps/web/.env.local).");
  await mongoose.connect(uri);

  const existing = await AdminUserModel.findOne({ email }).lean();
  const name = values.name?.trim() || existing?.name;
  if (!name) throw new Error("Pass --name for a new account.");

  const password = process.env.ADMIN_PASSWORD ?? (await askHidden(`Password for ${email}: `));
  if (password.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters.`);
  if (!process.env.ADMIN_PASSWORD && password !== (await askHidden("Repeat password: "))) {
    throw new Error("Passwords don't match.");
  }

  const passwordHash = await hashPassword(password);
  if (existing) {
    await AdminUserModel.updateOne({ _id: existing._id }, { $set: { name, role, passwordHash, isActive: true } });
    // A password reset signs the account out everywhere.
    await AdminSessionModel.deleteMany({ adminId: existing._id });
    console.log(`Updated ${email} (${role}); password reset and existing sessions signed out.`);
  } else {
    await AdminUserModel.create({ email, name, role, passwordHash });
    console.log(`Created ${role.toLowerCase()} account ${email}.`);
  }
}

main()
  .catch((e: Error) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
