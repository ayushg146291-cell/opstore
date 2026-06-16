import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect } from "react";
import type { CartItem } from "../types";
import { listWishlistFn, toggleWishlistFn } from "./wishlist.functions";

interface CartState {
  items: CartItem[];
  add: (item: Omit<CartItem, "id">) => void;
  remove: (id: string) => void;
  setQty: (id: string, quantity: number) => void;
  clear: () => void;
  count: () => number;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (item) =>
        set((state) => {
          const existing = state.items.find(
            (i) => i.productId === item.productId && i.variantId === item.variantId,
          );
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === existing.id ? { ...i, quantity: i.quantity + item.quantity } : i,
              ),
            };
          }
          return {
            items: [...state.items, { ...item, id: `${item.productId}-${item.variantId}-${Date.now()}` }],
          };
        }),
      remove: (id) => set((state) => ({ items: state.items.filter((i) => i.id !== id) })),
      setQty: (id, quantity) =>
        set((state) => ({
          items: state.items.map((i) => (i.id === id ? { ...i, quantity } : i)),
        })),
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((n, i) => n + i.quantity, 0),
    }),
    { name: "opstore-cart" },
  ),
);

interface WishlistState {
  ids: string[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  toggle: (productId: string) => Promise<void>;
  has: (productId: string) => boolean;
  _reset: () => void;
}

const useWishlistStore = create<WishlistState>((set, get) => ({
  ids: [],
  hydrated: false,
  hydrate: async () => {
    try {
      const ids = await listWishlistFn();
      set({ ids, hydrated: true });
    } catch {
      set({ ids: [], hydrated: true });
    }
  },
  toggle: async (productId) => {
    // optimistic
    const wasIn = get().ids.includes(productId);
    set((s) => ({ ids: wasIn ? s.ids.filter((x) => x !== productId) : [...s.ids, productId] }));
    try {
      await toggleWishlistFn({ data: { productId } });
    } catch {
      // revert
      set((s) => ({ ids: wasIn ? [...s.ids, productId] : s.ids.filter((x) => x !== productId) }));
    }
  },
  has: (productId) => get().ids.includes(productId),
  _reset: () => set({ ids: [], hydrated: false }),
}));

const identity = <T,>(s: T) => s;

export function useWishlist(): WishlistState;
export function useWishlist<T>(selector: (s: WishlistState) => T): T;
export function useWishlist<T>(selector?: (s: WishlistState) => T) {
  useEffect(() => {
    const s = useWishlistStore.getState();
    if (!s.hydrated) void s.hydrate();
  }, []);
  return useWishlistStore((selector ?? identity) as (s: WishlistState) => T);
}
