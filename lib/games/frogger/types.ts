export type Direction = "up" | "down" | "left" | "right";

export type EntityType = "car" | "truck" | "log" | "turtle";

export interface Entity {
  col: number; // posición horizontal en celdas (fraccionaria al moverse)
  width: number; // en celdas
  type: EntityType;
  submerged?: boolean; // solo tortugas
  phaseMs?: number; // solo tortugas: desfase dentro del ciclo de inmersión
}

export interface Lane {
  row: number;
  speed: number; // px por frame de 16 ms, ya escalada por nivel
  dir: 1 | -1;
  span: number; // longitud del bucle en celdas; el motor envuelve con `col ± span`
  entities: Entity[];
}

export interface Frog {
  col: number;
  row: number;
  animating: boolean;
  animT: number; // ms transcurridos del salto
  targetCol: number;
  targetRow: number;
}
