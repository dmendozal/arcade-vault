import { type AvatarId, AVATAR_LABELS, normalizeAvatar } from "@/lib/avatars";

// 12-wide pixel sprites. "." is transparent; every other character maps to a portal token.
// Sprites shorter than 12 rows are centered vertically.
const GRID = 12;

const INK: Record<string, string> = {
  k: "var(--bg)",
  w: "var(--ink)",
  d: "var(--ink-faint)",
  s: "var(--silver)",
  c: "var(--cyan)",
  m: "var(--magenta)",
  y: "var(--yellow)",
  g: "var(--green)",
  o: "var(--gold)",
  b: "var(--bronze)",
};

interface Sprite {
  accent: string; // tile border and glow
  // Character → token override, so each sprite can reuse "a" for its main color.
  a: string;
  rows: string[];
}

const SPRITES: Record<AvatarId, Sprite> = {
  robot: {
    accent: "var(--cyan)",
    a: "c",
    rows: [
      ".....yy.....",
      ".....ss.....",
      "..ssssssss..",
      ".saaaaaaaas.",
      ".sakkaakkas.",
      ".sakyaakyas.",
      ".saaaaaaaas.",
      ".sakkkkkkas.",
      "..ssssssss..",
      "....ssss....",
      "..aaaaaaaa..",
      "..aa....aa..",
    ],
  },
  alien: {
    accent: "var(--green)",
    a: "g",
    rows: [
      "...a....a...",
      "....a..a....",
      "...aaaaaa...",
      "..aaaaaaaa..",
      ".aaaaaaaaaa.",
      ".akkaaaakka.",
      ".akkkaakkka.",
      ".aaaaaaaaaa.",
      "..aaaaaaaa..",
      "...aakkaa...",
      "....aaaa....",
      ".....aa.....",
    ],
  },
  ghost: {
    accent: "var(--magenta)",
    a: "w",
    rows: [
      "...aaaaaa...",
      "..aaaaaaaa..",
      ".aaaaaaaaaa.",
      ".aakkaakkaa.",
      ".aakkaakkaa.",
      ".aaaaaaaaaa.",
      ".ammaaaamma.",
      ".aaaakkaaaa.",
      ".aaaaaaaaaa.",
      ".aaaaaaaaaa.",
      ".aaa.aa.aaa.",
      ".a...aa...a.",
    ],
  },
  skull: {
    accent: "var(--silver)",
    a: "s",
    rows: [
      "...aaaaaa...",
      "..aaaaaaaa..",
      ".aaaaaaaaaa.",
      ".aaaaaaaaaa.",
      ".akkkaakkka.",
      ".akkkaakkka.",
      ".aakkaakkaa.",
      ".aaaaaaaaaa.",
      "..aaakkaaa..",
      "...aaaaaa...",
      "...akakaka..",
      "...aaaaaa...",
    ],
  },
  cat: {
    accent: "var(--bronze)",
    a: "b",
    rows: [
      ".aa......aa.",
      ".aaa....aaa.",
      ".aaaaaaaaaa.",
      ".aaaaaaaaaa.",
      ".akkaaaakka.",
      ".akyaaaakya.",
      ".aaaammaaaa.",
      "wwaaakkaaaww",
      ".aaaaaaaaaa.",
      "..aaaaaaaa..",
      "..aaaaaaaa..",
      "..aa....aa..",
    ],
  },
  invader: {
    accent: "var(--green)",
    a: "g",
    rows: [
      "...a....a...",
      "....a..a....",
      "...aaaaaa...",
      "..aa.aa.aa..",
      ".aaaaaaaaaa.",
      ".a.aaaaaa.a.",
      ".a.a....a.a.",
      "....aa.aa...",
    ],
  },
  rocket: {
    accent: "var(--magenta)",
    a: "s",
    rows: [
      ".....aa.....",
      "....aaaa....",
      "....aaaa....",
      "...aaccaa...",
      "...aaccaa...",
      "...aaaaaa...",
      "..maaaaaam..",
      ".mmaaaaaamm.",
      ".mm.aaaa.mm.",
      ".....oo.....",
      "....oyyo....",
      ".....yy.....",
    ],
  },
  joystick: {
    accent: "var(--magenta)",
    a: "m",
    rows: [
      "....aaaa....",
      "...aaaaaa...",
      "...aaaaaa...",
      "....aaaa....",
      ".....ss.....",
      ".....ss.....",
      ".....ss.....",
      ".dddddddddd.",
      ".dddddddddd.",
      ".dcddddyddd.",
      ".dddddddddd.",
    ],
  },
  cherry: {
    accent: "var(--magenta)",
    a: "m",
    rows: [
      ".......gg...",
      "......g.gg..",
      ".....g...g..",
      "...g.....g..",
      "..aaa...aaa.",
      ".aaaaa.aaaaa",
      ".awaaa.awaaa",
      ".aaaaa.aaaaa",
      ".aaaaa.aaaaa",
      "..aaa...aaa.",
    ],
  },
  crown: {
    accent: "var(--gold)",
    a: "o",
    rows: [
      ".a....aa...a",
      ".aa...aa..aa",
      ".aaa.aaaa.aa",
      ".aaaaaaaaaa.",
      ".aaaaaaaaaa.",
      ".aamm.aacc.a",
      ".aaaaaaaaaa.",
      ".bbbbbbbbbb.",
    ],
  },
};

// Merges horizontal runs of the same color into one <rect>.
function buildRects(sprite: Sprite) {
  const top = Math.floor((GRID - sprite.rows.length) / 2);
  const rects: { x: number; y: number; w: number; fill: string }[] = [];
  sprite.rows.forEach((row, rowIndex) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== ".") {
        const key = ch === "a" ? sprite.a : ch;
        rects.push({ x, y: top + rowIndex, w: end - x, fill: INK[key] });
      }
      x = end;
    }
  });
  return rects;
}

const RECTS = Object.fromEntries(
  (Object.keys(SPRITES) as AvatarId[]).map((id) => [id, buildRects(SPRITES[id])]),
) as Record<AvatarId, ReturnType<typeof buildRects>>;

interface AvatarProps {
  id?: string | null;
  size?: number; // px, side of the square tile
  // Set to expose the avatar to assistive tech; hidden by default (decorative next to a name).
  labelled?: boolean;
  className?: string;
}

export function Avatar({ id, size = 40, labelled = false, className }: AvatarProps) {
  const avatar = normalizeAvatar(id);
  const sprite = SPRITES[avatar];
  return (
    <span
      className={`av-avatar${className ? ` ${className}` : ""}`}
      style={
        {
          width: size,
          height: size,
          "--avatar-accent": sprite.accent,
        } as React.CSSProperties
      }
      {...(labelled
        ? { role: "img", "aria-label": `Avatar: ${AVATAR_LABELS[avatar]}` }
        : { "aria-hidden": true })}
    >
      <svg viewBox={`0 0 ${GRID} ${GRID}`} shapeRendering="crispEdges" focusable="false">
        {RECTS[avatar].map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.w} height={1} style={{ fill: r.fill }} />
        ))}
      </svg>
    </span>
  );
}
