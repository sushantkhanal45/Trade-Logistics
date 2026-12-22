/**
 * Builds the share-preview cards public/og/en.png and public/og/ne.png (1200 × 630),
 * shown when a page without its own photo is shared on WhatsApp or Facebook.
 *
 *   npm run og:cards -w @pitl/web
 *
 * Run it again after changing the home page wording or the business name.
 *
 * Why a real browser: Next's ImageResponse renderer can't join Devanagari letters
 * (conjuncts such as र्द and र्ति came out with stray halants), so the Nepali card
 * has to be drawn by Chrome or Edge. The text comes from the dictionaries; the
 * Mukta font files (OFL) sit next to this script.
 *
 * Uses CHROME_PATH if set, otherwise the usual Chrome/Edge install locations.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { site } from "../../src/config/site.ts";

const here = dirname(fileURLToPath(import.meta.url));
const web = resolve(here, "../..");
const out = join(web, "public/og");


function browser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error("No Chrome or Edge found. Set CHROME_PATH to its executable.");
  return found;
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const font = (file) => pathToFileURL(join(here, file)).href;

function html(lang) {
  const home = JSON.parse(readFileSync(join(web, `src/i18n/dictionaries/${lang}.json`), "utf8")).home;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
@font-face{font-family:Mukta;font-weight:400;src:url("${font("mukta-latin-400-normal.woff")}")}
@font-face{font-family:Mukta;font-weight:700;src:url("${font("mukta-latin-700-normal.woff")}")}
@font-face{font-family:Mukta;font-weight:400;src:url("${font("mukta-devanagari-400-normal.woff")}");unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}
@font-face{font-family:Mukta;font-weight:700;src:url("${font("mukta-devanagari-700-normal.woff")}");unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}
*{margin:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden}
body{display:flex;flex-direction:column;justify-content:space-between;padding:72px 80px;background:#fafaf9;color:#0f172a;font-family:Mukta,sans-serif}
.brand{display:flex;align-items:center;gap:20px;font-size:30px;font-weight:700}
.mark{width:64px;height:64px;border-radius:12px;background:#047857;color:#fff;display:grid;place-items:center;font-size:36px}
h1{font-size:64px;line-height:1.15;font-weight:700;max-width:960px}
p{margin-top:20px;font-size:30px;line-height:1.4;color:#475569;max-width:960px}
.place{display:flex;align-items:center;gap:16px;font-size:26px;font-weight:700;color:#047857}
.place:before{content:"";width:40px;height:4px;background:#ea580c}
</style></head><body>
<div class="brand"><div class="mark">P</div>${esc(site.name[lang])}</div>
<div><h1>${esc(home.heroTitle)}</h1><p>${esc(home.heroText)}</p></div>
<div class="place">${esc(home.eyebrow)}</div>
</body></html>`;
}

const exe = browser();
const work = join(tmpdir(), `pitl-og-${process.pid}`);
mkdirSync(work, { recursive: true });
mkdirSync(out, { recursive: true });
try {
  for (const lang of ["en", "ne"]) {
    const page = join(work, `${lang}.html`);
    writeFileSync(page, html(lang));
    const png = join(out, `${lang}.png`);
    execFileSync(exe, [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      `--user-data-dir=${join(work, "profile")}`,
      "--window-size=1200,630",
      "--virtual-time-budget=3000",
      `--screenshot=${png}`,
      pathToFileURL(page).href,
    ], { stdio: "ignore" });
    if (!existsSync(png)) throw new Error(`The browser did not write ${png}.`);
    console.log(`wrote ${png}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
