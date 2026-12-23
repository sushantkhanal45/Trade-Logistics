/**
 * The business's social media pages, edited in Admin → Settings and shown in the
 * footer and on the contact page. Plain functions with no database access, so the
 * admin form, the server action and the public pages share one set of rules.
 */

export const SOCIAL_PLATFORMS = [
  { key: "facebook", name: "Facebook", hosts: ["facebook.com", "fb.com", "fb.me"], profile: (h: string) => `https://www.facebook.com/${h}` },
  { key: "instagram", name: "Instagram", hosts: ["instagram.com", "instagr.am"], profile: (h: string) => `https://www.instagram.com/${h}` },
  { key: "threads", name: "Threads", hosts: ["threads.com", "threads.net"], profile: (h: string) => `https://www.threads.com/@${h}` },
  { key: "tiktok", name: "TikTok", hosts: ["tiktok.com"], profile: (h: string) => `https://www.tiktok.com/@${h}` },
  { key: "youtube", name: "YouTube", hosts: ["youtube.com", "youtu.be"], profile: (h: string) => `https://www.youtube.com/@${h}` },
] as const;

export type SocialKey = (typeof SOCIAL_PLATFORMS)[number]["key"];

/** Only the platforms that have a link; the rest are left out, not stored empty. */
export type SocialLinks = Partial<Record<SocialKey, string>>;

const MAX_LENGTH = 200;
const HANDLE = /^@?([A-Za-z0-9._-]{1,60})$/;

/** "www.facebook.com" and "m.facebook.com" count as facebook.com. */
function hostMatches(host: string, allowed: readonly string[]): boolean {
  const bare = host.toLowerCase().replace(/^(www|m|web)\./, "");
  return allowed.some((h) => bare === h || bare.endsWith(`.${h}`));
}

/**
 * Turns what the admin typed into a full https link, or explains what is wrong.
 * Accepts a link with or without https:// ("facebook.com/pawantrade") or a bare
 * handle ("@pawantrade"). A link to another site is refused, so a typo or a pasted
 * link to the wrong platform never reaches the footer.
 */
export function normalizeSocialLink(key: SocialKey, input: string): { ok: true; url: string | null } | { ok: false; message: string } {
  const platform = SOCIAL_PLATFORMS.find((p) => p.key === key)!;
  const value = input.trim();
  if (!value) return { ok: true, url: null };
  if (value.length > MAX_LENGTH) return { ok: false, message: `Keep the link under ${MAX_LENGTH} characters.` };

  // "@pawan.trade" or "pawan.trade" is a username; "facebook.com" alone is the site, handled below.
  const handle = HANDLE.exec(value);
  if (handle && (value.startsWith("@") || !hostMatches(value, platform.hosts))) {
    return { ok: true, url: platform.profile(handle[1]!) };
  }

  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return { ok: false, message: `Paste the link to your ${platform.name} page, or type your @username.` };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, message: "Use a link that starts with https://." };
  if (!hostMatches(url.hostname, platform.hosts)) {
    return { ok: false, message: `This is not a ${platform.name} link. It should start with ${platform.hosts[0]}/…` };
  }
  if (url.pathname === "/" && !url.search) return { ok: false, message: `Add your page name after ${platform.hosts[0]}/.` };

  url.protocol = "https:";
  url.hash = "";
  return { ok: true, url: url.toString() };
}

/** Checks a whole form. `field` names the first platform with a problem. */
export function parseSocialLinks(raw: Partial<Record<SocialKey, string>>): { ok: true; links: SocialLinks } | { ok: false; field: SocialKey; message: string } {
  const links: SocialLinks = {};
  for (const { key } of SOCIAL_PLATFORMS) {
    const result = normalizeSocialLink(key, raw[key] ?? "");
    if (!result.ok) return { ok: false, field: key, message: result.message };
    if (result.url) links[key] = result.url;
  }
  return { ok: true, links };
}

/** Reads the stored setting, keeping only links that still pass the rules above. */
export function parseStoredSocialLinks(value: unknown): SocialLinks {
  if (!value || typeof value !== "object") return {};
  const stored = value as Record<string, unknown>;
  const links: SocialLinks = {};
  for (const { key } of SOCIAL_PLATFORMS) {
    const raw = stored[key];
    if (typeof raw !== "string") continue;
    const result = normalizeSocialLink(key, raw);
    if (result.ok && result.url) links[key] = result.url;
  }
  return links;
}

/** The links in display order, for rendering a row of icons. */
export function socialList(links: SocialLinks): { key: SocialKey; name: string; url: string }[] {
  return SOCIAL_PLATFORMS.flatMap((p) => (links[p.key] ? [{ key: p.key, name: p.name, url: links[p.key]! }] : []));
}
