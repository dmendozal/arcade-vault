// Fixed set of pixel-art avatars. The ids are also the CHECK constraint on profiles.avatar
// (migration create_profiles_table): changing them requires a new migration.
export const AVATARS = [
  "robot",
  "alien",
  "ghost",
  "skull",
  "cat",
  "invader",
  "rocket",
  "joystick",
  "cherry",
  "crown",
] as const;

export type AvatarId = (typeof AVATARS)[number];

export const DEFAULT_AVATAR: AvatarId = "robot";

// UI labels (Spanish, shown to players).
export const AVATAR_LABELS: Record<AvatarId, string> = {
  robot: "Robot",
  alien: "Alien",
  ghost: "Fantasma",
  skull: "Calavera",
  cat: "Gato",
  invader: "Invasor",
  rocket: "Cohete",
  joystick: "Joystick",
  cherry: "Cereza",
  crown: "Corona",
};

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === "string" && (AVATARS as readonly string[]).includes(value);
}

// Unknown or missing ids fall back to the default avatar.
export function normalizeAvatar(value: unknown): AvatarId {
  return isAvatarId(value) ? value : DEFAULT_AVATAR;
}
