import { describe, expect, it } from "vitest";
import {
  callNumbers,
  contactNumbersSchema,
  displayNumber,
  mainCall,
  mainWhatsApp,
  normalizeNumber,
  parseStoredNumbers,
  type ContactNumber,
} from "@/lib/contact-numbers";

const row = (number: string, extra: Partial<{ labelEn: string; labelNe: string; whatsapp: boolean; call: boolean }> = {}) => ({
  number,
  labelEn: "",
  labelNe: "",
  whatsapp: true,
  call: true,
  ...extra,
});

describe("normalizeNumber", () => {
  it.each([
    ["+977 981-2345678", "9779812345678"],
    ["00977 9812345678", "9779812345678"],
    ["9779812345678", "9779812345678"],
    ["+91 98765 43210", "919876543210"],
    ["+86 138 0013 8000", "8613800138000"],
  ])("reads %s", (input, digits) => {
    expect(normalizeNumber(input)).toBe(digits);
  });

  it.each([
    ["9812345678", "no country code: could be Nepali or Indian"],
    ["9123456789", "an Indian mobile without +91 must not be read as code 91"],
    ["+977 98", "too short"],
    ["+977 98123abc", "letters"],
    ["", "empty"],
  ])("refuses %s (%s)", (input) => {
    expect(normalizeNumber(input)).toBeNull();
  });
});

describe("displayNumber", () => {
  it("writes numbers the usual way", () => {
    expect(displayNumber("9779812345678")).toBe("+977 9812345678");
    expect(displayNumber("919876543210")).toBe("+91 9876543210");
    expect(displayNumber("8613800138000")).toBe("+8613800138000");
  });
});

describe("contactNumbersSchema", () => {
  it("moves the main number to the top and keeps labels", () => {
    const r = contactNumbersSchema.safeParse({
      numbers: [row("+977 9811111111", { labelEn: "Office", whatsapp: false }), row("+977 9822222222", { labelEn: "Sales", labelNe: "बिक्री" })],
      main: 1,
    });
    expect(r.success).toBe(true);
    expect(r.data).toEqual([
      { number: "9779822222222", labelEn: "Sales", labelNe: "बिक्री", whatsapp: true, call: true },
      { number: "9779811111111", labelEn: "Office", whatsapp: false, call: true },
    ]);
  });

  it("allows saving an empty list", () => {
    expect(contactNumbersSchema.parse({ numbers: [], main: 0 })).toEqual([]);
  });

  const firstIssue = (input: unknown) => {
    const r = contactNumbersSchema.safeParse(input);
    expect(r.success).toBe(false);
    return { path: r.error!.issues[0]!.path.join("."), message: r.error!.issues[0]!.message };
  };

  it("points at a number without a country code", () => {
    expect(firstIssue({ numbers: [row("+977 9811111111"), row("9812345678")], main: 0 }).path).toBe("numbers.1.number");
  });

  it("refuses a main number without WhatsApp, since order messages go to it", () => {
    expect(firstIssue({ numbers: [row("+977 9811111111", { whatsapp: false })], main: 0 }).path).toBe("numbers.0.whatsapp");
  });

  it("refuses a number with neither WhatsApp nor calls", () => {
    const numbers = [row("+977 9811111111"), row("+977 9822222222", { whatsapp: false, call: false })];
    expect(firstIssue({ numbers, main: 0 }).path).toBe("numbers.1.whatsapp");
  });

  it("refuses the same number twice, however it is written", () => {
    expect(firstIssue({ numbers: [row("+977 981-1111111"), row("00977 9811111111")], main: 0 }).path).toBe("numbers.1.number");
  });

  it("refuses more than three numbers", () => {
    const numbers = Array.from({ length: 4 }, (_, i) => row(`+977 98${String(i).repeat(8)}`));
    expect(firstIssue({ numbers, main: 0 }).path).toBe("numbers");
  });

  it("takes three numbers", () => {
    const numbers = Array.from({ length: 3 }, (_, i) => row(`+977 98${String(i).repeat(8)}`));
    expect(contactNumbersSchema.safeParse({ numbers, main: 0 }).success).toBe(true);
  });
});

describe("main numbers", () => {
  const numbers: ContactNumber[] = [
    { number: "9779811111111", whatsapp: true, call: false },
    { number: "9779822222222", whatsapp: false, call: true },
  ];

  it("sends WhatsApp to the first number and calls to the first that takes them", () => {
    expect(mainWhatsApp(numbers)).toBe("9779811111111");
    expect(mainCall(numbers)).toBe("9779822222222");
  });

  it("lists every number that takes calls, in order", () => {
    const three: ContactNumber[] = [
      { number: "9779811111111", whatsapp: true, call: true },
      { number: "9779822222222", whatsapp: true, call: false },
      { number: "9779833333333", whatsapp: false, call: true },
    ];
    expect(callNumbers(three)).toEqual(["9779811111111", "9779833333333"]);
    expect(callNumbers([])).toEqual([]);
  });

  it("has no WhatsApp number when the list is empty", () => {
    expect(mainWhatsApp([])).toBeNull();
    expect(mainCall([])).toBeNull();
  });
});

describe("parseStoredNumbers", () => {
  it("skips malformed entries instead of breaking every page", () => {
    const stored = { numbers: [{ number: "9779811111111", whatsapp: true, call: true }, { number: "abc" }, null, "x"] };
    expect(parseStoredNumbers(stored)).toEqual([{ number: "9779811111111", whatsapp: true, call: true }]);
    expect(parseStoredNumbers(undefined)).toEqual([]);
    expect(parseStoredNumbers({ numbers: "nope" })).toEqual([]);
  });
});
