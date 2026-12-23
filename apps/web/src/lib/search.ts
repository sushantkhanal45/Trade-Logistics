// Word-by-word text search shared by the public catalogue and the admin.
// Pure functions only: the callers build the MongoDB filters and do the reading.

/** Longest query we look at; anything beyond is ignored, not rejected. */
export const MAX_QUERY_LENGTH = 80;
const MAX_TERMS = 6;

const STOP_WORDS = new Set(["a", "an", "and", "the", "of", "for", "in", "with", "to", "or"]);
const DEVANAGARI_DIGITS = "०१२३४५६७८९";

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Trims an English plural to a stem that is still a substring of the singular:
 * "tomatoes" → "tomato", "berries" → "berr", "bars" → "bar". Short words, words in
 * "ss" and anything not Latin are left alone.
 */
export function stem(term: string): string {
  if (term.length < 4 || !/^[a-z]+$/.test(term)) return term;
  if (term.endsWith("ies")) return term.slice(0, -3);
  if (/(ch|sh|x|z|o|ss)es$/.test(term)) return term.slice(0, -2);
  if (term.endsWith("s") && !term.endsWith("ss")) return term.slice(0, -1);
  return term;
}

/**
 * Splits a query into the terms every result should contain, in typing order:
 * lower-cased, stemmed, without duplicates or filler words ("rice and dal" → rice, dal).
 */
export function searchTerms(query: string): string[] {
  const words = query
    .slice(0, MAX_QUERY_LENGTH)
    .toLowerCase()
    .split(/[\s,;:/\\|()[\]{}"'“”‘’+&!?#-]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean);
  // Filler words and lone letters ("basmati r" while typing) match nearly everything,
  // so they only count when nothing else was typed.
  const meaningful = words.filter((w) => !STOP_WORDS.has(w) && !/^\p{L}$/u.test(w));
  const terms = (meaningful.length > 0 ? meaningful : words).map(stem);
  return [...new Set(terms)].slice(0, MAX_TERMS);
}

/**
 * A case-insensitive pattern for one term that also accepts Nepali digits for Latin ones
 * and the other way round ("12" finds "१२"), and "x" or "×" between numbers ("600x600").
 */
export function termPattern(term: string): string {
  let out = "";
  for (const ch of term) {
    const latin = "0123456789".indexOf(ch);
    const deva = DEVANAGARI_DIGITS.indexOf(ch);
    if (latin >= 0) out += `[${ch}${DEVANAGARI_DIGITS[latin]}]`;
    else if (deva >= 0) out += `[${deva}${ch}]`;
    else if (ch === "x" || ch === "×") out += "[x×]";
    else out += escapeRegex(ch);
  }
  return out;
}

export const termRegex = (term: string) => new RegExp(termPattern(term), "i");

/** The term at the start of a word: "bar" finds "TMT Bar" but not "crowbar". */
export const wordStartRegex = (term: string) => new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])${termPattern(term)}`, "iu");

/**
 * Where a term was found, best first. In names a term of three or more characters matches
 * anywhere ("mati" finds Basmati); shorter ones, and every term in the category and
 * description, only at the start of a word, so "ri" is not found in "fabric" and
 * "cement" not in "reinforcement".
 */
const WEIGHT = { nameStart: 10, name: 6, category: 4, description: 2 } as const;

export type SearchFields = { name: string; category?: string; description?: string };

export type Ranked<T> = { item: T; matched: number; score: number };

/**
 * Orders items by how well they match: items that contain every term come first, then
 * near misses. Near misses are kept only where a term is in the name or category, so
 * "rice bag" still lists Basmati Rice but not every product sold "in a 50 kg bag".
 * When nothing contains every term, the closest matches are returned instead.
 */
export function rankMatches<T>(items: T[], terms: string[], fields: (item: T) => SearchFields): Ranked<T>[] {
  if (terms.length === 0) return [];
  const patterns = terms.map((t) => {
    const start = wordStartRegex(t);
    return { any: [...t].length >= 3 ? termRegex(t) : start, start };
  });

  const ranked = items.map((item) => {
    const f = fields(item);
    let matched = 0;
    let score = 0;
    let strong = false;
    for (const p of patterns) {
      const w = p.start.test(f.name)
        ? WEIGHT.nameStart
        : p.any.test(f.name)
          ? WEIGHT.name
          : f.category && p.start.test(f.category)
            ? WEIGHT.category
            : f.description && p.start.test(f.description)
              ? WEIGHT.description
              : 0;
      if (w > 0) matched++;
      if (w >= WEIGHT.category) strong = true;
      score += w;
    }
    return { item, matched, score, strong };
  });

  const hits = ranked.filter((r) => r.matched > 0);
  const anyComplete = hits.some((r) => r.matched === terms.length);
  return hits
    .filter((r) => !anyComplete || r.matched === terms.length || r.strong)
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .map(({ item, matched, score }) => ({ item, matched, score }));
}
