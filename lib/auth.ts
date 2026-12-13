// Pure auth helpers, no Next dependency.

export const PLAYER_NAME_MAX = 10;
export const PASSWORD_MIN = 8;

export type PasswordRequirement = "length" | "lowercase" | "uppercase" | "digit" | "symbol";

// One regex per requirement so the UI can list exactly what is missing.
// Symbols: the ASCII set Supabase Auth accepts, so client and server agree.
export const PASSWORD_RULES: Record<PasswordRequirement, RegExp> = {
  length: new RegExp(`^.{${PASSWORD_MIN},}$`, "u"),
  lowercase: /[a-z]/,
  uppercase: /[A-Z]/,
  digit: /[0-9]/,
  symbol: /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/,
};

export const PASSWORD_REQUIREMENT_LABELS: Record<PasswordRequirement, string> = {
  length: `${PASSWORD_MIN} caracteres`,
  lowercase: "una minúscula",
  uppercase: "una mayúscula",
  digit: "un número",
  symbol: "un símbolo",
};

export const PASSWORD_HINT = `Mínimo ${PASSWORD_MIN} caracteres con mayúscula, minúscula, número y símbolo.`;

// Returns the unmet requirements (empty array = valid).
export function validatePassword(password: string): PasswordRequirement[] {
  return (Object.keys(PASSWORD_RULES) as PasswordRequirement[]).filter(
    (requirement) => !PASSWORD_RULES[requirement].test(password),
  );
}

// "Falta: una mayúscula, un símbolo." for the field error.
export function formatPasswordError(missing: PasswordRequirement[]): string {
  return `Falta: ${missing.map((m) => PASSWORD_REQUIREMENT_LABELS[m]).join(", ")}.`;
}

export function normalizePlayerName(raw: string): string {
  return raw.trim().toUpperCase().slice(0, PLAYER_NAME_MAX);
}

export type PlayerNameError = "empty" | "too_long" | "invalid_chars";

export const PLAYER_NAME_ERRORS: Record<PlayerNameError, string> = {
  empty: "Escribe un nombre de jugador.",
  too_long: `Máximo ${PLAYER_NAME_MAX} caracteres.`,
  invalid_chars: "Solo letras, números, _ y -.",
};

// Validates a player name typed by the user (client and server share it). Unlike
// normalizePlayerName, an over-long name is rejected instead of silently cut.
export function validatePlayerName(
  raw: string,
): { ok: true; name: string } | { ok: false; error: PlayerNameError } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "empty" };
  if ([...trimmed].length > PLAYER_NAME_MAX) return { ok: false, error: "too_long" };
  if (!/^[\p{L}\p{N}_-]+$/u.test(trimmed)) return { ok: false, error: "invalid_chars" };
  return { ok: true, name: normalizePlayerName(trimmed) };
}

// Only same-origin relative paths are allowed ("/…"); anything else falls back to "/".
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith("/")) return "/";
  // "//host" and "/\host" are treated by browsers as protocol-relative URLs.
  if (next.startsWith("//") || next.startsWith("/\\")) return "/";
  // Reject control characters (e.g. "/\t/evil.com" is normalized by URL parsers).
  if (/[\u0000-\u001f\u007f]/.test(next)) return "/";
  return next;
}

// Player name for any account (email signup or OAuth), from the first usable source:
// user_metadata.player_name → user_name (GitHub) → full_name / name → email local part → "PLAYER".
// Each candidate is normalized and stripped of anything but letters, numbers, "_" and "-".
export function getPlayerName(user: {
  email?: string;
  user_metadata?: Record<string, unknown>;
}): string {
  const meta = user.user_metadata ?? {};
  const candidates = [
    meta.player_name,
    meta.user_name,
    meta.full_name,
    meta.name,
    user.email?.split("@")[0],
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const name = normalizePlayerName(candidate).replace(/[^\p{L}\p{N}_-]/gu, "");
    if (name) return name;
  }
  return "PLAYER";
}
