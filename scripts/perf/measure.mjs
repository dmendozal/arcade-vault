// Mide el frame time de los juegos con motor en /games/<id>/play.
// Uso: npm run perf -- [--label baseline|final|<texto>] [--games a,b] [--skins x,y]
//        [--profiles desktop,cpu4x] [--duration 20] [--warmup 2] [--no-report]
// Requiere un build de producción levantado (npm run build && npm start).
import { chromium } from "playwright";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const BASE_URL = (process.env.PERF_URL ?? "http://localhost:3000").replace(/\/$/, "");
const REPORT = resolve(dirname(fileURLToPath(import.meta.url)), "../../references/perf-report.md");

const ALL_GAMES = ["serpentina", "asteroids", "tetris", "arkanoid", "frogger"];
const ALL_SKINS = ["classic", "neon", "retro"];
const ALL_PROFILES = ["desktop", "cpu4x"];

// Teclas simuladas por juego: cada paso es [tecla, ms pulsada]. Se recorren en ciclo.
const KEY_SCRIPTS = {
  serpentina: [["ArrowRight", 120], ["ArrowDown", 120], ["ArrowLeft", 120], ["ArrowUp", 120]],
  asteroids: [["ArrowUp", 400], ["ArrowLeft", 150], ["Space", 100], ["ArrowRight", 150], ["Space", 100]],
  tetris: [["ArrowLeft", 60], ["ArrowUp", 60], ["ArrowRight", 60], ["ArrowDown", 250]],
  arkanoid: [["ArrowLeft", 250], ["Space", 60], ["ArrowRight", 250]],
  frogger: [["ArrowUp", 60], ["ArrowLeft", 60], ["ArrowUp", 60], ["ArrowRight", 60]],
};

const PROFILES = {
  desktop: { viewport: { width: 1280, height: 800 }, cpu: 1 },
  cpu4x: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, cpu: 4 },
};

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const list = (v, all) => (typeof v === "string" ? v.split(",") : all);
const games = list(args.games, ALL_GAMES);
const skins = list(args.skins, ALL_SKINS);
const profiles = list(args.profiles, ALL_PROFILES);
const durationMs = Number(args.duration ?? 20) * 1000;
const warmupMs = Number(args.warmup ?? 2) * 1000;
const label = typeof args.label === "string" ? args.label : "run";

for (const [name, values, valid] of [
  ["games", games, ALL_GAMES],
  ["skins", skins, ALL_SKINS],
  ["profiles", profiles, ALL_PROFILES],
]) {
  const bad = values.filter((v) => !valid.includes(v));
  if (bad.length) {
    console.error(`Valor no válido en --${name}: ${bad.join(", ")} (válidos: ${valid.join(", ")})`);
    process.exit(1);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function percentile(sorted, p) {
  if (sorted.length === 0) return NaN;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

function evaluate(game, skin, profile, deltas) {
  const sorted = [...deltas].sort((a, b) => a - b);
  const over33 = deltas.filter((d) => d > 33).length;
  const p95 = percentile(sorted, 95);
  const over33Pct = deltas.length ? (over33 / deltas.length) * 100 : 0;
  let pass;
  if (skin === "neon") pass = "n/a";
  else if (profile === "desktop") pass = p95 <= 20 && over33Pct < 5;
  else pass = p95 <= 33;
  return {
    game,
    skin,
    profile,
    frames: deltas.length,
    p50: percentile(sorted, 50),
    p95,
    max: sorted.at(-1) ?? NaN,
    over33Pct,
    pass,
  };
}

async function measure(browser, game, skin, profile) {
  const cfg = PROFILES[profile];
  const context = await browser.newContext({
    viewport: cfg.viewport,
    isMobile: cfg.isMobile ?? false,
    hasTouch: cfg.hasTouch ?? false,
  });
  await context.addInitScript(
    ([g, s]) => {
      try {
        localStorage.setItem("av_user", JSON.stringify({ name: "PERF" }));
        localStorage.setItem(`av_skin:${g}`, s);
      } catch {}
    },
    [game, skin],
  );
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  page.on("pageerror", (e) => consoleErrors.push(String(e)));

  if (cfg.cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cfg.cpu });
  }

  await page.goto(`${BASE_URL}/games/${game}/play`, { waitUntil: "load" });
  await page.waitForSelector(".crt-screen canvas", { timeout: 15000 });
  await sleep(warmupMs);

  // Muestreador de rAF en la página. `skip` descarta los siguientes intervalos
  // (p. ej. tras reiniciar la partida con el modal de fin).
  await page.evaluate(() => {
    const state = { deltas: [], last: 0, skip: 0, run: true };
    window.__perf = state;
    const tick = (t) => {
      if (!state.run) return;
      if (state.last) {
        if (state.skip > 0) state.skip--;
        else state.deltas.push(t - state.last);
      }
      state.last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const steps = KEY_SCRIPTS[game];
  const restartBtn = page.getByRole("button", { name: "JUGAR DE NUEVO" });
  const end = Date.now() + durationMs;
  let i = 0;
  let restarts = 0;
  while (Date.now() < end) {
    if (await restartBtn.isVisible()) {
      await restartBtn.click();
      await page.evaluate(() => {
        window.__perf.skip = 3;
      });
      restarts++;
      await sleep(300);
      continue;
    }
    const [key, hold] = steps[i++ % steps.length];
    await page.keyboard.down(key);
    await sleep(hold);
    await page.keyboard.up(key);
    await sleep(40);
  }

  const deltas = await page.evaluate(() => {
    window.__perf.run = false;
    return window.__perf.deltas;
  });
  await context.close();
  return { ...evaluate(game, skin, profile, deltas), restarts, consoleErrors };
}

const fmt = (n) => (Number.isFinite(n) ? n.toFixed(1) : "—");

function renderSection(rows, meta) {
  const head = `## ${meta.label} — ${meta.date}\n\n` +
    `- URL: ${meta.url}\n- Duración: ${meta.duration} s por combinación (+${meta.warmup} s de calentamiento)\n` +
    `- Navegador: ${meta.browser}\n` +
    `- Umbral: \`desktop\` p95 ≤ 20 ms y < 5 % > 33 ms; \`cpu4x\` p95 ≤ 33 ms; \`neon\` fuera de umbral (n/a)\n\n`;
  const table =
    "| Juego | Skin | Perfil | Frames | p50 (ms) | p95 (ms) | Máx (ms) | % > 33 ms | Cumple |\n" +
    "| ----- | ---- | ------ | -----: | -------: | -------: | -------: | --------: | :----: |\n" +
    rows
      .map((r) => {
        const ok = r.pass === "n/a" ? "n/a" : r.pass ? "sí" : "no";
        return `| ${r.game} | ${r.skin} | ${r.profile} | ${r.frames} | ${fmt(r.p50)} | ${fmt(r.p95)} | ${fmt(r.max)} | ${fmt(r.over33Pct)} | ${ok} |`;
      })
      .join("\n");
  return `${head}${table}\n\n`;
}

async function main() {
  try {
    const res = await fetch(BASE_URL, { method: "HEAD" });
    if (!res.ok && res.status >= 500) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    console.error(`No se puede acceder a ${BASE_URL} (${e.message}). Levanta antes: npm run build && npm start`);
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: true });
  const rows = [];
  const total = games.length * skins.length * profiles.length;
  let n = 0;
  try {
    for (const profile of profiles) {
      for (const game of games) {
        for (const skin of skins) {
          n++;
          const r = await measure(browser, game, skin, profile);
          rows.push(r);
          const ok = r.pass === "n/a" ? "n/a" : r.pass ? "OK" : "FALLA";
          console.log(
            `[${n}/${total}] ${game} ${skin} ${profile}: p50 ${fmt(r.p50)} p95 ${fmt(r.p95)} máx ${fmt(r.max)} >33ms ${fmt(r.over33Pct)}% reinicios ${r.restarts} → ${ok}`,
          );
          if (r.consoleErrors.length) console.warn(`  errores de consola: ${r.consoleErrors.slice(0, 3).join(" | ")}`);
        }
      }
    }
  } finally {
    await browser.close();
  }

  if (args["no-report"]) return;
  const meta = {
    label,
    date: new Date().toISOString().slice(0, 16).replace("T", " "),
    url: BASE_URL,
    duration: durationMs / 1000,
    warmup: warmupMs / 1000,
    browser: `Chromium ${browser.version?.() ?? ""}`.trim(),
  };
  mkdirSync(dirname(REPORT), { recursive: true });
  if (!existsSync(REPORT)) {
    writeFileSync(
      REPORT,
      "# Informe de rendimiento de los juegos\n\n" +
        "Generado por `npm run perf` (`scripts/perf/measure.mjs`). Cada ejecución añade una sección fechada. " +
        "El perfil `cpu4x` (móvil 390 × 844, `Emulation.setCPUThrottlingRate` ×4) es solo una aproximación a un móvil real.\n\n",
    );
  }
  appendFileSync(REPORT, renderSection(rows, meta));
  console.log(`Sección "${label}" añadida a references/perf-report.md`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
