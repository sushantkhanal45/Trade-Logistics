import { describe, expect, it } from "vitest";
import { normalizeSocialLink, parseSocialLinks, parseStoredSocialLinks, socialList } from "@/lib/social";

const url = (r: ReturnType<typeof normalizeSocialLink>) => (r.ok ? r.url : `error: ${r.message}`);

describe("normalizeSocialLink", () => {
  it("treats an empty field as no link", () => {
    expect(url(normalizeSocialLink("facebook", "  "))).toBeNull();
  });

  it("accepts a full link and forces https", () => {
    expect(url(normalizeSocialLink("facebook", "http://www.facebook.com/pawantrade"))).toBe("https://www.facebook.com/pawantrade");
    expect(url(normalizeSocialLink("facebook", "https://m.facebook.com/pawantrade#about"))).toBe("https://m.facebook.com/pawantrade");
  });

  it("adds https:// when it is missing", () => {
    expect(url(normalizeSocialLink("instagram", "instagram.com/pawan.trade"))).toBe("https://instagram.com/pawan.trade");
  });

  it("builds the profile link from a username", () => {
    expect(url(normalizeSocialLink("instagram", "@pawan.trade"))).toBe("https://www.instagram.com/pawan.trade");
    expect(url(normalizeSocialLink("instagram", "pawan.trade"))).toBe("https://www.instagram.com/pawan.trade");
    expect(url(normalizeSocialLink("threads", "@pawantrade"))).toBe("https://www.threads.com/@pawantrade");
    expect(url(normalizeSocialLink("tiktok", "pawantrade"))).toBe("https://www.tiktok.com/@pawantrade");
    expect(url(normalizeSocialLink("youtube", "@pawantrade"))).toBe("https://www.youtube.com/@pawantrade");
  });

  it("accepts both Threads domains", () => {
    expect(url(normalizeSocialLink("threads", "https://www.threads.net/@pawantrade"))).toBe("https://www.threads.net/@pawantrade");
  });

  it("refuses a link to another site", () => {
    expect(url(normalizeSocialLink("facebook", "https://www.instagram.com/pawantrade"))).toMatch(/not a Facebook link/);
    expect(url(normalizeSocialLink("facebook", "https://facebook.com.evil.example/x"))).toMatch(/not a Facebook link/);
  });

  it("refuses the bare site with no page", () => {
    expect(url(normalizeSocialLink("facebook", "facebook.com"))).toMatch(/Add your page name/);
  });

  it("refuses other schemes", () => {
    expect(url(normalizeSocialLink("facebook", "javascript://facebook.com/%0aalert(1)"))).toMatch(/https/);
  });
});

describe("parseSocialLinks", () => {
  it("keeps only filled fields", () => {
    expect(parseSocialLinks({ facebook: "facebook.com/pawantrade", instagram: "" })).toEqual({
      ok: true,
      links: { facebook: "https://facebook.com/pawantrade" },
    });
  });

  it("names the first field with a problem", () => {
    const result = parseSocialLinks({ facebook: "facebook.com/ok", threads: "https://example.com/x" });
    expect(result).toMatchObject({ ok: false, field: "threads" });
  });
});

describe("parseStoredSocialLinks and socialList", () => {
  it("drops unknown keys and bad values, and lists in platform order", () => {
    const links = parseStoredSocialLinks({
      youtube: "https://www.youtube.com/@pawantrade",
      facebook: "https://www.facebook.com/pawantrade",
      twitter: "https://x.com/pawantrade",
      instagram: "https://evil.example/",
      threads: 42,
    });
    expect(socialList(links).map((l) => l.key)).toEqual(["facebook", "youtube"]);
  });

  it("returns nothing for a missing setting", () => {
    expect(parseStoredSocialLinks(undefined)).toEqual({});
  });
});
