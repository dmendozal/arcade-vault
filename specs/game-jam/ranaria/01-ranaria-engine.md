# SPEC 01 — Juego Ranaria jugable (motor e integración)

> **Status:** Borrador  
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 08, SPEC 09
> **Date:** 2026-11-29
> **Objective:** Crear Ranaria, un cruce de carriles contra reloj, como motor TypeScript con canvas e integrarlo activando el mock `ranaria` del catálogo, jugable de principio a fin en `/games/ranaria/play` con el HUD, la pausa y el puntaje guardado en el leaderboard de la plataforma.

---

## Por qué existe este spec

SPEC 05, SPEC 07 y SPEC 08 portaron Asteroids, Tetris y Arkanoid como motores reales; SPEC 09 creó Snake sin juego de referencia y dejó claro el patrón: un juego nuevo es un motor en `lib/games/<id>/`, un componente de canvas delgado y una entrada en `GAME_REGISTRY`. SPEC 06 hizo el catálogo y el ranking genéricos en Supabase.

Este spec es el primero de la game jam con el tema **"Ranaria"**: cruzar carriles de tráfico y de río antes de que se agote el tiempo. No hay juego de referencia en `references/`: las mecánicas son de un juego original en cuadrícula (una rana, un reloj por intento, cuatro nidos de destino), definido por completo aquí, con arte hecho con primitivas de canvas y sin assets ni audio. El tema se nota en la mecánica: el reloj de 30 s por rana convierte el tiempo en puntaje y en amenaza, y los carriles de río obligan a viajar sobre plataformas móviles en lugar de esquivar.

El catálogo ya contiene el mock `ranaria` (ARCADE, `green`, `cover-rana`, `sort_order = 7`, `active = false`). Por decisión del usuario **se reutiliza ese id**: la migración hace `update` (textos y `active = true`) y conserva `id`, categoría, color, cover y `sort_order`, igual que SPEC 09 con `serpentina`. No hay entrada nueva.

Este spec es completo por sí solo: deja un juego que se puede jugar y puntuar. Los specs 02 (`mechanics`) y 03 (`polish`) de esta carpeta lo extienden sin cambiar su base.

## Scope

**In:**

- Motor en `lib/games/ranaria/` (TypeScript sin globals), con estas mecánicas:
  - Canvas 800×600 con cuadrícula de 16 columnas × 12 filas de 50 px. Filas (arriba a abajo): `0` nidos y arbustos, `1`–`5` río (5 carriles), `6` mediana segura, `7`–`10` carretera (4 carriles), `11` salida segura.
  - La rana nace en la fila 11, columna 7 (centro `x = 375`), y salta una celda por pulsación (`←` `↑` `→` `↓` o `W` `A` `S` `D`), con un enfriamiento de `HOP_COOLDOWN_MS = 120` ms entre saltos. Solo cuenta la pulsación nueva (`keydown` sin `repeat`); una pulsación pendiente como máximo.
  - Carretera: coches y camiones que se mueven en bucle por su carril; tocar uno mata a la rana.
  - Río: troncos y tortugas que se mueven en bucle; estar en una fila de río sin plataforma bajo el centro de la rana la ahoga, y sobre una plataforma la rana viaja con ella. Salir del canvas por un lado (centro `< 0` o `> 800`) mata a la rana.
  - Meta: 4 nidos en la fila 0 (columnas 1, 5, 10 y 14); saltar a un nido libre lo ocupa. Saltar a un arbusto de la fila 0 o a un nido ocupado mata a la rana.
  - Reloj: `TIME_LIMIT_S = 30` s por rana; al llegar a 0 la rana muere.
  - 3 vidas (`INITIAL_LIVES`): cada muerte resta una y, mientras queden, la rana reaparece en la salida con el reloj a 30 s. Sin vidas termina la partida.
  - 5 niveles: un nivel se completa al ocupar los 4 nidos. Los niveles multiplican la velocidad de todos los carriles por `[1.00, 1.15, 1.30, 1.45, 1.60]`. Al completar el nivel 5 la partida termina como victoria (`onGameOver`).
  - Puntaje: 10 por cada fila nueva alcanzada en un intento (filas 10 a 1), 50 por nido, 5 por cada segundo entero que quede en el reloj al ocupar un nido y 200 al completar un nivel.
- API del motor `start/pause/resume/restart/endGame/destroy` y callbacks `onScore/onLives/onLevel/onGameOver`.
- `components/ranaria-canvas.tsx` con `<canvas width=800 height=600>` (4:3) escalado al ancho de `.crt-screen`.
- Entrada de teclado con `preventDefault` solo mientras se juega.
- Entrada `ranaria` en `GAME_REGISTRY` (`Canvas`, `hasLives: true`, nota de controles); el reproductor no se toca.
- HUD de la plataforma alimentado por el motor (puntaje, vidas y nivel reales). Dentro del canvas solo se dibuja la barra de tiempo y las ranas de los nidos ocupados, sin texto de puntaje.
- Estética: arte con primitivas de canvas (carretera gris con rayas, río azul, mediana y salida verdes, arbustos, coches, camiones, troncos, tortugas y rana) en paleta neón sobria dentro del marco CRT.
- Migración `activate_ranaria_game` en `games` (`update` de `ranaria`: textos corto y largo y `active = true`).
- Reutilizar la cover existente `.cover-rana`, revisándola con `/frontend-design` solo para ajustarla al juego real.
- Nota de controles en español bajo el CRT y aviso de teclado requerido en táctiles (ya genérico en el reproductor).
- Actualizar `references/implemented-games.md` y `CLAUDE.md`.

**Out of scope (para futuros specs):**

- Obstáculos y bonus adicionales (tortugas que se sumergen, mosca, reloj de arena): spec 02 de esta carpeta.
- Sonido, partículas, animación del salto, sacudida y `prefers-reduced-motion`: spec 03 de esta carpeta.
- Controles táctiles o gamepad; soporte móvil.
- Más de 5 niveles, mapas distintos por nivel, modo sin fin o selector de dificultad.
- Interruptor de silencio o teclas `P`/`Escape` de pausa: la pausa la controla el botón `PAUSA/REANUDAR` de la plataforma.
- Cambios de esquema o de la capa de leaderboard (ya genéricos en SPEC 06).
- Tests automatizados.

## Data model

```ts
// lib/games/ranaria/engine.ts
export const WORLD_WIDTH = 800;
export const WORLD_HEIGHT = 600;

export interface RanariaCallbacks {
  onScore?: (score: number) => void;
  onLives?: (lives: number) => void;
  onLevel?: (level: number) => void;
  onGameOver?: (finalScore: number) => void; // sin vidas, nivel 5 completado o endGame()
}

export interface RanariaEngine {
  start(): void;   // arranca el loop requestAnimationFrame y escucha el teclado
  pause(): void;   // congela update; descarta el salto pendiente; el último frame sigue visible
  resume(): void;  // reinicia la referencia de tiempo para evitar saltos
  restart(): void; // puntaje 0, 3 vidas, nivel 1, nidos vacíos, rana en la salida con 30 s
  endGame(): void; // fuerza gameover con el puntaje actual
  destroy(): void; // cancela rAF y quita listeners (idempotente)
}

export function createRanariaEngine(
  canvas: HTMLCanvasElement,
  callbacks?: RanariaCallbacks,
): RanariaEngine;
```

```ts
// lib/games/ranaria/constants.ts
export const CELL = 50;
export const COLS = 16;
export const ROWS = 12;
export const ROW_GOAL = 0;
export const ROW_RIVER_TOP = 1;
export const ROW_RIVER_BOTTOM = 5;
export const ROW_MEDIAN = 6;
export const ROW_ROAD_TOP = 7;
export const ROW_ROAD_BOTTOM = 10;
export const ROW_START = 11;
export const START_COL = 7;
export const FROG_SIZE = 34;              // ancho de la caja de colisión, centrada en la celda
export const HOP_COOLDOWN_MS = 120;
export const NEST_COLS = [1, 5, 10, 14] as const;
export const NEST_HALF_W = 35;            // un nido acepta |x_rana − x_nido| ≤ 35 (70 px)
export const INITIAL_LIVES = 3;
export const TIME_LIMIT_S = 30;
export const DEATH_PAUSE_MS = 600;
export const LEVEL_PAUSE_MS = 800;
export const MAX_LEVEL = 5;
export const LEVEL_SPEEDS = [1.0, 1.15, 1.3, 1.45, 1.6] as const;
export const POINTS_FORWARD = 10;
export const NEST_POINTS = 50;
export const TIME_BONUS_PER_S = 5;
export const LEVEL_BONUS = 200;
export const TRACK_LENGTH = 1200;         // longitud del bucle de cada carril
export const MAX_DT = 50;                 // ms, tope del dt por frame
```

```ts
// lib/games/ranaria/lanes.ts: tabla de carriles (velocidades base en px/s, antes del multiplicador del nivel)
export type LaneKind = "car" | "truck" | "log" | "turtle";
export interface LaneDef {
  row: number;
  kind: LaneKind;
  dir: 1 | -1;     // 1 = a la derecha
  speed: number;
  itemW: number;
  count: number;   // elementos por bucle; separación = TRACK_LENGTH / count
}
export const LANES: readonly LaneDef[] = [
  { row: 10, kind: "car",    dir:  1, speed:  80, itemW:  70, count: 3 },
  { row:  9, kind: "car",    dir: -1, speed: 120, itemW:  70, count: 4 },
  { row:  8, kind: "truck",  dir:  1, speed:  70, itemW: 150, count: 2 },
  { row:  7, kind: "car",    dir: -1, speed: 160, itemW:  70, count: 5 },
  { row:  5, kind: "log",    dir:  1, speed:  60, itemW: 150, count: 3 },
  { row:  4, kind: "turtle", dir: -1, speed:  80, itemW: 150, count: 3 },
  { row:  3, kind: "log",    dir:  1, speed:  50, itemW: 250, count: 2 },
  { row:  2, kind: "turtle", dir: -1, speed:  90, itemW: 100, count: 4 },
  { row:  1, kind: "log",    dir:  1, speed:  70, itemW: 150, count: 3 },
];
```

```ts
// lib/games/registry.ts (entrada nueva en el registro)
ranaria: {
  Canvas: RanariaCanvas,
  hasLives: true,
  controls: controlsNote(
    [key("←"), " ", key("↑"), " ", key("→"), " ", key("↓"), " saltar"],
    ["o ", key("W"), " ", key("A"), " ", key("S"), " ", key("D")],
  ),
},
```

```sql
-- Migración: activate_ranaria_game
update public.games
set short = 'Cruza la carretera y el río antes de que se acabe el tiempo.',
    long = 'Guía a la rana entre coches y camiones, salta de tronco en tronco sobre el río y llena los cuatro nidos antes de que el reloj llegue a cero; cada nivel acelera el tráfico y la corriente.',
    active = true
where id = 'ranaria';
```

Convenciones:

- Estado en el cierre de `createRanariaEngine`, sin variables de módulo mutables: `lanes` (con su `offset` acumulado), `frog` (`x` continua, `row`, `bestRow`), `pendingHop`, `hopCooldown`, `timeLeft`, `nests` (4 booleanos), `score`, `lives`, `level`, `phase` (`'playing' | 'dying' | 'levelClear' | 'gameover' | 'win'`), `phaseTimer`, `keys` pendientes y los ids de rAF viven dentro del cierre.
- Posición de un elemento: `x = wrap(lane.offset + i × spacing, TRACK_LENGTH) − itemW`, con `spacing = TRACK_LENGTH / count`, `wrap(v, L) = ((v % L) + L) % L` y `i = 0 … count − 1`. Cada frame `lane.offset += dir × speed × LEVEL_SPEEDS[level − 1] × dt` (`dt` en segundos). Como `TRACK_LENGTH − itemW ≥ 800` para todos los carriles, los elementos entran y salen fuera del canvas y nunca aparecen de golpe. El `offset` es incremental: cambiar de nivel cambia la velocidad sin saltos de posición.
- Tiempo: `dt = min(frame_dt, MAX_DT)`. El reloj `timeLeft` baja `dt` por frame solo en fase `'playing'`.
- Saltos: una pulsación válida se guarda en `pendingHop` (una sola; las nuevas la reemplazan) y se aplica en `update` cuando `hopCooldown ≤ 0` y la fase es `'playing'`; luego `hopCooldown = HOP_COOLDOWN_MS`. Horizontalmente la rana salta `±50` px y se limita a `x ∈ [25, 775]`; verticalmente cambia de fila (limitada a las filas 0–11). El centro `x` es continuo (no se ajusta a la cuadrícula) porque el río la desplaza.
- Orden del frame en fase `'playing'`: (1) si la rana está en una fila de río, buscar la plataforma bajo su centro con las posiciones actuales; (2) avanzar `offset` de los carriles; (3) si había plataforma, `frog.x += lane.dir × lane.speed × multiplicador × dt`; (4) aplicar el salto pendiente; (5) evaluar la fila de llegada; (6) bajar el reloj. La muerte se evalúa tras cada paso y cierra el frame.
- Evaluación por fila: filas 7–10, colisión si el intervalo `[x − 17, x + 17]` solapa `[itemX, itemX + itemW]` de algún elemento del carril; filas 1–5, la rana está a salvo si su centro `x` cae en `[itemX, itemX + itemW]` de algún elemento y muere (`'water'`) si no; `x < 0` o `x > 800` en río mata (`'edge'`); filas 6 y 11 son seguras; fila 0: nido libre con `|x − (50 × col + 25)| ≤ 35` para alguna `col` de `NEST_COLS`, y si no, muere (`'bush'`).
- Puntaje: al subir a una fila `r` con `1 ≤ r ≤ 10` menor que `bestRow` (empieza en 11 en cada intento) se suman 10 y `bestRow = r`. Al ocupar un nido se suman `50 + 5 × floor(timeLeft)`; al ocupar el cuarto nido, además `200` y se pasa de nivel. `bestRow` se reinicia a 11 en cada reaparición.
- Muerte: fase `'dying'` durante `DEATH_PAUSE_MS` (la rana se pinta aplastada o hundida, sin entrada); `onLives(lives − 1)` se notifica al morir; al terminar la pausa, si quedan vidas la rana reaparece (fase `'playing'`, `timeLeft = 30`), y si no, fase `'gameover'` y `onGameOver(score)`.
- Nivel completado: fase `'levelClear'` durante `LEVEL_PAUSE_MS`; al terminar, nivel + 1 (`onLevel`), nidos vacíos, rana en la salida con 30 s. Con el nivel 5 completado pasa a `'win'` y llama a `onGameOver(score)`. Las vidas se conservan entre niveles.
- Callbacks solo al cambiar el valor: `onScore` al sumar, `onLives` al morir, `onLevel` al cambiar de nivel; `restart()` notifica `0`, `3` y `1`. `onGameOver` se llama una sola vez por partida.
- Coordenadas con origen arriba a la izquierda; la fila `r` ocupa `y = 50 × r`; el centro de la celda de la columna `c` es `x = 50 × c + 25`.
- Puntaje máximo posible: por rana `10 × 10 + 50 + 5 × 30 = 300` (cota con el reloj completo), por nivel `4 × 300 + 200 = 1.400` y en 5 niveles `7.000` puntos, muy por debajo del CHECK de 1.000.000 de `scores`; el motor no necesita tope.
- El puntaje se guarda con la Server Action `submitScore` existente (`game_id = 'ranaria'`, 1 a 1.000.000). Una partida terminada con `FIN` antes de puntuar tiene puntaje 0; eso lo gestiona el modal existente, como en los demás juegos.
- Paleta de partida (afinable con `/frontend-design`): río `#0b3d91`, carretera `#2b2b33`, rayas `#f5d90a`, mediana y salida `#145a32`, arbustos `#0e3b22`, rana `#39ff88`, troncos `#8b5a2b`, tortugas `#2e8b57`, coches y camiones en cian, magenta y amarillo.
- Teclas del juego: `ArrowLeft/Right/Up/Down` y `KeyW/A/S/D`; `preventDefault` solo con la fase `'playing'`, `'dying'` o `'levelClear'` y la partida sin pausa.
- La migración no cambia el esquema ni los tipos generados de `lib/supabase/database.types.ts`.

## Implementation plan

1. Leer en `node_modules/next/dist/docs/01-app/` las guías de Client Components y efectos en el navegador (según `AGENTS.md`) y revisar `components/game-player.tsx`, `components/snake-canvas.tsx`, `lib/games/registry.ts` y `lib/games/snake/`. Verificación: notas de diferencias escritas antes de tocar código.
2. Crear `lib/games/ranaria/` con `constants.ts` y `lanes.ts` (tabla `LANES`). Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; `LANES` tiene 9 carriles (4 de carretera en las filas 7–10 y 5 de río en las filas 1–5) y para cada uno `TRACK_LENGTH − itemW ≥ 800` y `TRACK_LENGTH / count − itemW ≥ 150`.
3. Crear `lib/games/ranaria/engine.ts` con `createRanariaEngine`: estado encapsulado, loop con `dt` limitado, carriles con `offset` incremental, salto con enfriamiento y una pulsación pendiente, colisión con vehículos, plataformas del río con arrastre, límites laterales, nidos, reloj, vidas, niveles, victoria, puntaje, dibujo con primitivas (incluida la barra de tiempo), teclado con `preventDefault` solo mientras se juega, salto pendiente descartado en `blur` y `pause()`, callbacks y `destroy()` idempotente. Verificación: typecheck, lint y el módulo no referencia `document` ni `window` fuera de `start()`/`destroy()`.
4. Crear `components/ranaria-canvas.tsx` (`"use client"`) con el patrón de `components/snake-canvas.tsx` (handle imperativo, callbacks por ref, motor creado y destruido en `useEffect`, `width: 100%; height: auto`). Verificación: typecheck y lint; montar y desmontar repetidamente no deja listeners ni loops.
5. Añadir la entrada `ranaria` a `GAME_REGISTRY` en `lib/games/registry.ts` con `hasLives: true` y la nota de controles. Verificación: `npx tsc --noEmit`, `npm run lint`; Asteroids, Tetris, Arkanoid, Snake y los mocks restantes se comportan igual que antes.
6. Aplicar la migración `activate_ranaria_game` con `apply_migration` y revisar `.cover-rana` con `/frontend-design` (ajustar solo si desentona con el juego real). Verificación: `execute_sql` (`select id, title, category, cover, color, active, sort_order from public.games where id = 'ranaria'`) devuelve `ranaria`, `RANARIA`, `ARCADE`, `cover-rana`, `green`, `active = true`, `sort_order = 7` y los textos nuevos; `get_advisors` sin avisos nuevos; aparece en `/library`, `/games/ranaria`, la landing y las pestañas de `/hall-of-fame`.
7. Probar en el navegador (Playwright MCP, capturas en `.playwright-screenshots/`): saltos con flechas y WASD, atropello, ahogamiento sobre agua libre, viaje sobre troncos y tortugas, salida por un lateral, nido ocupado y arbusto, reloj a 0, pérdida de vidas, completar un nivel y subir la velocidad, fin de partida, pausa, jugar de nuevo, guardado y aparición en `/hall-of-fame` y `/games/ranaria`, y error de guardado con reintento. Verificación final: `npm run lint` y `npm run build` sin errores ni errores de consola o hidratación.
8. Actualizar `references/implemented-games.md` (fila `ranaria`) y `CLAUDE.md` (juegos con motor real: Asteroids, Tetris, Arkanoid, Snake y Ranaria; `ranaria` deja de ser mock). Verificación: el texto refleja el estado final.

> Antes de escribir código de Next (pasos 4 y 5), leer la guía correspondiente en `node_modules/next/dist/docs/`. Usar `/frontend-design` solo para `.cover-rana` y la nota de controles, según `CLAUDE.md`.

## Acceptance criteria

- [ ] `/games/ranaria/play` muestra la cuadrícula de 16×12 (nidos y arbustos, 5 carriles de río, mediana, 4 carriles de carretera y salida), la rana en la fila 11 columna 7, la barra de tiempo llena y el HUD de la plataforma con puntaje 0, vidas `♥ ♥ ♥` y nivel 01.
- [ ] Cada pulsación de `←` `↑` `→` `↓` o `W` `A` `S` `D` mueve la rana una celda (50 px) y no más de un salto cada 120 ms; mantener la tecla pulsada no repite el salto; la página no hace scroll con esas teclas mientras se juega.
- [ ] La rana no sale de la cuadrícula por saltos laterales ni por la salida (fila 11) y no puede bajar de la fila 11.
- [ ] Tocar un coche o camión en las filas 7–10 mata a la rana; pasar por un hueco del carril no.
- [ ] En una fila de río, estar sobre un tronco o tortuga es seguro y la rana viaja con la plataforma a su velocidad; estar sobre agua libre la ahoga; derivar hasta que el centro salga del canvas la mata.
- [ ] Cada muerte resta una vida (HUD `♥ ♥`, `♥`, `—`), congela la entrada 600 ms y reaparece la rana en la salida con el reloj a 30 s; con la tercera muerte se abre el modal "FIN DEL JUEGO" con el puntaje final.
- [ ] Llegar por primera vez en un intento a las filas 10, 9, … 1 suma 10 puntos cada una; retroceder y volver a subir no suma de nuevo.
- [ ] Saltar a un nido libre suma `50 + 5 × segundos enteros restantes`, lo marca como ocupado con una rana fija y reaparece la rana; saltar a un arbusto o a un nido ocupado mata a la rana.
- [ ] La barra de tiempo baja de forma lineal en 30 s y, al llegar a 0, la rana muere; no baja durante la pausa ni durante la muerte.
- [ ] Ocupar los 4 nidos suma 200 puntos extra, pasa al nivel 2 (HUD 02), vacía los nidos, conserva puntaje y vidas, y multiplica las velocidades por 1,15 (y 1,30, 1,45, 1,60 en los niveles siguientes) sin saltos de posición de los elementos.
- [ ] Completar el nivel 5 abre el modal "FIN DEL JUEGO" con el puntaje acumulado (máximo 7.000).
- [ ] Los elementos de cada carril entran y salen por fuera del canvas sin aparecer ni desaparecer a la vista.
- [ ] `PAUSA` congela el juego (carriles, reloj y rana quietos, las teclas no saltan) y muestra "EN PAUSA"; `REANUDAR` continúa sin saltos de posición ni de reloj; `FIN` abre el modal con el puntaje actual.
- [ ] El canvas no dibuja overlays de pausa ni de fin; `P` y `Escape` no pausan el juego.
- [ ] `JUGAR DE NUEVO` reinicia puntaje 0, 3 vidas, nivel 1, nidos vacíos y reloj a 30 s, sin acelerar el juego (un solo loop activo y un solo listener de teclado).
- [ ] Salir de la página y volver no deja `requestAnimationFrame` ni listeners del juego anterior (una pulsación salta una sola celda).
- [ ] Con el modal de guardado abierto, escribir espacios y flechas en el input del nombre funciona con normalidad (el motor ya no captura teclas).
- [ ] Mantener una flecha pulsada y pulsar `PAUSA` no deja un salto pendiente al reanudar (descartado en `pause()`/`blur`).
- [ ] El canvas mantiene proporción 4:3 dentro de `.crt-screen` a 1280 px y 768 px.
- [ ] `games` contiene la fila `ranaria` con los textos nuevos, `active = true` y `id`, `RANARIA`, `ARCADE`, `green`, `cover-rana` y `sort_order = 7` sin cambios; `RANARIA` aparece en `/library`, `/games/ranaria` y las pestañas de `/hall-of-fame`.
- [ ] Guardar el puntaje crea una fila en `scores` con `game_id = 'ranaria'` y aparece en `/hall-of-fame` y `/games/ranaria` tras recargar; `Partidas` y `Mejor global` coinciden con `COUNT` y `MAX` de `scores`.
- [ ] Si `submitScore` falla, el modal sigue abierto, muestra un error en español y permite reintentar sin perder el puntaje.
- [ ] Bajo el CRT se ve la nota de controles en español y, en pantallas táctiles, el aviso de que el juego requiere teclado.
- [ ] Los demás mocks siguen mostrando el simulador sin cambios, y Asteroids, Tetris, Arkanoid y Snake funcionan igual.
- [ ] `npm run lint` y `npm run build` terminan sin errores, sin errores de hidratación ni de consola en `/games/ranaria` y `/games/ranaria/play`.

## Decisions

- **Sí:** tema "Ranaria" (cruce de carriles y río contra reloj). Decisión del usuario.
- **Sí:** reutilizar el mock `ranaria` (`update` con `active = true`, conserva `id`, categoría, color, cover y `sort_order = 7`). Decisión del usuario; evita duplicar el juego en el catálogo.
- **No:** entrada nueva con `sort_order = 12` y mock inactivo aparte. Descartada por el usuario al pedir reutilizar el mock.
- **Sí:** mantener `title`, `category` (`ARCADE`), `color` (`green`) y `cover` (`cover-rana`) del mock. Decisión por defecto, no discutida: ya son coherentes con el juego; el catálogo activo pasa a tener 3 juegos ARCADE (`serpentina`, `arkanoid`, `ranaria`) y el verde lo comparte con `serpentina`, algo que el usuario ya conocía al elegir esta propuesta.
- **Sí:** motor TS sin globals en `lib/games/ranaria/` con un componente cliente delgado y una entrada en `GAME_REGISTRY`. Mismo patrón que SPEC 05, 07, 08 y 09.
- **Sí:** tablero de 16×12 celdas de 50 px sobre un canvas de 800×600. Decisión por defecto, no discutida: mantiene 4:3 y da 12 filas (1 de nidos, 5 de río, 1 de mediana, 4 de carretera y 1 de salida).
- **Sí:** salto discreto de una celda con enfriamiento de 120 ms y una pulsación pendiente, sin repetición por tecla mantenida. Decisión por defecto, no discutida: da control preciso y evita saltos accidentales al mantener la tecla; sin animación del salto en este spec.
- **Sí:** posición horizontal continua de la rana (no se ajusta a la cuadrícula). Decisión por defecto, no discutida: la rana debe derivar con la plataforma; los nidos aceptan una tolerancia de 35 px para que el salto sea justo.
- **Sí:** carriles en bucle de 1.200 px con `offset` acumulado incremental. Decisión por defecto, no discutida: elementos que entran y salen fuera del canvas sin aparecer de golpe y sin saltos al cambiar la velocidad por nivel.
- **Sí:** 3 vidas con `hasLives: true`; reloj de 30 s por rana. Decisión por defecto, no discutida: el reloj es el tema; 30 s sobra para cruzar sin prisa y apremia a quien se detiene.
- **Sí:** 5 niveles con multiplicadores `[1,00, 1,15, 1,30, 1,45, 1,60]` y victoria al completar el nivel 5 usando `onGameOver`. Decisión por defecto, no discutida: partida corta con fin claro, igual que Arkanoid; la plataforma solo tiene el modal de fin.
- **Sí:** puntaje 10 por fila nueva, 50 por nido, 5 por segundo restante y 200 por nivel. Decisión por defecto, no discutida: premia avanzar y ser rápido; máximo 7.000.
- **Sí:** sin tope de puntaje en el motor. Decisión por defecto, no discutida: el máximo es 7.000 puntos, lejos del CHECK de 1.000.000.
- **Sí:** morir al saltar a un arbusto o a un nido ocupado. Decisión por defecto, no discutida: es el castigo clásico del género y da sentido a los 4 nidos.
- **Sí:** barra de tiempo y ranas de los nidos dibujadas en el canvas, sin texto de puntaje. Decisión por defecto, no discutida: el tiempo debe verse junto a la acción; puntaje, vidas y nivel ya están en el HUD de la plataforma.
- **Sí:** arte con primitivas de canvas y sin sonido. Decisión por defecto, no discutida: no hay assets aportados; el sonido sintetizado va en el spec 03.
- **Sí:** `dt` limitado a 50 ms. Decisión por defecto, no discutida: evita que una pestaña en segundo plano haga atravesar vehículos o plataformas al volver.
- **Sí:** teclado ignorado en pausa y tras el fin de partida; `P` y `Escape` sin efecto. Decisión por defecto, no discutida: la plataforma congela el juego y controla la pausa.
- **Sí:** solo teclado; en táctiles se avisa. Mismo criterio que SPEC 05, 07, 08 y 09.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| Strict Mode monta el motor dos veces y duplica loops o listeners | Estado encapsulado, `destroy()` idempotente, criterio de aceptación explícito |
| Teclas del juego hacen scroll o activan un botón enfocado | `preventDefault` solo mientras se juega y quitar el foco del botón tras pulsarlo (ya lo hace el reproductor) |
| El motor captura flechas con el modal de guardado abierto e impide escribir | `preventDefault` únicamente con la partida en juego y sin pausa; criterio de aceptación explícito |
| Salto pendiente pegado al pausar o perder el foco | Descartar `pendingHop` en `blur` y en `pause()`; criterio de aceptación explícito |
| La rana atraviesa un vehículo o cae entre troncos si un frame dura demasiado | `dt` limitado a 50 ms: a la velocidad máxima (160 × 1,6 = 256 px/s) un coche avanza como mucho 12,8 px por frame, menos que la caja de la rana (34 px) |
| Desajuste entre la plataforma elegida y la que se pinta (la rana "flota" fuera del tronco) | La plataforma se busca con el centro de la rana y las mismas posiciones que se dibujan en ese frame; se verifica en el paso 7 con capturas |
| Cambiar de nivel produce saltos de posición de los elementos | `offset` incremental por carril: solo cambia la velocidad con la que crece |
| Un nivel resulta imposible o trivial por la combinación de huecos y velocidades | Huecos mínimos de 150 px y velocidades revisadas en el paso 7; los números son constantes en `constants.ts`/`lanes.ts` y se afinan sin cambiar la estructura |
| La rana deriva fuera del canvas sobre un tronco sin que el jugador lo note | Muerte por `'edge'` documentada y criterio de aceptación; la barra de tiempo y el HUD no ocultan los bordes |
| Reactivar el mock deja `cover-rana` y los textos antiguos inconsistentes con el juego | El paso 6 revisa la cover y actualiza los textos en la misma migración |
| El catálogo queda con tres ARCADE activos y dos verdes | Decisión del usuario; el color y la categoría se pueden cambiar con una migración posterior sin tocar el motor |
| `get_advisors` o la landing muestran datos desactualizados tras activar el juego | Se verifica en el paso 6 con `execute_sql` y recargando `/library`, `/` y `/hall-of-fame` |

## What is **not** in this spec

- Tortugas que se sumergen, mosca bonus y reloj de arena (spec 02 de esta carpeta).
- Sonido, partículas, animación del salto y `prefers-reduced-motion` (spec 03 de esta carpeta).
- Controles táctiles, gamepad o soporte móvil.
- Más de 5 niveles, mapas distintos, modo sin fin o selector de dificultad.
- Interruptor de silencio y teclas `P`/`Escape` de pausa.
- Cambios de esquema, subir el CHECK de `scores` o cambios en el leaderboard.
- Portar otros juegos.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
