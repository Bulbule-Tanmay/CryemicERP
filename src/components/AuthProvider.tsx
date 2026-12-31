"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { loadAuthContext, type AuthContextData } from "@/lib/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

interface AuthState {
  loading: boolean;
  data: AuthContextData | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  loading: true,
  data: null,
  refresh: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AuthContextData | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const ctx = await loadAuthContext();
      setData(ctx);
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    setData(null);
  }, []);

  useEffect(() => {
    void refresh();
    const supabase = getSupabaseClient();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void refresh();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refresh]);

  return (
    <AuthContext.Provider value={{ loading, data, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
