import { afterEach, describe, expect, it, vi } from "vitest";
import { open, seal, secretBoxConfigured } from "@/lib/secret-box";

describe("secret-box", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("round-trips a value and never stores it in plain text", () => {
    vi.stubEnv("OUTBOX_SECRET", "a-long-test-secret-for-the-outbox-0001");
    const sealed = seal({ token: "private-order-token" });
    expect(sealed).not.toContain("private-order-token");
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(open<{ token: string }>(sealed)).toEqual({ token: "private-order-token" });
  });

  it("gives a different ciphertext each time", () => {
    vi.stubEnv("OUTBOX_SECRET", "a-long-test-secret-for-the-outbox-0001");
    expect(seal("same")).not.toBe(seal("same"));
  });

  it("returns null for tampered data", () => {
    vi.stubEnv("OUTBOX_SECRET", "a-long-test-secret-for-the-outbox-0001");
    const parts = seal({ token: "x" }).split(".");
    const flipped = parts[3][0] === "A" ? "B" + parts[3].slice(1) : "A" + parts[3].slice(1);
    expect(open([parts[0], parts[1], parts[2], flipped].join("."))).toBeNull();
    expect(open("v1.only.three")).toBeNull();
    expect(open("v2.a.b.c")).toBeNull();
  });

  it("returns null when sealed with another secret", () => {
    vi.stubEnv("OUTBOX_SECRET", "first-secret-first-secret-first-secret");
    const sealed = seal("x");
    vi.stubEnv("OUTBOX_SECRET", "second-secret-second-secret-second-secret");
    expect(open(sealed)).toBeNull();
  });

  it("knows when no secret is set", () => {
    vi.stubEnv("OUTBOX_SECRET", "");
    expect(secretBoxConfigured()).toBe(false);
    expect(() => seal("x")).toThrow(/OUTBOX_SECRET/);
    expect(open("v1.a.b.c")).toBeNull();
  });
});
