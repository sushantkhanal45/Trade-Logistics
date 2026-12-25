import { describe, expect, it } from "vitest";
import imageLoader, { isWikimediaThumb } from "@/lib/image-loader";

const WIKI = "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Patates.jpg/1920px-Patates.jpg";

describe("image loader", () => {
  it("asks Wikimedia only for widths it serves, rounding up", () => {
    expect(imageLoader({ src: WIKI, width: 384 })).toBe(WIKI.replace("1920px-", "500px-"));
    expect(imageLoader({ src: WIKI, width: 640 })).toBe(WIKI.replace("1920px-", "960px-"));
    expect(imageLoader({ src: WIKI, width: 250 })).toBe(WIKI.replace("1920px-", "250px-"));
  });

  it("never asks Wikimedia for more than the copy in the link", () => {
    expect(imageLoader({ src: WIKI, width: 3840 })).toBe(WIKI);
    const small = WIKI.replace("1920px-", "960px-");
    expect(imageLoader({ src: small, width: 1200 })).toBe(small);
  });

  it("tells Wikimedia thumbnails apart from other links", () => {
    expect(isWikimediaThumb(WIKI)).toBe(true);
    expect(isWikimediaThumb("https://upload.wikimedia.org/wikipedia/commons/a/ab/Patates.jpg")).toBe(false);
    expect(isWikimediaThumb("https://res.cloudinary.com/demo/image/upload/v1/x.jpg")).toBe(false);
  });

  it("asks Pexels for a compressed copy at the width wanted", () => {
    expect(imageLoader({ src: "https://images.pexels.com/photos/1/pexels-photo-1.jpeg", width: 828 })).toBe(
      "https://images.pexels.com/photos/1/pexels-photo-1.jpeg?auto=compress&cs=tinysrgb&w=828",
    );
  });

  it("resizes Cloudinary photos in Cloudinary", () => {
    expect(imageLoader({ src: "https://res.cloudinary.com/demo/image/upload/v1/x.jpg", width: 640 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/c_limit,f_auto,q_auto,w_640/v1/x.jpg",
    );
  });
});
