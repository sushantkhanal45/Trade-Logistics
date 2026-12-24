import { describe, expect, it } from "vitest";
import {
  ALERTS_BEFORE_SUMMARY,
  newOrderAlert,
  noticesFor,
  paymentAlert,
  type AdminAlert,
  type AlertOrder,
} from "@/lib/admin/alert-text";

/** Intl puts a no-break space between "NPR" and the amount. */
const plain = (text: string) => text.replace(/\s/g, " ");

const order = (over: Partial<AlertOrder> = {}): AlertOrder => ({
  id: "6b2a0f9d4991aa927904be1f",
  orderNo: "PITL-2026-12-00012",
  customerName: "Ram Thapa",
  totalPaisa: 1_250_000,
  status: "PENDING_PAYMENT",
  abroad: null,
  createdAt: new Date("2026-12-24T04:15:00Z"),
  transactionId: null,
  ...over,
});

describe("newOrderAlert", () => {
  it("names the order, buyer, total and what it waits for, and opens the order", () => {
    const a = newOrderAlert(order());
    expect({ ...a, body: plain(a.body) }).toEqual({
      key: "order:6b2a0f9d4991aa927904be1f",
      kind: "order",
      title: "New order PITL-2026-12-00012",
      body: "Ram Thapa · NPR 12,500 · Waiting for payment",
      href: "/admin/orders/6b2a0f9d4991aa927904be1f",
      at: "2026-12-24T04:15:00.000Z",
    });
  });

  it("adds the country for orders from abroad, which wait for a confirmed total", () => {
    const a = newOrderAlert(order({ abroad: "India", status: "AWAITING_CONFIRMATION" }));
    expect(plain(a.body)).toBe("Ram Thapa · India · NPR 12,500 · Total to confirm");
  });
});

describe("paymentAlert", () => {
  it("gives the transaction ID to check against the account", () => {
    const at = new Date("2026-12-24T05:00:00Z");
    const a = paymentAlert(order({ status: "PAYMENT_SUBMITTED", transactionId: "FT2412ABC" }), at);
    expect(a.kind).toBe("payment");
    expect(a.title).toBe("Payment to verify: PITL-2026-12-00012");
    expect(plain(a.body)).toBe("Ram Thapa · NPR 12,500 · Transaction ID FT2412ABC");
    expect(a.at).toBe("2026-12-24T05:00:00.000Z");
  });

  it("is a new alert when the buyer reports again after a rejected payment", () => {
    const o = order({ status: "PAYMENT_SUBMITTED", transactionId: "X1" });
    const first = paymentAlert(o, new Date("2026-12-24T05:00:00Z"));
    const again = paymentAlert(o, new Date("2026-12-24T07:30:00Z"));
    expect(first.key).not.toBe(again.key);
    expect(first.key).toBe(paymentAlert(o, new Date("2026-12-24T05:00:00Z")).key);
  });
});

describe("noticesFor", () => {
  const orders = (n: number) =>
    Array.from({ length: n }, (_, i) => newOrderAlert(order({ id: `o${i}`, orderNo: `PITL-2026-12-0001${i}` })));
  const payments = (n: number) =>
    Array.from({ length: n }, (_, i) => paymentAlert(order({ id: `p${i}` }), new Date(Date.UTC(2026, 11, 24, 6, i))));

  it("shows a few alerts one by one", () => {
    const fresh = orders(ALERTS_BEFORE_SUMMARY);
    expect(noticesFor(fresh)).toEqual(fresh);
    expect(noticesFor([])).toEqual([]);
  });

  it("sums up a backlog in one notice that opens every order", () => {
    const fresh: AdminAlert[] = [...orders(3), ...payments(1)];
    const [n, ...rest] = noticesFor(fresh);
    expect(rest).toEqual([]);
    expect(n.title).toBe("3 new orders and 1 payment to verify");
    expect(n.href).toBe("/admin/orders?view=ALL");
    expect(n.key).toBe(`summary:${fresh[0].key}`);
  });

  it("opens Needs action when the backlog is only payments", () => {
    const [n] = noticesFor(payments(5));
    expect(n.title).toBe("5 payments to verify");
    expect(n.href).toBe("/admin/orders");
  });
});
