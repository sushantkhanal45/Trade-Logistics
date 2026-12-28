import { describe, expect, it } from "vitest";
import { analyticsUrl } from "@/lib/analytics";

const SITE = "https://trade-lilac-ten.vercel.app";

describe("analytics address", () => {
  it("never sends an order link's key or order number", () => {
    expect(analyticsUrl(`${SITE}/en/order/PITL-2026-12-00012?t=s3cr3t-token`)).toBe(`${SITE}/en/order/[orderNo]`);
    expect(analyticsUrl(`${SITE}/ne/order/PITL-2026-12-00012/invoice?t=s3cr3t-token`)).toBe(
      `${SITE}/ne/order/[orderNo]/invoice`,
    );
  });

  it("keeps the search, page and contact details the reports need", () => {
    expect(analyticsUrl(`${SITE}/en/products?q=rice`)).toBe(`${SITE}/en/products?q=rice`);
    expect(analyticsUrl(`${SITE}/en/products/grocery?page=2`)).toBe(`${SITE}/en/products/grocery?page=2`);
    expect(analyticsUrl(`${SITE}/ne/contact?product=basmati-rice-25kg&topic=buying`)).toBe(
      `${SITE}/ne/contact?product=basmati-rice-25kg&topic=buying`,
    );
    expect(analyticsUrl(`${SITE}/en?utm_source=facebook&utm_campaign=dashain`)).toBe(
      `${SITE}/en?utm_source=facebook&utm_campaign=dashain`,
    );
  });

  it("drops any other query key and the fragment", () => {
    expect(analyticsUrl(`${SITE}/en/cart?t=abc&email=a%40b.com#summary`)).toBe(`${SITE}/en/cart`);
    expect(analyticsUrl(`${SITE}/en/products?q=rice&fbclid=xyz`)).toBe(`${SITE}/en/products?q=rice`);
  });

  it("leaves other pages as they are", () => {
    expect(analyticsUrl(`${SITE}/en/products/grocery/basmati-rice-25kg`)).toBe(`${SITE}/en/products/grocery/basmati-rice-25kg`);
    expect(analyticsUrl(`${SITE}/en/orders-guide`)).toBe(`${SITE}/en/orders-guide`);
  });

  it("cuts the query from an address it can't read", () => {
    expect(analyticsUrl("/en/order/PITL-1?t=secret")).toBe("/en/order/PITL-1");
  });
});
