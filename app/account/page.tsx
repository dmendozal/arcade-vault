import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountHistory } from "@/components/account-history";
import { AccountProfile } from "@/components/account-profile";
import { getGames } from "@/lib/data/games";
import {
  getBestScores,
  getProfile,
  getRecentScores,
  getSessionUser,
} from "@/lib/data/profile";

export const metadata: Metadata = {
  title: "Mi perfil · Arcade Vault",
  description: "Tu perfil de jugador, avatar e historial de puntajes en Arcade Vault.",
};

async function AccountContent() {
  // The guard lives here (proxy.ts only refreshes the session).
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [profile, best, recent, games] = await Promise.all([
    getProfile(user.id),
    getBestScores(user.id),
    getRecentScores(user.id),
    getGames(),
  ]);
  if (!profile) {
    // Account without a profile row (the signup trigger failed): nothing to edit.
    return (
      <div className="av-account fade-in">
        <p className="form-error" role="alert">
          No encontramos tu perfil de jugador. Cierra sesión desde el menú de la barra y vuelve a
          entrar.
        </p>
      </div>
    );
  }

  const titles = Object.fromEntries(games.map((g) => [g.id, g.title]));
  // Only games that are still in the catalog are listed under "best mark".
  const bestActive = best.filter((b) => b.gameId in titles);

  return (
    <div className="av-account fade-in">
      <AccountProfile
        email={user.email}
        initialName={profile.playerName}
        initialAvatar={profile.avatar}
      />
      <AccountHistory best={bestActive} recent={recent} titles={titles} />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="av-account" aria-busy="true" />}>
      <AccountContent />
    </Suspense>
  );
}
