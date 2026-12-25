import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "../types/models";
import { loginRequest, logoutRequest, refreshRequest, registerRequest } from "../services/auth.api";
import { bindAuthHandlers } from "../services/api";

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<string | null>;
}


const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const refreshPromiseRef = useRef<Promise<string | null> | null>(null);

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const data = await refreshRequest();
        setAccessToken(data.accessToken);
        setUser(data.user);
        return data.accessToken;
      } catch {
        setAccessToken(null);
        setUser(null);
        return null;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshSession();
      if (active) setIsInitializing(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await loginRequest(email, password);
    setAccessToken(data.accessToken);
    setUser(data.user);
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    await registerRequest(email, password);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (accessToken) {
        await logoutRequest(accessToken);
      }
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, [accessToken]);

  useEffect(() => {
    bindAuthHandlers({
      getAccessToken: () => accessToken,
      refreshAccessToken: refreshSession,
      onAuthFailure: () => {
        setAccessToken(null);
        setUser(null);
      },
    });
  }, [accessToken, refreshSession]);

  const value = useMemo(
    () => ({ user, accessToken, isInitializing, login, register, logout, refreshSession }),
    [user, accessToken, isInitializing, login, register, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}