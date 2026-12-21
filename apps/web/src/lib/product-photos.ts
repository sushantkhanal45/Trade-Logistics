// Product photo rules shared by the admin form (browser) and the server.
// Files go from the browser straight to Cloudinary; the product stores only the public ID.

/** Cloudinary folder for product photos. Saved IDs must sit directly inside it. */
export const PRODUCT_PHOTO_FOLDER = "pitl/products";
export const PRODUCT_PHOTO_ID = /^pitl\/products\/[A-Za-z0-9_-]{1,100}$/;

export const MAX_PRODUCT_PHOTOS = 8;
/** Cloudinary's upload limit on the free plan. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
/** HEIC so iPhone photos work as they are; Cloudinary converts on delivery. */
export const PHOTO_FORMATS = ["jpg", "png", "webp", "heic"] as const;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

export type ProductPhoto = {
  publicId: string;
  width: number;
  height: number;
};

/** What the browser needs to send one signed upload to Cloudinary. */
export type UploadTicket = {
  url: string;
  fields: Record<string, string>;
};
