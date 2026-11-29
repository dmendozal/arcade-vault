import type { SkinId } from "../skins";

export interface SnakePalette {
  boardLight: string;
  boardDark: string;
  body: string;
  head: string;
  eyeWhite: string;
  eyePupil: string;
  /** null = sprites de frutas originales; con color = fruta geométrica. */
  fruit: string | null;
  fruitShape: "circle" | "square";
  /** Radio de las esquinas de los segmentos en px. */
  radius: number;
  /** shadowBlur en px; 0 = sin glow. */
  glow: number;
}

export const SNAKE_SKINS: Record<SkinId, SnakePalette> = {
  classic: {
    boardLight: "#aad751",
    boardDark: "#a2d149",
    body: "#2f55c9",
    head: "#1f3a9e",
    eyeWhite: "#fff",
    eyePupil: "#1b1b1b",
    fruit: null,
    fruitShape: "circle",
    radius: 10,
    glow: 0,
  },
  neon: {
    boardLight: "#0d0d14",
    boardDark: "#0a0a0f",
    body: "#00e5ff",
    head: "#39ff88",
    eyeWhite: "#0a0a0f",
    eyePupil: "#fff",
    fruit: "#ff2bd6",
    fruitShape: "circle",
    radius: 10,
    glow: 10,
  },
  retro: {
    boardLight: "#0c160c",
    boardDark: "#081008",
    body: "#2fbf2f",
    head: "#8dff8d",
    eyeWhite: "#081008",
    eyePupil: "#8dff8d",
    fruit: "#ffb000",
    fruitShape: "square",
    radius: 0,
    glow: 0,
  },
};
