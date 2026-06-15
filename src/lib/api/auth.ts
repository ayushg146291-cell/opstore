import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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

/**
 * Auth hook. Keeps a familiar selector signature so existing call sites work:
 *   const user = useAuth((s) => s.user);
 *   const login = useAuth((s) => s.login);
 * Backed by JWT httpOnly cookie + React Query.
 */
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

  const loginMut = useMutation({
    mutationFn: (data: { email: string; password: string }) => loginSrv({ data }),
    onSuccess: (res) => qc.setQueryData(ME_KEY, { user: res.user }),
  });
  const signupMut = useMutation({
    mutationFn: (data: { email: string; password: string; name: string }) => signupSrv({ data }),
    onSuccess: (res) => qc.setQueryData(ME_KEY, { user: res.user }),
  });
  const logoutMut = useMutation({
    mutationFn: () => logoutSrv(),
    onSuccess: () => {
      qc.setQueryData(ME_KEY, { user: null });
      qc.clear();
    },
  });

  const state: AuthState = {
    user: meQuery.data?.user ?? null,
    isLoading: meQuery.isLoading,
    login: async (input) => {
      try {
        await loginMut.mutateAsync(input);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    },
    signup: async (input) => {
      try {
        await signupMut.mutateAsync(input);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: (e as Error).message };
      }
    },
    logout: async () => {
      await logoutMut.mutateAsync();
    },
  };

  return (selector ? selector(state) : (state as unknown as T)) as T;
}
