"use client";

import type { ImageLoaderProps } from "next/image";

/**
 * next/image loader (images.loaderFile). Cloudinary photos are resized and converted
 * (WebP/AVIF) by Cloudinary itself, so the site never stores or processes images.
 * Anything else is served as it is; data: and blob: URLs never reach a loader.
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
  // next/image requires the width in the URL; it is ignored for files served as they are.
  return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
