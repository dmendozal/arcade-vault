import {
  COLS,
  GOAL_COUNT,
  GOAL_STARTS,
  GOAL_WIDTH,
  ROW_RIVER_BOT,
  ROW_RIVER_TOP,
  ROW_ROAD_BOT,
  ROW_ROAD_TOP,
} from "./constants";
import type { Entity, Frog, Lane } from "./types";

// El cuerpo de la rana (28 px) ocupa el 70 % central de su celda.
const FROG_MARGIN = 0.15;

export const isRoadRow = (row: number) => row >= ROW_ROAD_TOP && row <= ROW_ROAD_BOT;
export const isRiverRow = (row: number) => row >= ROW_RIVER_TOP && row <= ROW_RIVER_BOT;

const laneAt = (lanes: Lane[], row: number): Lane | undefined =>
  lanes.find((l) => l.row === row);

/** ¿Un vehículo del carril de la rana solapa su cuerpo? */
export function checkRoadCollision(frog: Frog, lanes: Lane[]): boolean {
  if (!isRoadRow(frog.row)) return false;
  const lane = laneAt(lanes, frog.row);
  if (!lane) return false;
  const left = frog.col + FROG_MARGIN;
  const right = frog.col + 1 - FROG_MARGIN;
  return lane.entities.some((e) => e.col < right && e.col + e.width > left);
}

/** Entidad del río que sostiene a la rana (por su centro), o null. */
export function getSupport(frog: Frog, lanes: Lane[]): Entity | null {
  if (!isRiverRow(frog.row)) return null;
  const lane = laneAt(lanes, frog.row);
  if (!lane) return null;
  const center = frog.col + 0.5;
  const support = lane.entities.find((e) => center >= e.col && center < e.col + e.width);
  if (!support || (support.type === "turtle" && support.submerged)) return null;
  return support;
}

/** Índice de la boca destino bajo la rana (por su centro), o -1 si no hay ninguna. */
export function findGoalBay(frog: Frog): number {
  const center = frog.col + 0.5;
  for (let i = 0; i < GOAL_COUNT; i++) {
    if (center >= GOAL_STARTS[i] && center < GOAL_STARTS[i] + GOAL_WIDTH) return i;
  }
  return -1;
}

/** ¿El centro de la rana quedó fuera de los bordes laterales? */
export const isOutsideSides = (frog: Frog) => frog.col + 0.5 < 0 || frog.col + 0.5 >= COLS;
