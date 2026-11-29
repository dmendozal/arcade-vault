// Tipos y helpers del gamepad táctil. Los motores solo escuchan teclado en
// `window` (Asteroids y Tetris leen `e.code`; Arkanoid y Snake, `e.key`), así que
// el gamepad despacha KeyboardEvent sintéticos con ambos campos.

export interface TouchKey {
  key: string; // KeyboardEvent.key  (lo leen Arkanoid y Snake)
  code: string; // KeyboardEvent.code (lo leen Asteroids y Tetris)
}

export type TouchMode =
  | "tap" // keydown al pulsar y keyup inmediato al soltar
  | "hold" // keydown al pulsar, keyup al soltar (una sola vez)
  | "repeat"; // keydown al pulsar y keydown con repeat: true cada REPEAT_MS tras REPEAT_DELAY_MS

export interface TouchButton {
  id: string; // estable, p. ej. "left", "fire"
  label: string; // texto visible, p. ej. "◀", "FUEGO"
  ariaLabel: string; // en español: "Girar a la izquierda"
  input: TouchKey;
  mode: TouchMode;
}

export type DpadDirection = "up" | "down" | "left" | "right";
export type ActionSlot = "a" | "b";

// Gamepad estándar: todos los juegos comparten el mismo diseño (cruceta a la
// izquierda, botones A y B a la derecha). Cada juego declara solo los botones
// que usa; los demás se muestran atenuados.
export interface TouchLayout {
  dpad: Partial<Record<DpadDirection, TouchButton>>;
  actions: Partial<Record<ActionSlot, TouchButton>>;
}

export const REPEAT_DELAY_MS = 170;
export const REPEAT_MS = 60;

const dispatch = (type: "keydown" | "keyup", input: TouchKey, repeat = false) => {
  window.dispatchEvent(
    new KeyboardEvent(type, {
      key: input.key,
      code: input.code,
      repeat,
      bubbles: true,
      cancelable: true,
    }),
  );
};

export function pressKey(input: TouchKey, repeat = false): void {
  dispatch("keydown", input, repeat);
}

export function releaseKey(input: TouchKey): void {
  dispatch("keyup", input);
}
