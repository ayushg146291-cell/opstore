import { create } from "zustand";
import { useEffect } from "react";
import {
  listAddressesFn,
  addAddressFn,
  removeAddressFn,
  setDefaultAddressFn,
  type SavedAddressDTO,
} from "./addresses.functions";
import type { Address } from "./orders";

export type SavedAddress = SavedAddressDTO;

interface AddrState {
  addresses: SavedAddress[];
  hydrated: boolean;
  loading: boolean;
  hydrate: () => Promise<void>;
  add: (userId: string, addr: Address, asDefault?: boolean) => Promise<SavedAddress>;
  remove: (id: string) => Promise<void>;
  setDefault: (userId: string, id: string) => Promise<void>;
}

const useAddressesStore = create<AddrState>((set, get) => ({
  addresses: [],
  hydrated: false,
  loading: false,
  hydrate: async () => {
    set({ loading: true });
    try {
      const rows = await listAddressesFn();
      set({ addresses: rows, loading: false, hydrated: true });
    } catch {
      set({ loading: false });
    }
  },
  add: async (_userId, addr, asDefault) => {
    const created = await addAddressFn({ data: { ...addr, isDefault: !!asDefault } });
    set((s) => ({
      addresses: [
        created,
        ...(asDefault ? s.addresses.map((a) => ({ ...a, isDefault: false })) : s.addresses),
      ],
    }));
    return created;
  },
  remove: async (id) => {
    await removeAddressFn({ data: { id } });
    set((s) => ({ addresses: s.addresses.filter((a) => a.id !== id) }));
  },
  setDefault: async (_userId, id) => {
    await setDefaultAddressFn({ data: { id } });
    set((s) => ({ addresses: s.addresses.map((a) => ({ ...a, isDefault: a.id === id })) }));
  },
}));

const identity = <T,>(s: T) => s;

export function useAddresses(): AddrState;
export function useAddresses<T>(selector: (s: AddrState) => T): T;
export function useAddresses<T>(selector?: (s: AddrState) => T) {
  useEffect(() => {
    const s = useAddressesStore.getState();
    if (!s.hydrated) void s.hydrate();
  }, []);
  return useAddressesStore((selector ?? identity) as (s: AddrState) => T);
}
