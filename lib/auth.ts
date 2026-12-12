// Pure auth helpers, no Next dependency.

export const PLAYER_NAME_MAX = 10;
export const PASSWORD_MIN = 8;

export function normalizePlayerName(raw: string): string {
  return raw.trim().toUpperCase().slice(0, PLAYER_NAME_MAX);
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
