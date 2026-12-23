import "server-only";

/*
 * Email through Resend's HTTP API (FR-10). No SDK: one POST is all we need.
 *
 *   RESEND_API_KEY  from the Resend dashboard
 *   EMAIL_FROM      a sender on a domain verified in Resend, e.g. "Pawan Trade <orders@example.com>"
 *   OWNER_EMAIL     where new orders, payments, quote requests and enquiries are reported
 *
 * Until all three are set, no email is queued or sent (see enqueueEmail in lib/outbox.ts).
 * Emails start with the first order, enquiry or payment after they are set.
 */

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.OWNER_EMAIL);
}

export const ownerEmail = () => process.env.OWNER_EMAIL ?? "";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** The buyer's address on owner alerts, so "Reply" goes to them. */
  replyTo?: string;
};

export class EmailError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Sends one email. `idempotencyKey` is the outbox job key: if a run dies after Resend
 * accepted the message but before the job was marked done, the retry carries the same
 * key and Resend does not send a second copy (it remembers keys for 24 hours).
 */
export async function sendEmail(message: EmailMessage, idempotencyKey: string): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(message.replyTo && { reply_to: message.replyTo }),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Resend explains the problem in the body (bad key, unverified domain, rate limit…).
    const detail = await res.text().catch(() => "");
    throw new EmailError(`Resend ${res.status}: ${detail.slice(0, 300)}`, res.status);
  }
}
