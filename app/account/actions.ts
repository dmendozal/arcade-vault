"use server";

import { createClient } from "@/lib/supabase/server";
import { PLAYER_NAME_ERRORS, validatePlayerName } from "@/lib/auth";
import { type AvatarId, isAvatarId } from "@/lib/avatars";

export type UpdateProfileResult =
  | { ok: true; playerName: string; avatar: AvatarId }
  | {
      ok: false;
      // Error per field; "form" is for failures that belong to no field.
      errors: { playerName?: string; avatar?: string; form?: string };
      // "player_name_taken" when the unique index on lower(player_name) rejects the name.
      code?: "player_name_taken";
    };

const NAME_TAKEN = "Ese nombre ya está en uso.";
const GENERIC_ERROR = "No se pudo guardar el perfil. Inténtalo de nuevo.";

export async function updateProfile(input: {
  playerName: string;
  avatar: string;
}): Promise<UpdateProfileResult> {
  try {
    const rawName = typeof input?.playerName === "string" ? input.playerName : "";
    const name = validatePlayerName(rawName);
    if (!name.ok) {
      return { ok: false, errors: { playerName: PLAYER_NAME_ERRORS[name.error] } };
    }
    if (!isAvatarId(input?.avatar)) {
      return { ok: false, errors: { avatar: "Elige uno de los avatares." } };
    }

    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (!userId) {
      return { ok: false, errors: { form: "Tu sesión ha caducado. Inicia sesión de nuevo." } };
    }

    // RLS only lets a user update their own row; the explicit filter keeps the intent clear.
    const { data, error } = await supabase
      .from("profiles")
      .update({ player_name: name.name, avatar: input.avatar })
      .eq("id", userId)
      .select("player_name, avatar");

    if (error) {
      if (error.code === "23505") {
        return { ok: false, code: "player_name_taken", errors: { playerName: NAME_TAKEN } };
      }
      return { ok: false, errors: { form: GENERIC_ERROR } };
    }
    if (!data || data.length === 0) return { ok: false, errors: { form: GENERIC_ERROR } };

    return { ok: true, playerName: data[0].player_name, avatar: input.avatar };
  } catch {
    return { ok: false, errors: { form: GENERIC_ERROR } };
  }
}
