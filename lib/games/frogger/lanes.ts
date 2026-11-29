import {
  COLS,
  TURTLE_SUBMERGED_MS,
  TURTLE_VISIBLE_MS,
  speedMultiplier,
} from "./constants";
import type { Entity, EntityType, Lane } from "./types";

interface LaneDef {
  row: number;
  dir: 1 | -1;
  speed: number; // px por frame de 16 ms a nivel 1
  type: EntityType;
  widths: number[]; // una entrada por entidad
  gap: number; // hueco mínimo en celdas entre entidades
}

// Carretera: velocidades 1.5–4, sentidos alternos.
const ROAD: LaneDef[] = [
  { row: 12, dir: 1, speed: 2.0, type: "car", widths: [1, 1, 1], gap: 4 },
  { row: 11, dir: -1, speed: 2.5, type: "truck", widths: [2, 2, 2], gap: 4 },
  { row: 10, dir: 1, speed: 1.5, type: "truck", widths: [3, 3, 3], gap: 4 },
  { row: 9, dir: -1, speed: 3.0, type: "car", widths: [1, 1, 1], gap: 4 },
  { row: 8, dir: 1, speed: 4.0, type: "car", widths: [1, 1, 1], gap: 6 },
];

// Río: velocidades 1–3, troncos de 2–4, tortugas en grupos de 2–3.
const RIVER: LaneDef[] = [
  { row: 6, dir: -1, speed: 1.5, type: "turtle", widths: [2, 2, 2, 2], gap: 3 },
  { row: 5, dir: 1, speed: 1.2, type: "log", widths: [3, 3, 3], gap: 4 },
  { row: 4, dir: 1, speed: 2.5, type: "log", widths: [4, 4, 4], gap: 3 },
  { row: 3, dir: -1, speed: 1.5, type: "turtle", widths: [3, 3, 3], gap: 3 },
  { row: 2, dir: 1, speed: 2.0, type: "log", widths: [2, 2, 2, 2], gap: 3 },
  { row: 1, dir: -1, speed: 2.5, type: "log", widths: [3, 3, 3], gap: 4 },
];

const CYCLE_MS = TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS;

function buildLane(def: LaneDef, level: number): Lane {
  const widthSum = def.widths.reduce((a, b) => a + b, 0);
  const maxWidth = Math.max(...def.widths);
  // El bucle debe cubrir el ancho visible más la entidad más larga para que no
  // aparezcan ni desaparezcan entidades a la vista al envolver.
  const minSpan = COLS + maxWidth;
  const gap = Math.max(def.gap, (minSpan - widthSum) / def.widths.length);
  const span = widthSum + gap * def.widths.length;

  const entities: Entity[] = [];
  let col = 0;
  def.widths.forEach((width, i) => {
    const entity: Entity = { col, width, type: def.type };
    if (def.type === "turtle") {
      entity.submerged = false;
      entity.phaseMs = (i * CYCLE_MS) / def.widths.length;
    }
    entities.push(entity);
    col += width + gap;
  });

  return {
    row: def.row,
    dir: def.dir,
    speed: def.speed * speedMultiplier(level),
    span,
    entities,
  };
}

export function buildLanes(level: number): Lane[] {
  return [...RIVER, ...ROAD].map((def) => buildLane(def, level));
}
