"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User as AuthUser } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { getPlayerName } from "@/lib/auth";
import { type AvatarId, normalizeAvatar } from "@/lib/avatars";

export interface User {
  /** Nombre de jugador (profiles.player_name), 1 a 10 caracteres */
  name: string;
  email: string;
  avatar: AvatarId;
}

interface SessionContextValue {
  /** null = invitado o aún sin hidratar */
  user: User | null;
  /** Cierra la sesión y navega a "/"; { ok: false } si Supabase devuelve error (sin navegar). */
  signOut: () => Promise<{ ok: boolean }>;
  /** Vuelve a leer el perfil (nombre y avatar) sin recargar la página. */
  refreshProfile: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  // Empieza en null para coincidir con el HTML del servidor; se hidrata tras el montaje.
  const [user, setUser] = useState<User | null>(null);
  const authUserRef = useRef<AuthUser | null>(null);
  // Descarta respuestas de perfil de una lectura anterior (cambio de sesión o refresh).
  const requestRef = useRef(0);

  const loadProfile = useCallback(async (authUser: AuthUser) => {
    const request = ++requestRef.current;
    const { data } = await createClient()
      .from("profiles")
      .select("player_name, avatar")
      .eq("id", authUser.id)
      .maybeSingle();
    if (request !== requestRef.current) return;
    setUser({
      // Sin perfil (o si la lectura falla) se cae al nombre derivado de la cuenta.
      name: data?.player_name ?? getPlayerName(authUser),
      email: authUser.email ?? "",
      avatar: normalizeAvatar(data?.avatar),
    });
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const apply = (authUser: AuthUser | null | undefined) => {
      if (!active) return;
      if (!authUser) {
        authUserRef.current = null;
        requestRef.current++;
        setUser(null);
        return;
      }
      // Eventos repetidos (INITIAL_SESSION, TOKEN_REFRESHED…) de la misma cuenta no releen el perfil.
      if (authUserRef.current?.id === authUser.id) return;
      authUserRef.current = authUser;
      void loadProfile(authUser);
    };

    supabase.auth.getSession().then(({ data }) => apply(data.session?.user));

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        // No se hacen llamadas a Supabase dentro del callback (puede bloquear el cliente).
        setTimeout(() => apply(session?.user), 0);
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (authUserRef.current) await loadProfile(authUserRef.current);
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    const { error } = await createClient().auth.signOut();
    if (error) return { ok: false };
    router.replace("/");
    return { ok: true };
  }, [router]);

  const value = useMemo(
    () => ({ user, signOut, refreshProfile }),
    [user, signOut, refreshProfile],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession debe usarse dentro de <SessionProvider>");
  return ctx;
}
