import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { connectDb } from "./db";
import { OrderModel, SettingModel, type Order } from "@/models";

/**
 * Buyers have no login (PRD A7), so each order gets a private link: /order/<orderNo>?t=<token>.
 * Only a SHA-256 of the token is stored, so a database leak does not reveal working links.
 */
export function newAccessToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type BuyerOrder = Pick<
  Order,
  | "orderNo"
  | "status"
  | "customerName"
  | "mobile"
  | "email"
  | "country"
  | "fulfilment"
  | "address"
  | "city"
  | "region"
  | "postalCode"
  | "notes"
  | "items"
  | "subtotalPaisa"
  | "deliveryChargePaisa"
  | "totalPaisa"
  | "transactionId"
  | "expiresAt"
> & { createdAt: Date };

const buyerFields =
  "orderNo status customerName mobile email country fulfilment address city region postalCode notes items subtotalPaisa deliveryChargePaisa totalPaisa transactionId expiresAt createdAt";

/** The order behind a private link, or null if the number or token is wrong. */
export async function getBuyerOrder(orderNo: string, token: string): Promise<BuyerOrder | null> {
  if (!/^PITL-\d{4}-\d{2}-\d{5}$/.test(orderNo) || token.length < 20 || token.length > 64) return null;
  await connectDb();
  return OrderModel.findOne({ orderNo, accessTokenHash: hashToken(token) })
    .select(buyerFields)
    .lean<BuyerOrder>();
}

/** FR-14: the business QR and account details, set by the owner. Null until configured. */
export type PaymentQr = {
  imageUrl: string;
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
};

export async function getPaymentQr(): Promise<PaymentQr | null> {
  await connectDb();
  const row = await SettingModel.findById("payment.qr").lean();
  const value = row?.value as Partial<PaymentQr> | undefined;
  return value?.imageUrl ? (value as PaymentQr) : null;
}
