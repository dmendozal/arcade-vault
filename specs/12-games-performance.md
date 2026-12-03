# SPEC 12 — Rendimiento de los juegos con motor

> **Status:** Implementado  
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09, SPEC 10, `specs/game-jam/frogger/01-frogger-core.md`
> **Date:** 2026-11-30
> **Objective:** Medir el frame time de los cinco juegos con motor en escritorio y con CPU 4x, y reducir el trabajo del portal y de los motores en `/games/[id]/play` hasta cumplir p95 ≤ 20 ms (escritorio) y ≤ 33 ms (CPU 4x) en las skins `classic` y `retro`, sin cambio visual perceptible.

---

## Por qué existe este spec

No hay un síntoma medido, solo la sospecha de tirones. Revisando el código aparecen costes que se pagan en cada frame mientras se juega:

- **Portal:** `.av-bg::before` anima `background-position` (`gridscroll`) en una capa fija con `perspective`, `rotateX` y `mask-image`; `.av-bg::after` usa `mix-blend-mode: overlay` a pantalla completa; `.av-noise` es un SVG con `feTurbulence`; `.crt-screen::after` (scanlines) usa `mix-blend-mode: multiply` **encima del canvas**, lo que obliga a recomponer el canvas con blend en cada frame; `.av-nav` es sticky con `backdrop-filter: blur(8px)`.
- **Motores:** Snake redibuja el tablero ajedrezado celda a celda cada frame aunque la serpiente solo avance en ticks; Tetris y Frogger redibujan fondo y zonas estáticas cada frame; Asteroids crea arrays nuevos con `filter` varias veces por frame (presión de GC).

Antes de tocar nada se mide, para que cada cambio esté justificado por números.

## Scope

**In:**

- Script de medición reutilizable `scripts/perf/measure.mjs` y script npm `perf` (`playwright` como devDependency). Contra un build de producción ya levantado (`npm run build && npm start`), URL base `PERF_URL` (por defecto `http://localhost:3000`).
- Por cada juego (`serpentina`, `asteroids`, `tetris`, `arkanoid`, `frogger`) × skin (`classic`, `neon`, `retro`) × perfil (`desktop`, `cpu4x` con `Emulation.setCPUThrottlingRate` por CDP en un contexto `isMobile` + `hasTouch` de 390 × 844): abrir `/games/<id>/play`, fijar la skin vía `localStorage` (clave de `lib/games/skins.ts`), esperar 2 s de calentamiento, jugar 20 s con teclas simuladas del juego y medir los intervalos entre `requestAnimationFrame` en la página: p50, p95, máximo y % de frames > 33 ms.
- Informe en `references/perf-report.md`: el script añade una sección fechada por ejecución con una tabla (juego, skin, perfil, p50, p95, máx, % > 33 ms, cumple sí/no). Se guardan la sección **baseline** y la **final**.
- Optimizaciones del portal solo mientras se juega (selector CSS `body:has(.av-player)`, sin JS): fondo `av-bg` sin animación `gridscroll` (rejilla estática), scanlines del fondo y del CRT sin `mix-blend-mode` (gradiente equivalente con alfa), `av-noise` oculto o rasterizado, nav sin `backdrop-filter` (fondo opaco equivalente). Fuera de `/play` el portal no cambia.
- Optimizaciones de motores (menos trabajo por frame, sin cambiar reglas ni aspecto):
  - Snake, Tetris y Frogger: la parte estática (tablero ajedrezado, fondo/rejilla del pozo, zonas de Frogger) se pinta una vez en un canvas offscreen por skin y se copia con un `drawImage` por frame; se regenera en `setSkin`.
  - Asteroids: compactación in-place de `bullets`, `particles`, `powerUps` y `asteroids` en lugar de `filter` por frame; sin cierres ni arrays nuevos en el bucle caliente.
  - Arkanoid: lo mismo para `explosions`.
- Solo se aplican los cambios de la lista anterior que el baseline justifique (juego/perfil que no cumple o donde el perfil de DevTools señale el coste); si un juego ya cumple, su motor no se toca.
- Actualizar `CLAUDE.md` (comando `npm run perf` y `references/perf-report.md`).

**Out of scope (para futuros specs):**

- Cachear o rehacer el glow de la skin `neon` (`shadowBlur` por entidad) y cambiar los valores de `glow`. `neon` se mide e informa, pero **no** está sujeta al umbral.
- Canvas a resolución `devicePixelRatio` (nitidez), WebGL, Web Workers u `OffscreenCanvas` en worker.
- Overlay de FPS dentro de la app.
- Rendimiento de rutas que no son `/play` (home, biblioteca, ranking) y Core Web Vitals de carga.
- Cambios de reglas, velocidades, puntuación o controles de los juegos; skins, `GAME_REGISTRY`, `touch-controls`, Supabase.
- Ejecutar `npm run perf` en CI y tests automatizados de regresión.

## Data model

Esta feature no introduce datos persistentes ni tipos públicos nuevos. Estructuras internas:

```ts
// scripts/perf/measure.mjs (JS, no forma parte de la app)
// Resultado por combinación
{ game: "tetris", skin: "classic", profile: "desktop" | "cpu4x",
  frames: 1200, p50: 16.7, p95: 18.1, max: 41.2, over33Pct: 0.4, pass: true }
// Umbral: desktop p95 ≤ 20 ms y over33Pct < 5; cpu4x p95 ≤ 33 ms. neon: pass = "n/a".
```

```ts
// Dentro de cada motor afectado (privado, no exportado)
let staticLayer: HTMLCanvasElement | null; // se crea con document.createElement("canvas"), WORLD_WIDTH × WORLD_HEIGHT
const renderStaticLayer = () => { /* pinta tablero/fondo con pal */ };  // en start() y setSkin()
```

Teclas simuladas por juego (en el script): Snake flechas en ciclo; Asteroids `ArrowUp` + giro + `Space`; Tetris `ArrowLeft/Right/Up` y `ArrowDown`; Arkanoid `ArrowLeft/Right` + `Space`; Frogger `ArrowUp/Left/Right`. Si la partida termina antes de 20 s, se reinicia con el botón "JUGAR DE NUEVO" y se sigue midiendo.

## Implementation plan

1. Leer las guías relevantes en `node_modules/next/dist/docs/` (según `AGENTS.md`) y la clave de skin en `lib/games/skins.ts`. Añadir `playwright` como devDependency, crear `scripts/perf/measure.mjs` y el script npm `perf`. Verificación: `npm run build && npm start` y `npm run perf` recorre las 30 combinaciones y escribe una sección en `references/perf-report.md`.
2. **Baseline:** ejecutar `npm run perf` sin cambios y guardar la sección "Baseline" en el informe. Grabar un perfil de DevTools (Playwright MCP / CDP `Tracing`) de los peores casos para atribuir el coste a portal (paint/composite) o motor (scripting). Verificación: el informe tiene la tabla baseline y una lista de cuellos de botella con su evidencia.
3. Portal en `/play`: en `app/globals.css`, reglas bajo `body:has(.av-player)` que quitan `gridscroll`, los `mix-blend-mode` de `.av-bg::after` y `.crt-screen::after` (sustituidos por gradientes con alfa equivalentes), `.av-noise` y el `backdrop-filter` de `.av-nav`. Verificación: capturas antes/después en `.playwright-screenshots/` de `/games/tetris/play` sin diferencia perceptible; `/` y `/library` sin cambios; `npm run perf` mejora o iguala.
4. Motores con fondo estático (solo los que el baseline señale): capa offscreen en `lib/games/snake/engine.ts`, `lib/games/tetris/engine.ts` y `lib/games/frogger/engine.ts`, regenerada en `setSkin`. Verificación: capturas por skin idénticas a las del baseline; cambiar de skin en caliente repinta el fondo correcto.
5. Asignaciones por frame: compactación in-place en `lib/games/asteroids/engine.ts` y `lib/games/arkanoid/engine.ts` (si el baseline lo justifica). Verificación: mismo comportamiento jugando; el perfil muestra menos GC menor.
6. **Final:** `npm run perf` y sección "Final" en el informe, con comparación contra el baseline. Verificación: criterios de aceptación de umbral; `npm run lint` y `npm run build` sin errores.
7. Actualizar `CLAUDE.md` (comando `npm run perf`, informe `references/perf-report.md`, regla de que `/play` desactiva efectos del portal). Verificación: el texto refleja el estado final.

> Antes de escribir código de Next (pasos 1 y 3), leer la guía correspondiente en `node_modules/next/dist/docs/`.

## Acceptance criteria

- [ ] `npm run perf` existe, corre contra `PERF_URL` (por defecto `http://localhost:3000`) y mide las 30 combinaciones (5 juegos × 3 skins × 2 perfiles) sin intervención manual.
- [ ] `references/perf-report.md` contiene una sección "Baseline" y una "Final" con p50, p95, máx y % > 33 ms por combinación.
- [ ] En la sección Final, para `classic` y `retro` de los cinco juegos: perfil `desktop` p95 ≤ 20 ms y < 5 % de frames > 33 ms; perfil `cpu4x` p95 ≤ 33 ms.
- [ ] La skin `neon` aparece medida en ambas secciones, marcada como fuera de umbral.
- [ ] Cada cambio aplicado en los pasos 3–5 está ligado en el informe a un cuello de botella del baseline.
- [ ] En `/games/<id>/play` no hay `mix-blend-mode`, `backdrop-filter` ni animación `gridscroll` activos (comprobado con `getComputedStyle` en Playwright); en `/` siguen activos.
- [ ] Capturas antes/después de los cinco juegos × tres skins en `.playwright-screenshots/` sin diferencia perceptible.
- [ ] Las reglas de juego no cambian: puntuación, vidas, nivel, pausa/reanudar, fin de partida y cambio de skin en caliente funcionan como antes en los cinco juegos.
- [ ] `git diff` sobre `lib/games/*/skins.ts`, `lib/games/registry.ts`, `lib/games/touch.ts` y `components/touch-controls.tsx` está vacío.
- [ ] `npm run lint` y `npm run build` terminan sin errores, sin errores de consola en las cinco rutas `/games/<id>/play`.

## Decisions

- **Sí:** medir antes y después con un script Playwright que cronometra `requestAnimationFrame`. Decisión del usuario; da números comparables y reutilizables.
- **Sí:** escritorio y móvil emulado con CPU 4x por CDP. Decisión del usuario.
- **Sí:** umbral p95 ≤ 20 ms (escritorio, con < 5 % > 33 ms) y ≤ 33 ms (CPU 4x). Decisión del usuario.
- **Sí:** el script queda en el repo como `npm run perf`. Decisión del usuario; detecta regresiones al añadir juegos.
- **Sí:** medir contra build de producción ya levantado. Decisión del usuario; el modo dev distorsiona las medidas.
- **Sí:** informe en `references/perf-report.md`. Decisión del usuario; sigue el patrón de memorias de `references/`.
- **Sí:** quitar efectos del portal solo en `/play` sin cambio perceptible. Decisión del usuario.
- **Sí:** menos trabajo por frame en motores (capa estática offscreen, compactación in-place). Decisión del usuario.
- **No:** cachear el glow de `neon`. Decisión del usuario; `neon` queda fuera del umbral y, si falla, se registra como deuda para un spec propio.
- **Sí:** aplicar las optimizaciones solo donde el baseline lo justifique. Decisión por defecto, no discutida: evita tocar motores que ya cumplen.
- **Sí:** activar el modo `/play` con `body:has(.av-player)` en CSS. Decisión por defecto, no discutida: sin JS ni cambios en `layout.tsx`; `:has` está soportado en los navegadores objetivo.
- **No:** overlay de FPS, `devicePixelRatio`, WebGL y workers. Decisión por defecto, no discutida: fuera del objetivo de este spec.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| El CPU throttling de CDP no representa un móvil real | Se documenta como aproximación en el informe; umbral más laxo (33 ms) para `cpu4x` |
| Medidas ruidosas entre ejecuciones (máquina cargada, pestañas) | Calentamiento de 2 s, 20 s por combinación, headless; repetir una combinación dudosa y anotarlo |
| `neon` sigue con tirones y el usuario lo percibe | Queda medido en el informe como deuda explícita para un spec de glow |
| Sustituir `mix-blend-mode` por alfa cambia el tono de las scanlines | Capturas antes/después en las tres skins; ajustar el alfa hasta que no se note |
| La capa offscreen queda desfasada tras `setSkin` o `restart` | Regenerarla en `setSkin` y `start`; criterio de cambio de skin en caliente |
| Compactar arrays in-place introduce bugs de colisiones en Asteroids | Mismo orden de update/colisión; prueba manual de disparos, partición de rocas y power-ups |
| La partida termina antes de 20 s en algún juego (p. ej. Snake con teclas ciegas) | El script reinicia con "JUGAR DE NUEVO" y descarta el frame del modal |
| `playwright` como devDependency añade peso a `node_modules` | Solo devDependency; no afecta al bundle de la app |

## What is **not** in this spec

- Glow de la skin `neon` cacheado o reducido.
- Canvas HiDPI, WebGL, workers, overlay de FPS.
- Rendimiento de otras rutas y métricas de carga.
- Ejecución en CI y tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
