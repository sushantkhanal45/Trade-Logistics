import "server-only";
import { headers } from "next/headers";
import { userAgent } from "next/server";

/**
 * Rows per page in the admin's Orders, Enquiries and Products lists. On a phone each row is
 * a card, so a shorter page stays a few swipes long; tablets and computers show a table.
 */
export const LIST_PAGE_SIZE = { computer: 30, phone: 15 } as const;

/** The server can't see the screen, so the browser's device type decides. */
export async function listPageSize(): Promise<number> {
  const { device } = userAgent({ headers: await headers() });
  return device.type === "mobile" ? LIST_PAGE_SIZE.phone : LIST_PAGE_SIZE.computer;
}
