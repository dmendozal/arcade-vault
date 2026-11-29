import type { SkinId } from "../skins";

export interface FroggerPalette {
  road: string;
  roadMark: string;
  river: string;
  safe: string;
  goalRow: string;
  goalBay: string;
  goalBorder: string;
  carColors: readonly string[];
  truckBody: string;
  truckCab: string;
  wheel: string;
  log: string;
  logGrain: string;
  turtle: string;
  turtleScale: string;
  turtleSubmerged: string;
  frog: string;
  frogLeg: string;
  eyeWhite: string;
  eyePupil: string;
  hudText: string;
  hudStrip: string;
  timeOk: string;
  timeWarn: string;
  timeDanger: string;
  /** shadowBlur (px) de vehículos, troncos, tortugas y rana; 0 = sin glow. */
  glow: number;
}

const CLASSIC: FroggerPalette = {
  road: "#101018",
  roadMark: "rgba(255,255,255,0.22)",
  river: "#0b2f55",
  safe: "#14502a",
  goalRow: "#0c2f1a",
  goalBay: "#4fd26a",
  goalBorder: "#ffd54f",
  carColors: ["#e53935", "#fdd835", "#1e88e5", "#ec407a"],
  truckBody: "#90a4ae",
  truckCab: "#cfd8dc",
  wheel: "#0a0a0f",
  log: "#8d5a2b",
  logGrain: "#6b4220",
  turtle: "#2fa34a",
  turtleScale: "#1d7a35",
  turtleSubmerged: "rgba(47,163,74,0.35)",
  frog: "#39ff6a",
  frogLeg: "#22c74c",
  eyeWhite: "#ffffff",
  eyePupil: "#0a0a0f",
  hudText: "#ffffff",
  hudStrip: "rgba(0,0,0,0.55)",
  timeOk: "#39ff6a",
  timeWarn: "#ffd54f",
  timeDanger: "#ff3d3d",
  glow: 0,
};

const NEON: FroggerPalette = {
  road: "#07070d",
  roadMark: "rgba(0,229,255,0.40)",
  river: "#06122e",
  safe: "#12102e",
  goalRow: "#0a0a14",
  goalBay: "#0f8a5f",
  goalBorder: "#ffe600",
  carColors: ["#ff2bd6", "#ffe600", "#00e5ff", "#ff7a1a"],
  truckBody: "#b388ff",
  truckCab: "#e6f7ff",
  wheel: "#07070d",
  log: "#c2571a",
  logGrain: "#7a3208",
  turtle: "#0b8294",
  turtleScale: "#05505c",
  turtleSubmerged: "rgba(18,196,220,0.8)",
  frog: "#b8ff1f",
  frogLeg: "#b0f51c",
  eyeWhite: "#ffffff",
  eyePupil: "#07070d",
  hudText: "#ffffff",
  hudStrip: "rgba(0,0,0,0.55)",
  timeOk: "#39ff6a",
  timeWarn: "#ffe600",
  timeDanger: "#ff4d6d",
  glow: 8,
};

const RETRO: FroggerPalette = {
  road: "#050a05",
  roadMark: "rgba(200,255,200,0.40)",
  river: "#0a1f2a",
  safe: "#14301a",
  goalRow: "#050a05",
  goalBay: "#2a7f36",
  goalBorder: "#c8ffc8",
  carColors: ["#e8ffe8", "#6bdc6b", "#ffd23f", "#3fb8ff"],
  truckBody: "#4fae4f",
  truckCab: "#d8ffd8",
  wheel: "#050a05",
  log: "#a8631a",
  logGrain: "#6e3f0e",
  turtle: "#1b7f60",
  turtleScale: "#0f4d3a",
  turtleSubmerged: "rgba(63,224,176,0.6)",
  frog: "#ffe14d",
  frogLeg: "#f5d63f",
  eyeWhite: "#ffffff",
  eyePupil: "#050a05",
  hudText: "#c8ffc8",
  hudStrip: "rgba(0,0,0,0.55)",
  timeOk: "#6bdc6b",
  timeWarn: "#ffd23f",
  timeDanger: "#ff5a4d",
  glow: 0,
};

export const FROGGER_SKINS: Record<SkinId, FroggerPalette> = {
  classic: CLASSIC,
  neon: NEON,
  retro: RETRO,
};
