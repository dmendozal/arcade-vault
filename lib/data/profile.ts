import { createClient } from "@/lib/supabase/server";
import { type AvatarId, normalizeAvatar } from "@/lib/avatars";

// Profile and score history of the signed-in user. They depend on the session, so no `use cache`:
// call them inside <Suspense> (cacheComponents) with the cookie-aware server client.

export interface Profile {
  id: string;
  playerName: string;
  avatar: AvatarId;
}
export interface BestScore {
  gameId: string;
  best: number;
}
export interface RecentScore {
  gameId: string;
  score: number;
  createdAt: string; // ISO
}

const HISTORY_LIMIT = 10;
// Safety cap for the best-per-game reduction; rows come ordered by score desc,
// so each game's best is always inside the cap.
const BEST_SCAN_LIMIT = 1000;

// Verified claims (signature checked); null without a session.
export async function getSessionUser(): Promise<{ id: string; email: string } | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, player_name, avatar")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`getProfile: ${error.message}`);
  if (!data) return null;
  return { id: data.id, playerName: data.player_name, avatar: normalizeAvatar(data.avatar) };
}

// Best score per game (max(score) group by game_id), highest first.
export async function getBestScores(userId: string): Promise<BestScore[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scores")
    .select("game_id, score")
    .eq("user_id", userId)
    .order("score", { ascending: false })
    .limit(BEST_SCAN_LIMIT);
  if (error) throw new Error(`getBestScores: ${error.message}`);

  const best = new Map<string, number>();
  for (const row of data) if (!best.has(row.game_id)) best.set(row.game_id, row.score);
  return [...best].map(([gameId, score]) => ({ gameId, best: score }));
}

export async function getRecentScores(
  userId: string,
  limit = HISTORY_LIMIT,
): Promise<RecentScore[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scores")
    .select("game_id, score, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`getRecentScores: ${error.message}`);
  return data.map((r) => ({ gameId: r.game_id, score: r.score, createdAt: r.created_at }));
}
