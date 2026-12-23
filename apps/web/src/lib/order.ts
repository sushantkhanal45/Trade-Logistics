import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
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
  | "preferredDate"
  | "notes"
  | "items"
  | "subtotalPaisa"
  | "deliveryChargePaisa"
  | "deliveryConfirmed"
  | "rejectionReason"
  | "totalPaisa"
  | "transactionId"
  | "expiresAt"
> & { _id: Types.ObjectId; createdAt: Date };

const buyerFields =
  "orderNo status customerName mobile email country fulfilment address city region postalCode preferredDate notes items subtotalPaisa deliveryChargePaisa deliveryConfirmed rejectionReason totalPaisa transactionId expiresAt createdAt";

/** The order behind a private link, or null if the number or token is wrong. */
export async function getBuyerOrder(orderNo: string, token: string): Promise<BuyerOrder | null> {
  if (!/^PITL-\d{4}-\d{2}-\d{5}$/.test(orderNo) || token.length < 20 || token.length > 64) return null;
  await connectDb();
  return OrderModel.findOne({ orderNo, accessTokenHash: hashToken(token) })
    .select(buyerFields)
    .lean<BuyerOrder>();
}

/** Setting key for the payment QR and account details (edited in /admin/settings). */
export const PAYMENT_QR_KEY = "payment.qr";

/** How the setting is stored: the image itself, since no file storage is set up (it is small). */
export type PaymentQrSetting = {
  image?: { mime: string; base64: string };
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
};

/** FR-14: the business QR and account details as shown to buyers. Null until an image is uploaded. */
export type PaymentQr = {
  imageUrl: string;
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
};

export async function getPaymentQrSetting(): Promise<PaymentQrSetting> {
  await connectDb();
  const row = await SettingModel.findById(PAYMENT_QR_KEY).lean();
  return (row?.value as PaymentQrSetting | undefined) ?? {};
}

export async function getPaymentQr(): Promise<PaymentQr | null> {
  const { image, ...account } = await getPaymentQrSetting();
  return image ? { imageUrl: `data:${image.mime};base64,${image.base64}`, ...account } : null;
}
