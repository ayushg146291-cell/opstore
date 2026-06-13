import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface OrderLine {
  productId: string;
  variantId: string;
  name: string;
  image: string;
  color: string;
  size: string;
  price: number;
  quantity: number;
}

export interface Address {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export type OrderStatus = "placed" | "processing" | "shipped" | "delivered" | "cancelled";

export interface Order {
  id: string;
  userId: string | null;
  email: string;
  lines: OrderLine[];
  subtotal: number;
  shipping: number;
  total: number;
  address: Address;
  payment: "cod" | "card" | "upi";
  status: OrderStatus;
  createdAt: string;
}

interface OrdersState {
  orders: Order[];
  place: (o: Omit<Order, "id" | "createdAt" | "status">) => Order;
  setStatus: (id: string, status: OrderStatus) => void;
  forUser: (userId: string | null, email?: string) => Order[];
  get: (id: string) => Order | undefined;
}

export const useOrders = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: [],
      place: (o) => {
        const order: Order = {
          ...o,
          id: `OP${Date.now().toString().slice(-8)}`,
          status: "placed",
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ orders: [order, ...s.orders] }));
        return order;
      },
      setStatus: (id, status) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) })),
      forUser: (userId, email) =>
        get().orders.filter(
          (o) => (userId && o.userId === userId) || (email && o.email.toLowerCase() === email.toLowerCase()),
        ),
      get: (id) => get().orders.find((o) => o.id === id),
    }),
    { name: "opstore-orders" },
  ),
);
