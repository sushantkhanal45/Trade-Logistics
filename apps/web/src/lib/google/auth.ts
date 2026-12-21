import "server-only";
import { createSign } from "node:crypto";

// Google service-account sign-in (OAuth 2.0 JWT bearer flow) with Node's crypto, instead
// of the googleapis package, which is large for the few REST calls the site makes.

type ServiceAccount = { email: string; privateKey: string };

export function serviceAccount(): ServiceAccount | null {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  // Env files hold the PEM key on one line with literal "\n".
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  return email && privateKey ? { email, privateKey } : null;
}

const base64url = (data: string | Buffer) => Buffer.from(data).toString("base64url");

const tokens = new Map<string, { token: string; expiresAt: number }>();

/** An access token for the given scope, reused until five minutes before it expires. */
export async function googleAccessToken(scope: string): Promise<string> {
  const cached = tokens.get(scope);
  if (cached && cached.expiresAt - 5 * 60_000 > Date.now()) return cached.token;

  const account = serviceAccount();
  if (!account) throw new Error("Google service account is not configured.");

  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({ iss: account.email, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
  );
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(account.privateKey);
  const assertion = `${header}.${claims}.${base64url(signature)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(`Google sign-in failed (${res.status}): ${json.error_description ?? "no token"}`);
  }
  tokens.set(scope, { token: json.access_token, expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000 });
  return json.access_token;
}
