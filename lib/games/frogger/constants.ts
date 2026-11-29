// Cuadrícula: 16 columnas × 14 filas de 40 px. La fila 0 es la de arriba.
export const COLS = 16;
export const ROWS = 14;
export const CELL = 40;
export const WORLD_WIDTH = COLS * CELL; // 640
export const WORLD_HEIGHT = ROWS * CELL; // 560

// Zonas (índice de fila)
export const ROW_GOALS = 0;
export const ROW_RIVER_TOP = 1;
export const ROW_RIVER_BOT = 6;
export const ROW_SAFE_MID = 7;
export const ROW_ROAD_TOP = 8;
export const ROW_ROAD_BOT = 12;
export const ROW_START = 13;

// Loop: tope de dt por frame (ms) para no dar saltos tras una pestaña en segundo plano.
export const MAX_DT = 50;

// Rana
export const START_COL = 8;
export const JUMP_MS = 120;
export const LIVES = 3;

// Bocas destino: 5 bocas de 2 columnas (cols 1-2, 4-5, 7-8, 10-11, 13-14).
export const GOAL_COUNT = 5;
export const GOAL_WIDTH = 2;
export const GOAL_STARTS: readonly number[] = [1, 4, 7, 10, 13];

// Tortugas: ciclo de inmersión por grupo.
export const TURTLE_VISIBLE_MS = 3000;
export const TURTLE_SUBMERGED_MS = 1500;

// Velocidades base en px por frame de 16 ms; cada nivel suma un 15 %.
export const LEVEL_SPEED_FACTOR = 0.15;

// Puntuación
export const POINTS_STEP = 10; // por fila nueva hacia arriba en la ronda
export const POINTS_GOAL = 50;
export const POINTS_ROUND = 200;
export const POINTS_TIME_BONUS = 10; // × segundos restantes al ocupar una boca

// Temporizador de ronda: 15 s hasta el nivel 2; desde el 3 baja 1 s por nivel, mínimo 8 s.
export const ROUND_TIME_BASE_S = 15;
export const ROUND_TIME_MIN_S = 8;
export const ROUND_TIME_REDUCTION_FROM_LEVEL = 3;

export function roundTimeSeconds(level: number): number {
  const reduction = Math.max(0, level - ROUND_TIME_REDUCTION_FROM_LEVEL + 1);
  return Math.max(ROUND_TIME_MIN_S, ROUND_TIME_BASE_S - reduction);
}

export function speedMultiplier(level: number): number {
  return 1 + (level - 1) * LEVEL_SPEED_FACTOR;
}
