import { beforeEach, describe, expect, it } from "vitest";
import { useCart } from "@/store/cart";

const ids = () => useCart.getState().items.map((i) => i.productId);
const line = (productId: string, quantity = 1) => ({ productId, quantity });

describe("cart undo", () => {
  beforeEach(() => useCart.setState({ items: [line("a", 2), line("b", 5), line("c")] }));

  it("puts a removed line back in its place, with its quantity", () => {
    useCart.getState().remove("b");
    useCart.getState().putBack([{ item: line("b", 5), index: 1 }]);
    expect(useCart.getState().items).toEqual([line("a", 2), line("b", 5), line("c")]);
  });

  it("brings back only the line it was asked for", () => {
    useCart.getState().remove("a");
    useCart.getState().remove("b");
    useCart.getState().putBack([{ item: line("a", 2), index: 0 }]);
    expect(ids()).toEqual(["a", "c"]);
  });

  it("restores a cleared cart and keeps what was added since", () => {
    const before = useCart.getState().items.map((item, index) => ({ item, index }));
    useCart.getState().clear();
    useCart.getState().add("b", 1);
    useCart.getState().add("d", 1);
    useCart.getState().putBack(before);
    expect(ids().sort()).toEqual(["a", "b", "c", "d"]);
    expect(useCart.getState().items.find((i) => i.productId === "b")?.quantity).toBe(1);
  });
});
