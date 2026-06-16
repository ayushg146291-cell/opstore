import { create } from "zustand";
import { useEffect } from "react";
import {
  listMyOrdersFn,
  listAllOrdersAdminFn,
  placeOrderFn,
  setOrderStatusAdminFn,
  type OrderDTO,
  type OrderStatusDTO,
  type PaymentMethodDTO,
  type OrderLineDTO,
  type AddressDTO,
} from "./orders.functions";

export type OrderLine = OrderLineDTO;
export type Address = AddressDTO;
export type OrderStatus = OrderStatusDTO;
export type Order = OrderDTO;

interface OrdersState {
  orders: Order[];
  hydrated: boolean;
  hydratedAdmin: boolean;
  loading: boolean;
  _setOrders: (o: Order[]) => void;
  hydrate: (mode: "mine" | "admin") => Promise<void>;
  place: (input: {
    email: string;
    payment: PaymentMethodDTO;
    subtotal: number;
    shipping: number;
    total: number;
    address: Address;
    lines: OrderLine[];
  }) => Promise<Order>;
  setStatus: (id: string, status: OrderStatus) => Promise<void>;
  get: (id: string) => Order | undefined;
}

const useOrdersStore = create<OrdersState>((set, get) => ({
  orders: [],
  hydrated: false,
  hydratedAdmin: false,
  loading: false,
  _setOrders: (orders) => set({ orders }),
  hydrate: async (mode) => {
    set({ loading: true });
    try {
      const rows = mode === "admin" ? await listAllOrdersAdminFn() : await listMyOrdersFn();
      set({
        orders: rows,
        loading: false,
        hydrated: mode === "mine" ? true : get().hydrated,
        hydratedAdmin: mode === "admin" ? true : get().hydratedAdmin,
      });
    } catch {
      set({ loading: false });
    }
  },
  place: async (input) => {
    const order = await placeOrderFn({ data: input });
    set((s) => ({ orders: [order, ...s.orders] }));
    return order;
  },
  setStatus: async (id, status) => {
    await setOrderStatusAdminFn({ data: { id, status } });
    set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) }));
  },
  get: (id) => get().orders.find((o) => o.id === id),
}));

const identity = <T,>(s: T) => s;

/**
 * useOrders — hydrates current user's orders on first mount.
 * Pass { admin: true } to hydrate the admin-wide list instead.
 */
export function useOrders(): OrdersState;
export function useOrders<T>(selector: (s: OrdersState) => T, opts?: { admin?: boolean }): T;
export function useOrders<T>(selector?: (s: OrdersState) => T, opts?: { admin?: boolean }) {
  useEffect(() => {
    const s = useOrdersStore.getState();
    if (opts?.admin) {
      if (!s.hydratedAdmin) void s.hydrate("admin");
    } else if (!s.hydrated) {
      void s.hydrate("mine");
    }
  }, [opts?.admin]);
  return useOrdersStore((selector ?? identity) as (s: OrdersState) => T);
}
