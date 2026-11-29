export type SkinId = "classic" | "neon" | "retro";

export const SKIN_IDS: readonly SkinId[] = ["classic", "neon", "retro"];

export const DEFAULT_SKIN: SkinId = "classic";

export const SKIN_LABELS: Record<SkinId, string> = {
  classic: "CLÁSICO",
  neon: "NEÓN",
  retro: "RETRO",
};

export function isSkinId(value: unknown): value is SkinId {
  return typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);
}

const storageKey = (gameId: string) => `av_skin:${gameId}`;

export function loadSkin(gameId: string): SkinId {
  try {
    const value = localStorage.getItem(storageKey(gameId));
    return isSkinId(value) ? value : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

export function saveSkin(gameId: string, skin: SkinId): void {
  try {
    localStorage.setItem(storageKey(gameId), skin);
  } catch {
    // localStorage no disponible: la skin simplemente no se persiste.
  }
}
