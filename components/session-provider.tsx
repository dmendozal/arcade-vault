"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { getPlayerName } from "@/lib/auth";

export interface User {
  /** Nombre de jugador (getPlayerName), 1 a 10 caracteres en mayúsculas */
  name: string;
  email: string;
}

interface SessionContextValue {
  /** null = invitado o aún sin hidratar */
  user: User | null;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function toUser(authUser: AuthUser | null | undefined): User | null {
  if (!authUser) return null;
  return { name: getPlayerName(authUser), email: authUser.email ?? "" };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  // Empieza en null para coincidir con el HTML del servidor; se hidrata tras el montaje.
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(toUser(data.session?.user));
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (active) setUser(toUser(session?.user));
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await createClient().auth.signOut();
  }, []);

  const value = useMemo(() => ({ user, signOut }), [user, signOut]);

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession debe usarse dentro de <SessionProvider>");
  return ctx;
}
