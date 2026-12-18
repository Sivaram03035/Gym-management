import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { api, ApiError, getStoredUser, getToken, setStoredUser, setToken } from "./api";
import type { AuthUser } from "./types";

interface LoginResult {
  token: string;
  expiresAt: string;
  user: AuthUser;
  initialized?: boolean;
  initializationWarnings?: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<AuthUser | null>;
  updateUser: (user: AuthUser) => void;
  completePasswordChange: (currentPassword: string, newPassword: string) => Promise<void>;
  hasPermission: (permission: string) => boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() => getToken());
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser<AuthUser>());
  const [loading, setLoading] = useState(() => Boolean(getToken()));
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const updateUser = useCallback((next: AuthUser) => {
    setUser(next);
    setStoredUser(next);
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setStoredUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await api<{ user: AuthUser }>("me");
      if (!mounted.current) return null;
      updateUser(data.user);
      return data.user;
    } catch (err) {
      if (err instanceof ApiError && err.code === "PASSWORD_CHANGE_REQUIRED") {
        // Keep the signed-in shell; the forced password modal handles this.
        setLoading(false);
        return user;
      }
      if (err instanceof ApiError && (err.code === "UNAUTHENTICATED" || err.code === "SESSION_EXPIRED")) {
        setToken(null);
        setTokenState(null);
        setUser(null);
        setStoredUser(null);
      }
      return null;
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [updateUser, user]);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    void refresh();
    // Intentionally run once for the initial token; refresh is stable enough here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const endSession = () => {
      setTokenState(null);
      setUser(null);
    };
    window.addEventListener("nwg:session-ended", endSession);
    return () => window.removeEventListener("nwg:session-ended", endSession);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await api<LoginResult>("login", { email, password }, { public: true });
      setToken(data.token);
      setTokenState(data.token);
      updateUser(data.user);
      setLoading(false);
      return data.user;
    },
    [updateUser]
  );

  const logout = useCallback(async () => {
    try {
      if (getToken()) await api("logout");
    } catch {
      /* the local session is cleared regardless */
    }
    setToken(null);
    setTokenState(null);
    setUser(null);
    setStoredUser(null);
  }, []);

  const completePasswordChange = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await api("changePassword", { currentPassword, newPassword });
      const data = await api<{ user: AuthUser }>("me");
      updateUser(data.user);
    },
    [updateUser]
  );

  const isSuperAdmin = user?.role === "Super Admin";
  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      if (user.role === "Super Admin") return true;
      return user.permissions.includes(permission);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      login,
      logout,
      refresh,
      updateUser,
      completePasswordChange,
      hasPermission,
      isSuperAdmin,
    }),
    [user, token, loading, login, logout, refresh, updateUser, completePasswordChange, hasPermission, isSuperAdmin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
