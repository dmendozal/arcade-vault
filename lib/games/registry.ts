import {
  createElement as h,
  type ComponentType,
  type ReactNode,
  type Ref,
} from "react";
import { ArkanoidCanvas } from "@/components/arkanoid-canvas";
import { AsteroidsCanvas } from "@/components/asteroids-canvas";
import { FroggerCanvas } from "@/components/frogger-canvas";
import { SnakeCanvas } from "@/components/snake-canvas";
import { TetrisCanvas } from "@/components/tetris-canvas";
import type { SkinId } from "@/lib/games/skins";
import type { TouchButton, TouchLayout, TouchMode } from "@/lib/games/touch";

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
  touch: TouchLayout; // gamepad en pantalla (solo se muestra con puntero táctil)
}

const key = (label: string) => h("kbd", null, label);

// Botones del gamepad estándar. Los eventos llevan `key` y `code` porque Asteroids
// y Tetris leen `code`, y Arkanoid y Snake leen `key`.
type Arrow = "Up" | "Down" | "Left" | "Right";
const ARROW_LABELS: Record<Arrow, { label: string; ariaLabel: string }> = {
  Up: { label: "▲", ariaLabel: "Arriba" },
  Down: { label: "▼", ariaLabel: "Abajo" },
  Left: { label: "◀", ariaLabel: "Izquierda" },
  Right: { label: "▶", ariaLabel: "Derecha" },
};

const arrow = (dir: Arrow, mode: TouchMode, ariaLabel?: string): TouchButton => ({
  id: dir.toLowerCase(),
  label: ARROW_LABELS[dir].label,
  ariaLabel: ariaLabel ?? ARROW_LABELS[dir].ariaLabel,
  input: { key: `Arrow${dir}`, code: `Arrow${dir}` },
  mode,
});

const SPACE = { key: " ", code: "Space" };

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
    touch: {
      dpad: {
        left: arrow("Left", "hold", "Girar a la izquierda"),
        right: arrow("Right", "hold", "Girar a la derecha"),
        up: arrow("Up", "hold", "Propulsar"),
      },
      actions: {
        a: { id: "fire", label: "FUEGO", ariaLabel: "Disparar", input: SPACE, mode: "hold" },
      },
    },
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
    touch: {
      dpad: {
        left: arrow("Left", "repeat", "Mover a la izquierda"),
        right: arrow("Right", "repeat", "Mover a la derecha"),
        down: arrow("Down", "repeat", "Bajar"),
      },
      actions: {
        a: {
          id: "rotate",
          label: "ROTAR",
          ariaLabel: "Rotar pieza",
          input: { key: "ArrowUp", code: "ArrowUp" },
          mode: "tap",
        },
        b: { id: "drop", label: "CAÍDA", ariaLabel: "Caída rápida", input: SPACE, mode: "tap" },
      },
    },
  },
  arkanoid: {
    Canvas: ArkanoidCanvas,
    hasLives: true,
    skins: ["classic", "neon", "retro"],
    controls: controlsNote(
      [key("←"), " ", key("→"), " mover"],
      ["o el ", "ratón"],
    ),
    touch: {
      dpad: {
        left: arrow("Left", "hold", "Mover la pala a la izquierda"),
        right: arrow("Right", "hold", "Mover la pala a la derecha"),
      },
      actions: {},
    },
  },
  frogger: {
    Canvas: FroggerCanvas,
    hasLives: true,
    skins: ["classic", "neon", "retro"],
    controls: controlsNote(
      [key("←"), " ", key("↑"), " ", key("→"), " ", key("↓"), " saltar"],
      ["o ", key("W"), " ", key("A"), " ", key("S"), " ", key("D")],
    ),
    touch: {
      dpad: {
        up: arrow("Up", "tap", "Saltar hacia arriba"),
        left: arrow("Left", "tap", "Saltar a la izquierda"),
        right: arrow("Right", "tap", "Saltar a la derecha"),
        down: arrow("Down", "tap", "Saltar hacia abajo"),
      },
      actions: {},
    },
  },
  serpentina: {
    Canvas: SnakeCanvas,
    hasLives: false,
    skins: ["classic", "neon", "retro"],
    controls: controlsNote(
      [key("←"), " ", key("↑"), " ", key("→"), " ", key("↓"), " mover"],
      ["o ", key("W"), " ", key("A"), " ", key("S"), " ", key("D")],
    ),
    touch: {
      dpad: {
        up: arrow("Up", "tap"),
        left: arrow("Left", "tap"),
        right: arrow("Right", "tap"),
        down: arrow("Down", "tap"),
      },
      actions: {},
    },
  },
};
