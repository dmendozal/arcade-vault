"use client";

import { useCallback, useState } from "react";
import { useSession } from "@/components/session-provider";

export const SIGN_OUT_ERROR = "No se pudo cerrar la sesión. Inténtalo de nuevo.";

// Shared by the nav menu, the mobile panel and /account: pending state + error notice.
// signOut navigates to "/" on success; on failure the session is kept and `error` is set.
export function useSignOut() {
  const { signOut } = useSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    if (pending) return { ok: false };
    setPending(true);
    setError(null);
    let ok = false;
    try {
      ({ ok } = await signOut());
    } catch {
      ok = false;
    }
    if (!ok) setError(SIGN_OUT_ERROR);
    setPending(false);
    return { ok };
  }, [pending, signOut]);

  return { run, pending, error };
}
