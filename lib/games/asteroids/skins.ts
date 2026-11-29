import type { SkinId } from "../skins";

export interface AsteroidsPalette {
  background: string;
  ship: string;
  shipFlame: string;
  asteroid: string;
  bullet: string;
  /** "r,g,b" — el alpha se aplica según la vida de la partícula. */
  particleRgb: string;
  powerUp: string;
  hudText: string;
  hudPowerUp: string;
  lifeIcon: string;
  /** shadowBlur en px; 0 = sin glow. */
  glow: number;
}

export const ASTEROIDS_SKINS: Record<SkinId, AsteroidsPalette> = {
  classic: {
    background: "#000",
    ship: "#fff",
    shipFlame: "rgba(255, 130, 0, 0.85)",
    asteroid: "#fff",
    bullet: "#fff",
    particleRgb: "255,255,255",
    powerUp: "#0ff",
    hudText: "#fff",
    hudPowerUp: "#0ff",
    lifeIcon: "#fff",
    glow: 0,
  },
  neon: {
    background: "#05050d",
    ship: "#00f5ff",
    shipFlame: "#ff8a00",
    asteroid: "#ff3d9a",
    bullet: "#f5ff00",
    particleRgb: "255,61,154",
    powerUp: "#39ff14",
    hudText: "#e8faff",
    hudPowerUp: "#39ff14",
    lifeIcon: "#00f5ff",
    glow: 8,
  },
  retro: {
    background: "#030803",
    ship: "#7dff7d",
    shipFlame: "#ffb000",
    asteroid: "#33d433",
    bullet: "#d4ffd4",
    particleRgb: "51,212,51",
    powerUp: "#ffb000",
    hudText: "#7dff7d",
    hudPowerUp: "#ffb000",
    lifeIcon: "#7dff7d",
    glow: 0,
  },
};
