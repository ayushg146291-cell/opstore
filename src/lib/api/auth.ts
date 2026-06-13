import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  createdAt: string;
}

interface AuthState {
  user: AuthUser | null;
  users: Array<AuthUser & { password: string }>;
  signup: (input: { email: string; password: string; name: string }) => { ok: boolean; error?: string };
  login: (input: { email: string; password: string }) => { ok: boolean; error?: string };
  logout: () => void;
}

const ADMIN_EMAIL = "admin@opstore.in";

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      users: [
        {
          id: "u-admin",
          email: ADMIN_EMAIL,
          name: "Store Admin",
          password: "admin",
          isAdmin: true,
          createdAt: new Date().toISOString(),
        },
      ],
      signup: ({ email, password, name }) => {
        const exists = get().users.find((u) => u.email.toLowerCase() === email.toLowerCase());
        if (exists) return { ok: false, error: "An account with this email already exists." };
        const u = {
          id: `u-${Date.now()}`,
          email,
          name,
          password,
          isAdmin: email.toLowerCase() === ADMIN_EMAIL,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ users: [...s.users, u], user: { ...u, password: undefined as never } }));
        return { ok: true };
      },
      login: ({ email, password }) => {
        const u = get().users.find(
          (x) => x.email.toLowerCase() === email.toLowerCase() && x.password === password,
        );
        if (!u) return { ok: false, error: "Invalid email or password." };
        set({ user: { id: u.id, email: u.email, name: u.name, isAdmin: u.isAdmin, createdAt: u.createdAt } });
        return { ok: true };
      },
      logout: () => set({ user: null }),
    }),
    { name: "opstore-auth" },
  ),
);
