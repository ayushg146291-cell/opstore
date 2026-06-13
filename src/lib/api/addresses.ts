import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Address } from "./orders";

export interface SavedAddress extends Address {
  id: string;
  userId: string;
  isDefault: boolean;
}

interface AddrState {
  addresses: SavedAddress[];
  add: (userId: string, addr: Address, asDefault?: boolean) => SavedAddress;
  remove: (id: string) => void;
  setDefault: (userId: string, id: string) => void;
  forUser: (userId: string) => SavedAddress[];
}

export const useAddresses = create<AddrState>()(
  persist(
    (set, get) => ({
      addresses: [],
      add: (userId, addr, asDefault) => {
        const a: SavedAddress = { ...addr, id: `a-${Date.now()}`, userId, isDefault: !!asDefault };
        set((s) => ({
          addresses: [
            ...(asDefault ? s.addresses.map((x) => (x.userId === userId ? { ...x, isDefault: false } : x)) : s.addresses),
            a,
          ],
        }));
        return a;
      },
      remove: (id) => set((s) => ({ addresses: s.addresses.filter((a) => a.id !== id) })),
      setDefault: (userId, id) =>
        set((s) => ({
          addresses: s.addresses.map((a) =>
            a.userId === userId ? { ...a, isDefault: a.id === id } : a,
          ),
        })),
      forUser: (userId) => get().addresses.filter((a) => a.userId === userId),
    }),
    { name: "opstore-addresses" },
  ),
);
