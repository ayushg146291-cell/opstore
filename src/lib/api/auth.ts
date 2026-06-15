import { create } from "zustand";
import { useEffect, useRef } from "react";
import { getMeFn, loginFn, logoutFn, signupFn, type SessionUser } from "../auth/auth.functions";

export type AuthUser = SessionUser & { createdAt?: string };

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  _hydrated: boolean;
  login: (input: { email: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  signup: (input: { email: string; password: string; name: string }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  _setUser: (u: AuthUser | null) => void;
  _setLoading: (b: boolean) => void;
}

const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  isLoading: true,
  _hydrated: false,
  _setUser: (u) => set({ user: u }),
  _setLoading: (b) => set({ isLoading: b }),
  login: async (input) => {
    try {
      const res = await loginFn({ data: input });
      set({ user: res.user });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  },
  signup: async (input) => {
    try {
      const res = await signupFn({ data: input });
      set({ user: res.user });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  },
  logout: async () => {
    try {
      await logoutFn();
    } finally {
      set({ user: null });
    }
  },
}));

let _hydrationPromise: Promise<void> | null = null;

function hydrateOnce() {
  if (_hydrationPromise) return _hydrationPromise;
  _hydrationPromise = (async () => {
    try {
      const res = await getMeFn();
      useAuthStore.setState({ user: res.user, isLoading: false, _hydrated: true });
    } catch {
      useAuthStore.setState({ user: null, isLoading: false, _hydrated: true });
    }
  })();
  return _hydrationPromise;
}

/**
 * useAuth — supports both selector and full-state forms:
 *   const user = useAuth((s) => s.user);
 *   const { user, login, logout } = useAuth();
 * Backed by a single Zustand store, hydrated from JWT cookie on first mount.
 */
export function useAuth<T = AuthState>(selector?: (s: AuthState) => T): T {
  // Trigger hydration on first client render — no-op on subsequent calls.
  const triggered = useRef(false);
  if (!triggered.current && typeof window !== "undefined") {
    triggered.current = true;
    void hydrateOnce();
  }
  useEffect(() => {
    void hydrateOnce();
  }, []);
  return useAuthStore(selector ?? ((s) => s as unknown as T));
}
