import "server-only";
import { createHash } from "node:crypto";
import { DEMO_PHOTO_URL, PHOTO_FORMATS, PRODUCT_PHOTO_FOLDER, PRODUCT_PHOTO_ID, type UploadTicket } from "./product-photos";

// Cloudinary through its REST API; the official SDK adds a dependency for two calls.

type Credentials = { cloudName: string; apiKey: string; apiSecret: string };

function credentials(): Credentials | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

/**
 * Cloudinary's request signature: the parameters sorted by name, joined as a query
 * string (no encoding), then the API secret, hashed with SHA-1.
 */
function sign(params: Record<string, string>, apiSecret: string): string {
  const query = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(query + apiSecret).digest("hex");
}

/**
 * A one-off permission for the browser to upload one photo into the product folder.
 * The signed parameters can't be changed by the browser, so it can't pick another
 * folder, upload a non-image or skip the size limit. Cloudinary accepts a signature
 * for one hour.
 */
export function productUploadTicket(): UploadTicket | null {
  const c = credentials();
  if (!c) return null;
  const params = {
    folder: PRODUCT_PHOTO_FOLDER,
    allowed_formats: PHOTO_FORMATS.join(","),
    // Phone photos are often 4000px+; nothing on the site shows more than 2000px.
    transformation: "c_limit,w_2000,h_2000",
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload`,
    fields: { ...params, api_key: c.apiKey, signature: sign(params, c.apiSecret) },
  };
}

const SQUARE = "ar_1:1,c_fill,g_auto";

/**
 * Delivery URL of a product photo. The site shows product photos square everywhere, so
 * the URL asks Cloudinary for a square crop around the subject (g_auto); the image
 * loader adds the width and format per request.
 */
export function photoUrl(publicId: string): string | null {
  // Demo seed photos are full links already (see DEMO_PHOTO_URL).
  if (DEMO_PHOTO_URL.test(publicId)) return publicId;
  const c = credentials();
  return c ? `https://res.cloudinary.com/${c.cloudName}/image/upload/${SQUARE}/${publicId}` : null;
}

/** Side of the square share image, in pixels. */
export const SHARE_PHOTO_SIZE = 600;

/**
 * A product photo for link previews (WhatsApp, Facebook, Messenger): a 600 × 600 JPEG.
 * The plain delivery URL is the full uploaded file, often several MB from a phone camera,
 * and WhatsApp shows no picture at all for an image that large. JPEG, not WebP or
 * f_auto, because some link-preview crawlers can't read anything else.
 */
export function sharePhotoUrl(publicId: string): string | null {
  if (DEMO_PHOTO_URL.test(publicId)) return publicId;
  return squareJpegUrl(publicId, SHARE_PHOTO_SIZE);
}

/** Side of the square photo listed in the sitemap: large enough for Google Images. */
export const SITEMAP_PHOTO_SIZE = 1200;

/**
 * A product photo for the sitemap, so Google Images finds it: a 1200 × 1200 JPEG, since an
 * upload may be HEIC, which Google can't read. Only the client's own uploads; demo photos
 * from Wikimedia aren't the firm's to list. Null for anything else.
 */
export function sitemapPhotoUrl(publicId: string): string | null {
  return PRODUCT_PHOTO_ID.test(publicId) ? squareJpegUrl(publicId, SITEMAP_PHOTO_SIZE) : null;
}

function squareJpegUrl(publicId: string, size: number): string | null {
  const c = credentials();
  return c ? `https://res.cloudinary.com/${c.cloudName}/image/upload/${SQUARE},w_${size}/f_jpg,q_auto/${publicId}` : null;
}

/**
 * Deletes photos from Cloudinary. Best effort: a failure leaves an unused file behind
 * (logged), never a broken product, so callers run it after the database change.
 */
export async function deletePhotos(publicIds: string[]): Promise<void> {
  const c = credentials();
  if (!c) return;
  // Demo links aren't Cloudinary files, so there is nothing to delete for them.
  for (const publicId of publicIds.filter((id) => PRODUCT_PHOTO_ID.test(id))) {
    const params = { public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
    const body = new URLSearchParams({ ...params, api_key: c.apiKey, signature: sign(params, c.apiSecret) });
    try {
      const res = await fetch(`https://api.cloudinary.com/v1_1/${c.cloudName}/image/destroy`, { method: "POST", body });
      const json = (await res.json()) as { result?: string };
      // "not found" means it is already gone, which is the outcome we want.
      if (json.result !== "ok" && json.result !== "not found") throw new Error(JSON.stringify(json));
    } catch (err) {
      console.error(`Could not delete Cloudinary photo ${publicId}`, err);
    }
  }
}
