import type { Locale } from "@/i18n/config";
import { formatNpr, formatNumber } from "@/lib/format";

/** One cart line as it appears on the estimate. `rate` is null for "price on request". */
export type EstimateLine = {
  name: string;
  unit: string;
  quantity: number;
  rate: number | null;
  amount: number;
};

export type EstimateText = {
  estimateTitle: string;
  estimateDate: string;
  colItem: string;
  colRate: string;
  colAmount: string;
  priceOnRequest: string;
  estimatedTotal: string;
  estimateNotice: string;
  waIntro: string;
  waTotal: string;
  waNote: string;
};

export type Estimate = {
  locale: Locale;
  firmName: string;
  address: string;
  date: string;
  lines: EstimateLine[];
  total: number;
  text: EstimateText;
};

export const quantityText = (l: EstimateLine, locale: Locale) => `${formatNumber(l.quantity, locale)} × ${l.unit}`;

/** The cart as a WhatsApp message: one line per product, then the estimated total. */
export function estimateMessage(e: Estimate): string {
  const { text: t, locale } = e;
  const lines = e.lines.map((l, i) => {
    const price =
      l.rate === null ? ` (${t.priceOnRequest})` : ` × ${formatNpr(l.rate, locale)} = ${formatNpr(l.amount, locale)}`;
    return `${i + 1}. ${l.name}: ${quantityText(l, locale)}${price}`;
  });
  return [t.waIntro, "", ...lines, "", `${t.waTotal}: ${formatNpr(e.total, locale)}`, `(${t.waNote})`].join("\n");
}

// ── Image ─────────────────────────────────────────────────────────────────────────────
// Drawn on a canvas rather than screenshotted, so it needs no extra library and looks the
// same on every phone. Colours follow globals.css.

const INK = "#121c16";
const MUTED = "#4a5a50";
const PRIMARY = "#144224";
const BRASS = "#b08a3e";
const BORDER = "#e3dfd4";
const TINT = "#f0ede5";
const NOTICE_BG = "#fbf5e8";

const W = 1000;
const PAD = 56;
const RATE_X = W - PAD - 190; // right edge of the Rate column
const AMOUNT_X = W - PAD; // right edge of the Amount column
const ITEM_W = RATE_X - 150 - PAD; // room for the item name

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > width && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** The estimate as a PNG, sized for phones and chat apps. */
export async function estimateImage(e: Estimate): Promise<Blob> {
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;
  const { text: t, locale } = e;

  // Measure first, so the canvas is exactly as tall as the content.
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font(600, 21);
  const rows = e.lines.map((l) => ({ line: l, name: wrap(probe, l.name, ITEM_W) }));
  const rowHeight = (r: (typeof rows)[number]) => 22 + r.name.length * 28 + 26 + 18;
  probe.font = font(400, 18);
  const notice = wrap(probe, t.estimateNotice, W - PAD * 2 - 48);
  // Header, table heading, rows, total, notice box, bottom margin: the same steps as below.
  const height =
    52 + 96 + 40 + 44 + rows.reduce((h, r) => h + rowHeight(r), 0) + 6 + 64 + 32 + notice.length * 28 + 32 + PAD;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, height);
  ctx.fillStyle = PRIMARY;
  ctx.fillRect(0, 0, W, 10);

  // Watermark: never mistaken for a bill.
  ctx.save();
  ctx.translate(W / 2, height / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.font = font(700, 130);
  ctx.fillStyle = "rgba(20, 66, 36, 0.05)";
  ctx.textAlign = "center";
  ctx.fillText(t.estimateTitle.toUpperCase(), 0, 40);
  ctx.restore();

  // Header: logo, firm, then "ESTIMATE" and the date on the right.
  let y = 52;
  const logo = await loadImage("/brand/logo.png");
  if (logo) ctx.drawImage(logo, PAD, y, 76, 76);
  const textX = PAD + (logo ? 96 : 0);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = font(700, 24);
  const firm = wrap(ctx, e.firmName, 430);
  firm.forEach((f, i) => ctx.fillText(f, textX, y + 30 + i * 30));
  ctx.fillStyle = MUTED;
  ctx.font = font(400, 17);
  ctx.fillText(e.address, textX, y + 30 + firm.length * 30 + 4);

  ctx.textAlign = "right";
  ctx.fillStyle = PRIMARY;
  ctx.font = font(700, 34);
  ctx.fillText(t.estimateTitle.toUpperCase(), W - PAD, y + 34);
  ctx.fillStyle = MUTED;
  ctx.font = font(400, 17);
  ctx.fillText(`${t.estimateDate}: ${e.date}`, W - PAD, y + 66);

  y += 96 + 40;
  // Table heading.
  ctx.fillStyle = MUTED;
  ctx.font = font(600, 15);
  ctx.textAlign = "left";
  ctx.fillText(t.colItem.toUpperCase(), PAD, y);
  ctx.textAlign = "right";
  ctx.fillText(t.colRate.toUpperCase(), RATE_X, y);
  ctx.fillText(t.colAmount.toUpperCase(), AMOUNT_X, y);
  y += 14;
  ctx.fillStyle = INK;
  ctx.fillRect(PAD, y, W - PAD * 2, 2);
  y += 30;

  for (const r of rows) {
    const top = y;
    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = font(600, 21);
    r.name.forEach((n, i) => ctx.fillText(n, PAD, top + 22 + i * 28));
    ctx.fillStyle = MUTED;
    ctx.font = font(400, 17);
    ctx.fillText(quantityText(r.line, locale), PAD, top + 22 + r.name.length * 28 + 2);

    ctx.textAlign = "right";
    ctx.font = font(400, 19);
    if (r.line.rate === null) {
      ctx.fillStyle = MUTED;
      ctx.fillText(t.priceOnRequest, AMOUNT_X, top + 22);
    } else {
      ctx.fillStyle = MUTED;
      ctx.fillText(formatNpr(r.line.rate, locale), RATE_X, top + 22);
      ctx.fillStyle = INK;
      ctx.font = font(600, 20);
      ctx.fillText(formatNpr(r.line.amount, locale), AMOUNT_X, top + 22);
    }
    y = top + rowHeight(r);
    ctx.fillStyle = BORDER;
    ctx.fillRect(PAD, y - 18, W - PAD * 2, 1);
  }

  // Total.
  y += 6;
  ctx.fillStyle = TINT;
  ctx.fillRect(PAD, y, W - PAD * 2, 64);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = font(600, 20);
  ctx.fillText(t.estimatedTotal, PAD + 24, y + 40);
  ctx.textAlign = "right";
  ctx.font = font(700, 28);
  ctx.fillText(formatNpr(e.total, locale), AMOUNT_X - 24, y + 42);
  y += 64 + 32;

  // The notice that this is only an estimate.
  const boxH = notice.length * 28 + 32;
  ctx.fillStyle = NOTICE_BG;
  ctx.fillRect(PAD, y, W - PAD * 2, boxH);
  ctx.fillStyle = BRASS;
  ctx.fillRect(PAD, y, 5, boxH);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = font(400, 18);
  notice.forEach((n, i) => ctx.fillText(n, PAD + 28, y + 36 + i * 28));

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create the image."))), "image/png"),
  );
}
