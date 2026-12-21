"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type CartItem = {
  productId: string;
  quantity: number;
};

type CartState = {
  items: CartItem[];
  updatedAt: number;
  add: (productId: string, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

/** PRD FR-12: cart is kept on the device for at least 7 days, no login. */
const CART_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      updatedAt: Date.now(),
      add: (productId, quantity = 1) =>
        set((s) => {
          const existing = s.items.find((i) => i.productId === productId);
          const items = existing
            ? s.items.map((i) =>
                i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i,
              )
            : [...s.items, { productId, quantity }];
          return { items, updatedAt: Date.now() };
        }),
      setQuantity: (productId, quantity) =>
        set((s) => ({
          items:
            quantity <= 0
              ? s.items.filter((i) => i.productId !== productId)
              : s.items.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
          updatedAt: Date.now(),
        })),
      remove: (productId) =>
        set((s) => ({
          items: s.items.filter((i) => i.productId !== productId),
          updatedAt: Date.now(),
        })),
      clear: () => set({ items: [], updatedAt: Date.now() }),
    }),
    {
      name: "pitl-cart",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (state && Date.now() - state.updatedAt > CART_TTL_MS) state.clear();
      },
    },
  ),
);

/** Number of different products (10 bags of cement count as one line). */
export const cartCount = (items: CartItem[]) => items.length;
