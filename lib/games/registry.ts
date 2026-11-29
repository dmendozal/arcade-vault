import {
  createElement as h,
  type ComponentType,
  type ReactNode,
  type Ref,
} from "react";
import { ArkanoidCanvas } from "@/components/arkanoid-canvas";
import { AsteroidsCanvas } from "@/components/asteroids-canvas";
import { SnakeCanvas } from "@/components/snake-canvas";
import { TetrisCanvas } from "@/components/tetris-canvas";
import type { SkinId } from "@/lib/games/skins";

// Solo se importa desde Client Components (components/game-player.tsx).

export interface GameCanvasHandle {
  pause(): void;
  resume(): void;
  restart(): void;
  endGame(): void;
}

export interface GameCanvasProps {
  ref?: Ref<GameCanvasHandle>;
  skin?: SkinId;
  onScore?: (score: number) => void;
  onLives?: (lives: number) => void;
  onLevel?: (level: number) => void;
  onGameOver?: (finalScore: number) => void;
}

export interface RegisteredGame {
  Canvas: ComponentType<GameCanvasProps>;
  hasLives: boolean; // false → el HUD muestra "—" en Vidas
  controls: ReactNode; // nota de controles bajo el CRT
  skins: readonly SkinId[]; // skins soportadas (vacío = aún sin skins)
}

const key = (label: string) => h("kbd", null, label);

// Cada item es la lista de hijos de un <span>; se pasan como varargs para que no
// requieran `key`.
const controlsNote = (...items: ReactNode[][]) =>
  h(
    "p",
    { className: "controls-note" },
    ...items.map((item, i) => h("span", { key: i }, ...item)),
  );

export const GAME_REGISTRY: Record<string, RegisteredGame> = {
  asteroids: {
    Canvas: AsteroidsCanvas,
    hasLives: true,
    skins: ["classic", "neon", "retro"],
    controls: controlsNote(
      [key("←"), " ", key("→"), " girar"],
      [key("↑"), " propulsar"],
      [key("Espacio"), " disparar"],
    ),
  },
  tetris: {
    Canvas: TetrisCanvas,
    hasLives: false,
    skins: [],
    controls: controlsNote(
      [key("←"), " ", key("→"), " mover"],
      [key("↑"), " o ", key("X"), " rotar"],
      [key("↓"), " bajar"],
      [key("Espacio"), " caída rápida"],
    ),
  },
  arkanoid: {
    Canvas: ArkanoidCanvas,
    hasLives: true,
    skins: ["classic", "neon", "retro"],
    controls: controlsNote(
      [key("←"), " ", key("→"), " mover"],
      ["o el ", "ratón"],
    ),
  },
  serpentina: {
    Canvas: SnakeCanvas,
    hasLives: false,
    skins: ["classic", "neon", "retro"],
    controls: controlsNote(
      [key("←"), " ", key("↑"), " ", key("→"), " ", key("↓"), " mover"],
      ["o ", key("W"), " ", key("A"), " ", key("S"), " ", key("D")],
    ),
  },
};
