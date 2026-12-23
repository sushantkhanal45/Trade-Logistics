import { describe, expect, it } from "vitest";
import { rankMatches, searchTerms, stem, termRegex } from "@/lib/search";

describe("stem", () => {
  it("trims English plurals to a substring of the singular", () => {
    expect(stem("tomatoes")).toBe("tomato");
    expect(stem("potatoes")).toBe("potato");
    expect(stem("boxes")).toBe("box");
    expect(stem("tiles")).toBe("tile");
    expect(stem("berries")).toBe("berr");
    expect(stem("lentils")).toBe("lentil");
  });

  it("leaves short words, double s and Nepali alone", () => {
    expect(stem("gas")).toBe("gas");
    expect(stem("glass")).toBe("glass");
    expect(stem("चामल")).toBe("चामल");
  });
});

describe("searchTerms", () => {
  it("splits on spaces and punctuation, lower-cases and drops filler words", () => {
    expect(searchTerms("  Rice and DAL, oil ")).toEqual(["rice", "dal", "oil"]);
  });

  it("keeps decimals and removes duplicates", () => {
    expect(searchTerms("wire 2.5 Wire")).toEqual(["wire", "2.5"]);
  });

  it("keeps a filler word when it is the whole query", () => {
    expect(searchTerms("the")).toEqual(["the"]);
  });

  it("returns nothing for punctuation only", () => {
    expect(searchTerms(" - , ")).toEqual([]);
  });
});

describe("termRegex", () => {
  it("matches Nepali digits for Latin ones and the other way round", () => {
    expect(termRegex("12").test("टीएमटी डन्डी १२ मिमि")).toBe(true);
    expect(termRegex("१२").test("TMT Bar 12 mm")).toBe(true);
  });

  it("accepts x or × between numbers", () => {
    expect(termRegex("600x600").test("Floor Tiles 600×600")).toBe(true);
  });

  it("treats regex characters literally", () => {
    expect(termRegex("a.b").test("axb")).toBe(false);
  });
});

describe("rankMatches", () => {
  const products = [
    { name: "Basmati Rice", category: "Grocery & Grains", description: "Long-grain basmati rice in a 25 kg bag." },
    { name: "OPC Cement", category: "Construction Materials", description: "Ordinary Portland cement, 50 kg bag." },
    { name: "TMT Bar 12 mm", category: "Construction Materials", description: "Reinforcement steel bar, 12 mm." },
    { name: "Masoor Dal", category: "Grocery & Grains", description: "Red lentils, sold by the kilogram." },
  ];
  const names = (q: string) => rankMatches(products, searchTerms(q), (p) => p).map((r) => r.item.name);

  it("finds words in any order", () => {
    expect(names("rice basmati")).toEqual(["Basmati Rice"]);
  });

  it("finds words in the description and plurals", () => {
    expect(names("steel")).toEqual(["TMT Bar 12 mm"]);
    expect(names("lentils")).toEqual(["Masoor Dal"]);
  });

  it("puts full matches first and keeps near misses only by name or category", () => {
    // Both bags match "bag" in the description only, so only the cement (all words) is listed.
    expect(names("cement bag")).toEqual(["OPC Cement"]);
    // Nothing has both words: the closest matches are shown instead.
    expect(names("rice cement")).toEqual(["Basmati Rice", "OPC Cement"]);
  });

  it("ranks a name match above a category match", () => {
    expect(names("construction bar")[0]).toBe("TMT Bar 12 mm");
    expect(names("grocery")).toEqual(["Basmati Rice", "Masoor Dal"]);
  });

  it("returns nothing for no terms", () => {
    expect(rankMatches(products, [], (p) => p)).toEqual([]);
  });
});

describe("short terms", () => {
  const products = [
    { name: "Basmati Rice", category: "Grocery & Grains" },
    { name: "Cotton Shirting Fabric", category: "Textiles" },
    { name: "Angle Grinder 100 mm", category: "Machinery" },
  ];
  const names = (q: string) => rankMatches(products, searchTerms(q), (p) => p).map((r) => r.item.name);

  it("matches two-letter terms only at the start of a word", () => {
    expect(names("ri")).toEqual(["Basmati Rice"]);
  });

  it("ignores a lone letter while the next word is being typed", () => {
    expect(searchTerms("basmati r")).toEqual(["basmati"]);
    expect(searchTerms("r")).toEqual(["r"]);
  });

  it("finds Nepali words at the start of a word, vowel signs included", () => {
    const ne = [{ name: "बासमती चामल" }, { name: "सुती कपडा" }];
    expect(rankMatches(ne, searchTerms("चा"), (p) => p).map((r) => r.item.name)).toEqual(["बासमती चामल"]);
  });
});
