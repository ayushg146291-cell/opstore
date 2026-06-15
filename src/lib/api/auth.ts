import { useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMeFn, loginFn, logoutFn, signupFn, type SessionUser } from "../auth/auth.functions";

export type AuthUser = SessionUser & { createdAt?: string };

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  login: (input: { email: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  signup: (input: { email: string; password: string; name: string }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const ME_KEY = ["auth", "me"] as const;

export function useAuth<T = AuthState>(selector?: (s: AuthState) => T): T {
  const qc = useQueryClient();
  const me = useServerFn(getMeFn);
  const loginSrv = useServerFn(loginFn);
  const signupSrv = useServerFn(signupFn);
  const logoutSrv = useServerFn(logoutFn);

  const meQuery = useQuery({
    queryKey: ME_KEY,
    queryFn: () => me(),
    staleTime: 1000 * 60 * 5,
  });

  const login = useCallback<AuthState["login"]>(
    async (input) => {
      try {
        const res = await loginSrv({ data: input });
        qc.setQueryData(ME_KEY, { user: res.user });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    },
    [loginSrv, qc],
  );
  const signup = useCallback<AuthState["signup"]>(
    async (input) => {
      try {
        const res = await signupSrv({ data: input });
        qc.setQueryData(ME_KEY, { user: res.user });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    },
    [signupSrv, qc],
  );
  const logout = useCallback<AuthState["logout"]>(async () => {
    try {
      await logoutSrv();
    } finally {
      qc.setQueryData(ME_KEY, { user: null });
      qc.removeQueries();
    }
  }, [logoutSrv, qc]);

  const user = meQuery.data?.user ?? null;
  const isLoading = meQuery.isLoading;

  const state = useMemo<AuthState>(
    () => ({ user, isLoading, login, signup, logout }),
    [user, isLoading, login, signup, logout],
  );

  return (selector ? selector(state) : (state as unknown as T)) as T;
}
