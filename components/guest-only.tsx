"use client";

import type { ReactNode } from "react";
import { useSession } from "@/components/session-provider";

// Renders its children only when there is no signed-in user (e.g. "create account" CTAs).
// The page stays prerendered: the session is read on the client after mount.
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user } = useSession();
  return user ? null : <>{children}</>;
}
