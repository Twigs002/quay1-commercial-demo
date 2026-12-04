"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Dataset, User } from "@/lib/types";

/* -------- dataset context -------- */
const DataContext = createContext<Dataset | null>(null);
export function useData(): Dataset {
  const d = useContext(DataContext);
  if (!d) throw new Error("useData must be used inside DataProvider");
  return d;
}

/* -------- demo auth context --------
   Mock sign-in restricted to the Quay 1 workspace domain. Real Google Workspace
   auth through Supabase is wired by Pagan (see .env.example). This gate exists so
   the app runs locally with one command in DATA_MODE=fictional. */
const ALLOWED_DOMAIN = "quay1.co.za";
const SESSION_KEY = "q1_session";

interface AuthValue {
  user: User | null;
  signIn: (u: User) => void;
  signOut: () => void;
}
const AuthContext = createContext<AuthValue | null>(null);
export function useAuth(): AuthValue {
  const a = useContext(AuthContext);
  if (!a) throw new Error("useAuth must be used inside AuthProvider");
  return a;
}

export function Providers({ data, children }: { data: Dataset; children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as User;
        if (saved?.email?.endsWith("@" + ALLOWED_DOMAIN)) setUser(saved);
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  function signIn(u: User) {
    if (!u.email.endsWith("@" + ALLOWED_DOMAIN)) return;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(u)); } catch {}
    setUser(u);
  }
  function signOut() {
    try { localStorage.removeItem(SESSION_KEY); } catch {}
    setUser(null);
  }

  return (
    <DataContext.Provider value={data}>
      <AuthContext.Provider value={{ user, signIn, signOut }}>
        {ready ? children : null}
      </AuthContext.Provider>
    </DataContext.Provider>
  );
}

export const ALLOWED_EMAIL_DOMAIN = ALLOWED_DOMAIN;
