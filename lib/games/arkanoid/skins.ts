import type { SkinId } from "../skins";
import type { BlockColor } from "./sprites";

export interface ArkanoidPalette {
  background: string;
  /** true = dibuja con el spritesheet original; false = formas vectoriales. */
  useSprites: boolean;
  blocks: Record<BlockColor, string>;
  paddle: string;
  ball: string;
  hudText: string;
  /** shadowBlur en px; 0 = sin glow. */
  glow: number;
}

export const ARKANOID_SKINS: Record<SkinId, ArkanoidPalette> = {
  classic: {
    background: "#000",
    useSprites: true,
    // Sin uso en classic (se dibuja el spritesheet); tonos aproximados.
    blocks: {
      red: "#e53935",
      yellow: "#fdd835",
      cyan: "#26c6da",
      magenta: "#ab47bc",
      hotpink: "#ec407a",
      green: "#43a047",
      gray: "#9e9e9e",
    },
    paddle: "#fff",
    ball: "#fff",
    hudText: "#fff",
    glow: 0,
  },
  neon: {
    background: "#05050d",
    useSprites: false,
    blocks: {
      red: "#ff4d4d",
      yellow: "#f5ff00",
      cyan: "#00f5ff",
      magenta: "#c24dff",
      hotpink: "#ff3d9a",
      green: "#39ff14",
      gray: "#b8c4d6",
    },
    paddle: "#00f5ff",
    ball: "#f5ff00",
    hudText: "#e8faff",
    glow: 8,
  },
  retro: {
    background: "#030803",
    useSprites: false,
    blocks: {
      red: "#ffb000",
      yellow: "#ffe680",
      cyan: "#d4ffd4",
      magenta: "#7dff7d",
      hotpink: "#c47f00",
      green: "#33d433",
      gray: "#2f9e2f",
    },
    paddle: "#7dff7d",
    ball: "#d4ffd4",
    hudText: "#7dff7d",
    glow: 0,
  },
};
