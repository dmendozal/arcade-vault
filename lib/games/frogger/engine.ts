import {
  CELL,
  COLS,
  GOAL_COUNT,
  GOAL_STARTS,
  GOAL_WIDTH,
  JUMP_MS,
  LIVES,
  MAX_DT,
  ROW_GOALS,
  ROW_RIVER_BOT,
  ROW_RIVER_TOP,
  ROW_ROAD_BOT,
  ROW_ROAD_TOP,
  ROW_SAFE_MID,
  ROW_START,
  ROWS,
  START_COL,
  TURTLE_SUBMERGED_MS,
  TURTLE_VISIBLE_MS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  POINTS_GOAL,
  POINTS_ROUND,
  POINTS_STEP,
  POINTS_TIME_BONUS,
  roundTimeSeconds,
} from "./constants";
import {
  checkRoadCollision,
  findGoalBay,
  getSupport,
  isOutsideSides,
  isRiverRow,
} from "./collisions";
import { buildLanes } from "./lanes";
import { FROGGER_SKINS, type FroggerPalette } from "./skins";
import type { Direction, Entity, Frog, Lane } from "./types";
import { DEFAULT_SKIN, type SkinId } from "../skins";

export { WORLD_HEIGHT, WORLD_WIDTH };

export interface FroggerCallbacks {
  onScore?: (score: number) => void;
  onLives?: (lives: number) => void;
  onLevel?: (level: number) => void;
  onGameOver?: (finalScore: number) => void;
}

export interface FroggerEngine {
  start(): void; // arranca el loop requestAnimationFrame y escucha teclado
  pause(): void; // congela update; el último frame sigue visible
  resume(): void; // reinicia la referencia de tiempo
  restart(): void; // 3 vidas, puntaje 0, nivel 1
  endGame(): void; // fuerza gameover con el puntaje actual
  setSkin(skin: SkinId): void; // cambia la paleta en caliente
  destroy(): void; // cancela rAF y quita listeners (idempotente)
}

type GameState = "playing" | "gameover";

const KEY_DIRECTIONS: Record<string, Direction> = {
  arrowup: "up",
  w: "up",
  arrowdown: "down",
  s: "down",
  arrowleft: "left",
  a: "left",
  arrowright: "right",
  d: "right",
};

const DIR_DELTA: Record<Direction, { dc: number; dr: number }> = {
  up: { dc: 0, dr: -1 },
  down: { dc: 0, dr: 1 },
  left: { dc: -1, dr: 0 },
  right: { dc: 1, dr: 0 },
};

const CYCLE_MS = TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS;
const HUD_BAR_H = 4; // barra de tiempo en el borde superior de la fila 0
const HUD_STRIP_H = 18; // franja de texto del HUD; las bocas van debajo
const HUD_FONT = '10px "Press Start 2P", monospace';

export function createFroggerEngine(
  canvas: HTMLCanvasElement,
  callbacks: FroggerCallbacks = {},
  options: { skin?: SkinId } = {},
): FroggerEngine {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado (encapsulado en el cierre) ───────────────────────────────────────
  let pal: FroggerPalette = FROGGER_SKINS[options.skin ?? DEFAULT_SKIN];
  let lanes: Lane[] = [];
  let frog: Frog = newFrog();
  let facing: Direction = "up";
  let pendingDir: Direction | null = null;
  let goals: boolean[] = Array(GOAL_COUNT).fill(false);
  let bestRow = ROW_START; // fila más alta alcanzada en la ronda (puntos por avance)
  let lives = LIVES;
  let score = 0;
  let level = 1;
  let timeLeft = 0; // segundos
  let timeMax = 0;
  let clock = 0; // ms acumulados; fase de las tortugas
  let gameState: GameState = "playing";

  let running = false;
  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;

  // ── Utilidades ──────────────────────────────────────────────────────────────
  function newFrog(): Frog {
    return {
      col: START_COL,
      row: ROW_START,
      animating: false,
      animT: 0,
      targetCol: START_COL,
      targetRow: ROW_START,
    };
  }

  const isPlaying = () => running && !paused && gameState === "playing";

  const resetTimer = () => {
    timeMax = roundTimeSeconds(level);
    timeLeft = timeMax;
  };

  const updateTurtlePhase = () => {
    for (const lane of lanes) {
      for (const e of lane.entities) {
        if (e.type !== "turtle") continue;
        e.submerged = (clock + (e.phaseMs ?? 0)) % CYCLE_MS >= TURTLE_VISIBLE_MS;
      }
    }
  };

  // ── Lógica ──────────────────────────────────────────────────────────────────
  const initGame = () => {
    lives = LIVES;
    score = 0;
    level = 1;
    clock = 0;
    lanes = buildLanes(level);
    updateTurtlePhase();
    frog = newFrog();
    facing = "up";
    pendingDir = null;
    goals = Array(GOAL_COUNT).fill(false);
    bestRow = ROW_START;
    resetTimer();
    gameState = "playing";
    callbacks.onScore?.(0);
    callbacks.onLives?.(lives);
    callbacks.onLevel?.(1);
  };

  const finish = () => {
    gameState = "gameover";
    pendingDir = null;
    callbacks.onLives?.(0);
    callbacks.onGameOver?.(score);
  };

  const addScore = (points: number) => {
    if (points <= 0) return;
    score += points;
    callbacks.onScore?.(score);
  };

  const respawnFrog = () => {
    frog = newFrog();
    facing = "up";
    pendingDir = null;
    resetTimer();
  };

  // Ronda completa: +200, sube de nivel, vacía las bocas y reconstruye los carriles.
  const completeRound = () => {
    addScore(POINTS_ROUND);
    level++;
    callbacks.onLevel?.(level);
    goals = Array(GOAL_COUNT).fill(false);
    bestRow = ROW_START;
    lanes = buildLanes(level);
    updateTurtlePhase();
    respawnFrog(); // también reinicia el temporizador con el tiempo del nuevo nivel
  };

  // Muerte: resta una vida y reaparece; sin vidas termina la partida.
  const killFrog = () => {
    lives--;
    if (lives <= 0) {
      lives = 0;
      finish(); // notifica onLives(0) y después onGameOver(score)
      return;
    }
    callbacks.onLives?.(lives);
    respawnFrog();
  };

  // Celda de destino tras un salto: puntos por avance, meta o muerte en el río.
  const resolveLanding = () => {
    if (frog.row < bestRow) {
      addScore((bestRow - frog.row) * POINTS_STEP);
      bestRow = frog.row;
    }

    if (frog.row === ROW_GOALS) {
      const bay = findGoalBay(frog);
      if (bay === -1 || goals[bay]) {
        killFrog();
        return;
      }
      goals[bay] = true;
      addScore(POINTS_GOAL + Math.floor(timeLeft) * POINTS_TIME_BONUS);
      if (goals.every(Boolean)) completeRound();
      else respawnFrog();
      return;
    }

    // Fuera del río la rana vuelve a la cuadrícula.
    if (!isRiverRow(frog.row)) frog.col = Math.round(frog.col);
  };

  const moveEntities = (dt: number) => {
    for (const lane of lanes) {
      const delta = (lane.speed * lane.dir * (dt / 16)) / CELL;
      for (const e of lane.entities) {
        e.col += delta;
        // Envuelve por `span` para conservar los huecos del carril.
        if (lane.dir === 1 && e.col >= COLS) e.col -= lane.span;
        else if (lane.dir === -1 && e.col + e.width <= 0) e.col += lane.span;
      }
    }
  };

  const startJump = (dir: Direction) => {
    const { dc, dr } = DIR_DELTA[dir];
    const targetCol = frog.col + dc;
    const targetRow = frog.row + dr;
    facing = dir;
    // No se sale por los bordes laterales ni por arriba/abajo del mapa.
    // (en el río `col` es fraccionaria; el tope es la última columna completa).
    if (targetCol < 0 || targetCol > COLS - 1 || targetRow < 0 || targetRow >= ROWS) {
      return;
    }
    frog.animating = true;
    frog.animT = 0;
    frog.targetCol = targetCol;
    frog.targetRow = targetRow;
  };

  const update = (dt: number) => {
    // En el río la rana viaja con lo que la sostiene: se mide antes de mover.
    const carrier = isRiverRow(frog.row) ? getSupport(frog, lanes) : null;
    const carryLane = carrier ? lanes.find((l) => l.row === frog.row) : undefined;

    clock += dt;
    moveEntities(dt);
    updateTurtlePhase();

    if (carryLane) {
      const delta = (carryLane.speed * carryLane.dir * (dt / 16)) / CELL;
      frog.col += delta;
      frog.targetCol += delta;
    }

    if (!frog.animating && pendingDir) {
      const dir = pendingDir;
      pendingDir = null;
      startJump(dir);
    }

    if (frog.animating) {
      frog.animT += dt;
      if (frog.animT >= JUMP_MS) {
        frog.col = frog.targetCol;
        frog.row = frog.targetRow;
        frog.animating = false;
        frog.animT = 0;
        resolveLanding();
        if (gameState !== "playing") return;
      }
    }

    // Comprobaciones continuas: el tráfico y el río se mueven aunque la rana no.
    if (checkRoadCollision(frog, lanes)) {
      killFrog();
      return;
    }
    if (isRiverRow(frog.row)) {
      const lost =
        isOutsideSides(frog) || (!frog.animating && getSupport(frog, lanes) === null);
      if (lost) {
        killFrog();
        return;
      }
    }

    timeLeft = Math.max(0, timeLeft - dt / 1000);
    if (timeLeft === 0) killFrog();
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  const px = (cells: number) => cells * CELL;

  const glowOn = (color: string) => {
    if (pal.glow <= 0) return;
    ctx.shadowBlur = pal.glow;
    ctx.shadowColor = color;
  };
  const glowOff = () => {
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
  };

  const drawZones = () => {
    ctx.fillStyle = pal.goalRow;
    ctx.fillRect(0, px(ROW_GOALS), WORLD_WIDTH, CELL);
    ctx.fillStyle = pal.river;
    ctx.fillRect(0, px(ROW_RIVER_TOP), WORLD_WIDTH, px(ROW_RIVER_BOT - ROW_RIVER_TOP + 1));
    ctx.fillStyle = pal.safe;
    ctx.fillRect(0, px(ROW_SAFE_MID), WORLD_WIDTH, CELL);
    ctx.fillStyle = pal.road;
    ctx.fillRect(0, px(ROW_ROAD_TOP), WORLD_WIDTH, px(ROW_ROAD_BOT - ROW_ROAD_TOP + 1));
    ctx.fillStyle = pal.safe;
    ctx.fillRect(0, px(ROW_START), WORLD_WIDTH, CELL);

    // Líneas discontinuas entre carriles de carretera.
    ctx.fillStyle = pal.roadMark;
    for (let row = ROW_ROAD_TOP + 1; row <= ROW_ROAD_BOT; row++) {
      for (let x = 0; x < WORLD_WIDTH; x += 48) ctx.fillRect(x, px(row) - 1, 24, 2);
    }
  };

  const drawGoals = () => {
    GOAL_STARTS.forEach((startCol, i) => {
      const x = px(startCol);
      const y = HUD_STRIP_H;
      const w = px(GOAL_WIDTH);
      const h = CELL - HUD_STRIP_H;
      ctx.fillStyle = pal.goalBay;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = pal.goalBorder;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      if (goals[i]) drawFrogShape(x + w / 2, y + h / 2, 0.6, "down");
    });
  };

  const entityColor = (lane: Lane, index: number) =>
    pal.carColors[(lane.row + index) % pal.carColors.length];

  const drawVehicle = (lane: Lane, e: Entity, index: number) => {
    const x = px(e.col) + 2;
    const y = px(lane.row) + 6;
    const w = px(e.width) - 4;
    const h = CELL - 12;
    glowOn(e.type === "car" ? entityColor(lane, index) : pal.truckBody);
    if (e.type === "car") {
      ctx.fillStyle = entityColor(lane, index);
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = pal.truckCab;
      const winW = Math.max(4, w * 0.3);
      ctx.fillRect(lane.dir === 1 ? x + w - winW - 3 : x + 3, y + 3, winW, h - 6);
    } else {
      const cabW = CELL - 8;
      ctx.fillStyle = pal.truckBody;
      ctx.fillRect(lane.dir === 1 ? x : x + cabW, y, w - cabW, h);
      ctx.fillStyle = pal.truckCab;
      ctx.fillRect(lane.dir === 1 ? x + w - cabW : x, y, cabW, h);
    }
    glowOff();
    ctx.fillStyle = pal.wheel;
    const wheelXs = e.type === "car" ? [x + 5, x + w - 5] : [x + 6, x + w / 2, x + w - 6];
    for (const wx of wheelXs) {
      ctx.beginPath();
      ctx.arc(wx, y, 3.5, 0, Math.PI * 2);
      ctx.arc(wx, y + h, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawLog = (lane: Lane, e: Entity) => {
    const x = px(e.col) + 1;
    const y = px(lane.row) + 6;
    const w = px(e.width) - 2;
    const h = CELL - 12;
    glowOn(pal.log);
    ctx.fillStyle = pal.log;
    ctx.fillRect(x, y, w, h);
    glowOff();
    ctx.fillStyle = pal.logGrain;
    for (let gx = x + 10; gx < x + w - 4; gx += 14) ctx.fillRect(gx, y + 4, 2, h - 8);
  };

  const drawTurtles = (lane: Lane, e: Entity) => {
    for (let i = 0; i < e.width; i++) {
      const cx = px(e.col + i) + CELL / 2;
      const cy = px(lane.row) + CELL / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, CELL / 2 - 5, 0, Math.PI * 2);
      glowOn(e.submerged ? pal.turtleSubmerged : pal.turtle);
      if (e.submerged) {
        ctx.strokeStyle = pal.turtleSubmerged;
        ctx.lineWidth = 2;
        ctx.stroke();
        glowOff();
      } else {
        ctx.fillStyle = pal.turtle;
        ctx.fill();
        glowOff();
        ctx.strokeStyle = pal.turtleScale;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  };

  const drawEntities = () => {
    for (const lane of lanes) {
      lane.entities.forEach((e, i) => {
        if (e.type === "log") drawLog(lane, e);
        else if (e.type === "turtle") drawTurtles(lane, e);
        else drawVehicle(lane, e, i);
      });
    }
  };

  const FACING_ANGLE: Record<Direction, number> = {
    up: 0,
    right: Math.PI / 2,
    down: Math.PI,
    left: -Math.PI / 2,
  };

  // Rana mirando hacia arriba en su espacio local; `jump` (0–1) extiende las patas.
  const drawFrogShape = (cx: number, cy: number, scale: number, dir: Direction, jump = 0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(FACING_ANGLE[dir]);
    ctx.scale(scale, scale);
    const spread = 4 + jump * 6;
    ctx.fillStyle = pal.frogLeg;
    for (const side of [-1, 1]) {
      ctx.fillRect(side * (12 + spread / 2) - 4, -11 - spread / 2, 8, 6);
      ctx.fillRect(side * (12 + spread / 2) - 4, 6 + spread / 2, 8, 6);
    }
    glowOn(pal.frog);
    ctx.fillStyle = pal.frog;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2); // cuerpo de 28×24 px, como pide el spec
    ctx.fill();
    glowOff();
    for (const side of [-1, 1]) {
      ctx.fillStyle = pal.eyeWhite;
      ctx.beginPath();
      ctx.arc(side * 6, -9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.eyePupil;
      ctx.beginPath();
      ctx.arc(side * 6, -10, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawFrog = () => {
    const t = frog.animating ? Math.min(1, frog.animT / JUMP_MS) : 0;
    const col = frog.col + (frog.targetCol - frog.col) * t;
    const row = frog.row + (frog.targetRow - frog.row) * t;
    const jump = frog.animating ? Math.sin(t * Math.PI) : 0;
    drawFrogShape(px(col) + CELL / 2, px(row) + CELL / 2, 1 + jump * 0.15, facing, jump);
  };

  const drawHud = () => {
    ctx.fillStyle = pal.hudStrip;
    ctx.fillRect(0, 0, WORLD_WIDTH, HUD_STRIP_H);

    // Barra de tiempo: verde → amarillo → rojo.
    const ratio = timeMax > 0 ? timeLeft / timeMax : 0;
    ctx.fillStyle = ratio > 0.5 ? pal.timeOk : ratio > 0.25 ? pal.timeWarn : pal.timeDanger;
    ctx.fillRect(0, 0, WORLD_WIDTH * ratio, HUD_BAR_H);

    ctx.font = HUD_FONT;
    ctx.fillStyle = pal.hudText;
    ctx.textBaseline = "middle";
    const y = HUD_BAR_H + (HUD_STRIP_H - HUD_BAR_H) / 2 + 1;
    ctx.textAlign = "left";
    ctx.fillText(String(score), 8, y);
    ctx.textAlign = "center";
    ctx.fillText(`NIV ${level}`, WORLD_WIDTH / 2, y);
    for (let i = 0; i < lives; i++) {
      ctx.fillStyle = pal.frog;
      ctx.beginPath();
      ctx.arc(WORLD_WIDTH - 14 - i * 16, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const draw = () => {
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    drawZones();
    drawGoals();
    drawEntities();
    drawFrog();
    drawHud();
  };

  // ── Entrada ─────────────────────────────────────────────────────────────────
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = KEY_DIRECTIONS[e.key.toLowerCase()];
    if (!dir || !isPlaying()) return;
    e.preventDefault();
    if (e.repeat) return; // un salto por pulsación
    pendingDir = dir;
  };

  const onBlur = () => {
    pendingDir = null;
  };

  // ── Loop ────────────────────────────────────────────────────────────────────
  const loop = (ts: number) => {
    if (!running) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;
    if (gameState === "playing") update(dt);
    draw();
    // Con la partida terminada el último frame queda dibujado y el loop se detiene.
    if (gameState !== "playing") {
      rafId = null;
      lastTime = null;
      return;
    }
    rafId = requestAnimationFrame(loop);
  };

  const stopLoop = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    lastTime = null;
  };

  const startLoop = () => {
    stopLoop();
    rafId = requestAnimationFrame(loop);
  };

  // ── API ─────────────────────────────────────────────────────────────────────
  return {
    start() {
      if (running) return;
      running = true;
      paused = false;
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("blur", onBlur);
      initGame();
      draw();
      startLoop();
    },

    pause() {
      if (!running || paused) return;
      paused = true;
      pendingDir = null;
      stopLoop(); // el último frame queda dibujado
    },

    resume() {
      if (!running || !paused) return;
      paused = false;
      if (gameState !== "playing") return;
      startLoop(); // lastTime = null: el primer dt es 0, sin saltos
    },

    restart() {
      if (!running) return;
      paused = false;
      initGame();
      draw();
      startLoop();
    },

    endGame() {
      if (!running || gameState !== "playing") return;
      stopLoop();
      finish();
    },

    setSkin(skin) {
      pal = FROGGER_SKINS[skin];
      draw(); // repinta ya, también si el juego está en pausa
    },

    destroy() {
      running = false;
      paused = false;
      stopLoop();
      pendingDir = null;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", onBlur);
    },
  };
}
