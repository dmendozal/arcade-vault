"use server";

import { updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type SubmitScoreResult = { ok: true } | { ok: false; error: string };

const MAX_SCORE = 1_000_000;
const MAX_NAME_LENGTH = 10;

const GENERIC_ERROR = "No se pudo guardar la puntuación. Inténtalo de nuevo.";

export async function submitScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SubmitScoreResult> {
  try {
    const gameId = typeof input?.gameId === "string" ? input.gameId : "";
    const clientName = typeof input?.name === "string" ? input.name.trim() : "";
    const score = input?.score;

    if (!gameId) return { ok: false, error: "Juego no válido." };
    if (!Number.isInteger(score) || score < 1 || score > MAX_SCORE) {
      return { ok: false, error: "Puntuación no válida." };
    }

    const supabase = await createClient();

    // With a session, the owner and the name come from the server (verified claims +
    // profile); the name sent by the client is ignored. Without a session (or if the
    // account has no profile), the score is saved as a guest with the validated name.
    let userId: string | null = null;
    let name = clientName;
    const { data: claimsData } = await supabase.auth.getClaims();
    const sub = claimsData?.claims?.sub;
    if (sub) {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("player_name")
        .eq("id", sub)
        .maybeSingle();
      if (profileError) return { ok: false, error: GENERIC_ERROR };
      if (profile) {
        userId = sub;
        name = profile.player_name;
      }
    }

    if (name.length < 1 || name.length > MAX_NAME_LENGTH) {
      return {
        ok: false,
        error: `El nombre debe tener entre 1 y ${MAX_NAME_LENGTH} caracteres.`,
      };
    }

    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("id")
      .eq("id", gameId)
      .maybeSingle();
    if (gameError) return { ok: false, error: GENERIC_ERROR };
    if (!game) return { ok: false, error: "Juego no válido." };

    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player_name: name, score, user_id: userId });
    if (error) return { ok: false, error: GENERIC_ERROR };

    updateTag("scores");
    return { ok: true };
  } catch {
    return { ok: false, error: GENERIC_ERROR };
  }
}

// Best score of the signed-in user in a game (for the end-of-game modal); null for guests,
// users without scores, or on any failure (the modal then shows a dash).
export async function getMyBestScore(gameId: string): Promise<{ best: number | null }> {
  try {
    if (typeof gameId !== "string" || !gameId) return { best: null };
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (!userId) return { best: null };

    const { data, error } = await supabase
      .from("scores")
      .select("score")
      .eq("user_id", userId)
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return { best: null };
    return { best: data?.score ?? null };
  } catch {
    return { best: null };
  }
}
