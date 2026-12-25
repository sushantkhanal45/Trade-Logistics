/**
 * Photos for the page banners and the Import & Export panel on the home page.
 *
 * DEMO PHOTOS from Pexels (https://www.pexels.com/license/): free to use, no credit
 * needed. They show trade in general, not the firm's own operations. Before launch,
 * swap in the client's own photos (uploaded to Cloudinary) by changing src.
 *
 * Pexels links are given without a size; the site's image loader (lib/image-loader.ts)
 * asks Pexels for the smallest copy that fills the space.
 */
export type SitePhoto = {
  src: string;
  /** Pexels page the photo came from, to find it again. */
  source: string;
};

const pexels = (id: number): string => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`;

export const PAGE_PHOTOS = {
  /** Stacked sacks and hand trucks in a warehouse. */
  products: { src: pexels(32990761), source: "https://www.pexels.com/photo/32990761/" },
  /** Container port from above. */
  importExport: { src: pexels(3063470), source: "https://www.pexels.com/photo/3063470/" },
  /** Goods truck on a highway. */
  about: { src: pexels(14005602), source: "https://www.pexels.com/photo/14005602/" },
  /** Green paddy field below wooded hills. */
  contact: { src: pexels(17707861), source: "https://www.pexels.com/photo/17707861/" },
} satisfies Record<string, SitePhoto>;

/** Beside Import & Export on the home page: stacked shipping containers. */
export const TRADE_PHOTO: SitePhoto = { src: pexels(13766343), source: "https://www.pexels.com/photo/13766343/" };
