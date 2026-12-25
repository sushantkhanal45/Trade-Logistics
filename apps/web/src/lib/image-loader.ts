"use client";

import type { ImageLoaderProps } from "next/image";

/**
 * A Wikimedia Commons thumbnail link (the demo photos): ".../thumb/e/e4/Name.jpg/1920px-Name.jpg".
 * Groups: the folder up to the width, the width in the link, the file name.
 */
const WIKIMEDIA_THUMB = /^(https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/[^?]+\/)(\d+)px-([^/?]+)$/;

/** The only thumbnail widths Wikimedia serves; any other width is refused (HTTP 400). See https://www.mediawiki.org/wiki/Common_thumbnail_sizes */
const WIKIMEDIA_WIDTHS = [120, 250, 330, 500, 960, 1280, 1920] as const;

export function isWikimediaThumb(src: string): boolean {
  return WIKIMEDIA_THUMB.test(src);
}

/**
 * next/image loader (images.loaderFile). Cloudinary photos are resized and converted
 * (WebP/AVIF) by Cloudinary itself, so the site never stores or processes images.
 * Wikimedia thumbnails are swapped for the copy nearest the width asked for; Pexels
 * photos (the demo banners) are resized and compressed by Pexels. Anything
 * else is served as it is; data: and blob: URLs never reach a loader.
 */
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  const marker = "/image/upload/";
  const at = src.indexOf(marker);
  if (src.startsWith("https://res.cloudinary.com/") && at !== -1) {
    const head = src.slice(0, at + marker.length);
    const rest = src.slice(head.length);
    const delivery = `f_auto,q_${quality ?? "auto"},w_${width}`;
    // A crop the URL asks for (e.g. "ar_1:1,c_fill,g_auto") goes in the same step as the
    // width, so the result is exactly width × width; otherwise just cap the width.
    const [first, ...others] = rest.split("/");
    if (/^ar_[\d.:]+,c_fill/.test(first)) return `${head}${first},${delivery}/${others.join("/")}`;
    return `${head}c_limit,${delivery}/${rest}`;
  }
  if (src.startsWith("https://images.pexels.com/photos/")) {
    return `${src.split("?")[0]}?auto=compress&cs=tinysrgb&w=${width}`;
  }
  const wiki = WIKIMEDIA_THUMB.exec(src);
  if (wiki) {
    // Never wider than the copy in the link: Wikimedia refuses widths over the original's,
    // and the link's width is one it is known to serve.
    const linked = Number(wiki[2]);
    const fit = WIKIMEDIA_WIDTHS.find((w) => w >= width && w <= linked) ?? linked;
    return `${wiki[1]}${fit}px-${wiki[3]}`;
  }
  // next/image requires the width in the URL; it is ignored for files served as they are.
  return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
