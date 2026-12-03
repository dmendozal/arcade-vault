# Informe de rendimiento de los juegos

Generado por `npm run perf` (`scripts/perf/measure.mjs`). Cada ejecución añade una sección fechada. El perfil `cpu4x` (móvil 390 × 844, `Emulation.setCPUThrottlingRate` ×4) es solo una aproximación a un móvil real.

## Baseline — 2026-11-30 00:06

- URL: http://localhost:3000
- Duración: 20 s por combinación (+2 s de calentamiento)
- Navegador: Chromium 159.0.8154.6
- Umbral: `desktop` p95 ≤ 20 ms y < 5 % > 33 ms; `cpu4x` p95 ≤ 33 ms; `neon` fuera de umbral (n/a)

| Juego | Skin | Perfil | Frames | p50 (ms) | p95 (ms) | Máx (ms) | % > 33 ms | Cumple |
| ----- | ---- | ------ | -----: | -------: | -------: | -------: | --------: | :----: |
| serpentina | classic | desktop | 1205 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| serpentina | neon | desktop | 1201 | 16.7 | 16.8 | 16.8 | 0.0 | n/a |
| serpentina | retro | desktop | 1202 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| asteroids | classic | desktop | 1204 | 16.7 | 16.8 | 16.8 | 0.0 | sí |
| asteroids | neon | desktop | 1203 | 16.7 | 16.8 | 16.8 | 0.0 | n/a |
| asteroids | retro | desktop | 1203 | 16.7 | 16.7 | 33.4 | 0.1 | sí |
| tetris | classic | desktop | 1210 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| tetris | neon | desktop | 1208 | 16.7 | 16.8 | 16.8 | 0.0 | n/a |
| tetris | retro | desktop | 1206 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| arkanoid | classic | desktop | 1197 | 16.7 | 16.7 | 33.3 | 0.1 | sí |
| arkanoid | neon | desktop | 1199 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| arkanoid | retro | desktop | 1199 | 16.7 | 16.8 | 16.8 | 0.0 | sí |
| frogger | classic | desktop | 1140 | 16.7 | 16.8 | 50.0 | 0.3 | sí |
| frogger | neon | desktop | 1140 | 16.7 | 16.7 | 33.3 | 0.1 | n/a |
| frogger | retro | desktop | 1141 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| serpentina | classic | cpu4x | 1200 | 16.7 | 16.7 | 33.3 | 0.1 | sí |
| serpentina | neon | cpu4x | 1201 | 16.7 | 16.8 | 33.3 | 0.1 | n/a |
| serpentina | retro | cpu4x | 1199 | 16.7 | 16.7 | 33.3 | 0.1 | sí |
| asteroids | classic | cpu4x | 1203 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| asteroids | neon | cpu4x | 1206 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| asteroids | retro | cpu4x | 1205 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| tetris | classic | cpu4x | 1203 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| tetris | neon | cpu4x | 1204 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| tetris | retro | cpu4x | 1200 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| arkanoid | classic | cpu4x | 1199 | 16.7 | 16.7 | 33.4 | 0.1 | sí |
| arkanoid | neon | cpu4x | 1201 | 16.7 | 16.7 | 33.4 | 0.1 | n/a |
| arkanoid | retro | cpu4x | 1196 | 16.7 | 16.7 | 33.3 | 0.1 | sí |
| frogger | classic | cpu4x | 1141 | 16.7 | 16.7 | 33.3 | 0.1 | sí |
| frogger | neon | cpu4x | 1142 | 16.7 | 16.7 | 33.2 | 0.1 | n/a |
| frogger | retro | cpu4x | 1147 | 16.7 | 16.8 | 33.4 | 0.1 | sí |

### Baseline — cuellos de botella (perfil CDP)

Método: `Performance.getMetrics` (CDP) durante 8 s de juego en `classic`, móvil 390 × 844 con CPU ×6, con y sin los efectos del portal (CSS inyectado: sin `gridscroll`, sin `mix-blend-mode`, sin `av-noise`, sin `backdrop-filter`). Porcentaje de tiempo de hilo principal ocupado (`TaskDuration`).

| Juego | Portal actual | Portal sin efectos | Script (JS) | Layout / estilo |
| ----- | ------------: | -----------------: | ----------: | --------------: |
| serpentina | 7 % | 3 % | 0 % | 0 % / 1 % |
| asteroids | 16 % | 15 % | 1–2 % | 0 % / 1 % |
| tetris | 15 % | 11 % | 1 % | 0 % / 1 % |
| arkanoid | 21 % | 16 % | 2 % | 0 % / 1 % |
| frogger | 11 % | 5 % | 1–2 % | 0 % / 1 % |

Conclusiones:

1. **Todas las combinaciones cumplen el umbral en el baseline** (p95 16,7–16,8 ms en `desktop` y `cpu4x`, incluido `neon`; máx. puntuales de 33–50 ms, ≤ 0,3 % de frames > 33 ms).
2. **El coste de JavaScript de los motores es despreciable** (≤ 2 % del hilo principal incluso con CPU ×6): no hay evidencia que justifique la capa estática offscreen ni la compactación in-place.
3. **El único coste atribuible es el del portal** (paint/composite, no scripting): quitar los efectos baja 1–6 puntos de ocupación del hilo principal (mayor en serpentina y frogger, ~6 puntos; ~1 en asteroids).
4. Limitación de la medida: en Chromium headless el rAF va fijado a 60 Hz, así que `p95 = 16,7` indica "no se pierden frames", no cuánto margen queda. Por eso el perfil CDP se usa como indicador complementario de margen.

## Final — 2026-11-30 00:29

- URL: http://localhost:3000
- Duración: 20 s por combinación (+2 s de calentamiento)
- Navegador: Chromium 159.0.8154.6
- Umbral: `desktop` p95 ≤ 20 ms y < 5 % > 33 ms; `cpu4x` p95 ≤ 33 ms; `neon` fuera de umbral (n/a)

| Juego | Skin | Perfil | Frames | p50 (ms) | p95 (ms) | Máx (ms) | % > 33 ms | Cumple |
| ----- | ---- | ------ | -----: | -------: | -------: | -------: | --------: | :----: |
| serpentina | classic | desktop | 1198 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| serpentina | neon | desktop | 1198 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| serpentina | retro | desktop | 1197 | 16.7 | 16.8 | 16.8 | 0.0 | sí |
| asteroids | classic | desktop | 1206 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| asteroids | neon | desktop | 1205 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| asteroids | retro | desktop | 1205 | 16.7 | 16.8 | 16.8 | 0.0 | sí |
| tetris | classic | desktop | 1207 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| tetris | neon | desktop | 1208 | 16.7 | 16.8 | 16.8 | 0.0 | n/a |
| tetris | retro | desktop | 1206 | 16.7 | 16.8 | 16.8 | 0.0 | sí |
| arkanoid | classic | desktop | 1200 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| arkanoid | neon | desktop | 1203 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| arkanoid | retro | desktop | 1200 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| frogger | classic | desktop | 1143 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| frogger | neon | desktop | 1142 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| frogger | retro | desktop | 1143 | 16.7 | 16.8 | 16.8 | 0.0 | sí |
| serpentina | classic | cpu4x | 1204 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| serpentina | neon | cpu4x | 1197 | 16.7 | 16.8 | 16.8 | 0.0 | n/a |
| serpentina | retro | cpu4x | 1203 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| asteroids | classic | cpu4x | 1210 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| asteroids | neon | cpu4x | 1202 | 16.7 | 16.8 | 16.8 | 0.0 | n/a |
| asteroids | retro | cpu4x | 1210 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| tetris | classic | cpu4x | 1216 | 16.7 | 16.8 | 16.8 | 0.0 | sí |
| tetris | neon | cpu4x | 1200 | 16.7 | 16.8 | 16.8 | 0.0 | n/a |
| tetris | retro | cpu4x | 1215 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| arkanoid | classic | cpu4x | 1195 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| arkanoid | neon | cpu4x | 1195 | 16.7 | 16.7 | 33.5 | 0.1 | n/a |
| arkanoid | retro | cpu4x | 1201 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| frogger | classic | cpu4x | 1147 | 16.7 | 16.7 | 16.8 | 0.0 | sí |
| frogger | neon | cpu4x | 1142 | 16.7 | 16.7 | 16.8 | 0.0 | n/a |
| frogger | retro | cpu4x | 1140 | 16.7 | 16.8 | 16.8 | 0.0 | sí |

### Final — comparación con el baseline

| Métrica (todas las combinaciones) | Baseline | Final |
| --------------------------------- | -------: | ----: |
| p95 máximo (ms) | 16,8 | 16,8 |
| Frame máximo (ms) | 50,0 (frogger classic desktop) | 33,5 |
| % de frames > 33 ms, máximo | 0,3 | 0,1 |
| Combinaciones `classic`/`retro` que cumplen | 20 / 20 | 20 / 20 |
| Errores de consola | 0 | 0 |

`neon` se midió en ambas secciones y queda fuera de umbral (n/a); sus p95 también están en 16,7–16,8 ms, por lo que no hay deuda de glow que registrar por ahora.

La diferencia de frame time entre baseline y final es de ruido (el rAF headless va fijado a 60 Hz): lo que baja es el trabajo del hilo principal, no medible aquí con precisión (ver perfil CDP del baseline).

### Cambios aplicados y su justificación

| Cambio | Cuello de botella del baseline | Estado |
| ------ | ------------------------------ | ------ |
| CSS del portal en `/play` (`body:has(.av-player)`: sin `gridscroll`, `mix-blend-mode`, `av-noise` ni `backdrop-filter`) | Único coste atribuible: 1–6 puntos de ocupación de hilo principal (mayor en serpentina y frogger) | Aplicado |
| Capa estática offscreen (Snake, Tetris, Frogger) | JavaScript de los motores ≤ 2 % del hilo principal; todos cumplían el umbral | **No aplicado** (no justificado por el baseline) |
| Compactación in-place (Asteroids, Arkanoid) | Ídem | **No aplicado** (no justificado por el baseline) |

> **Nota:** en `lib/games/registry.ts` Tetris declara `skins: []` (sin skins aún), así que sus filas `neon` y `retro` miden en realidad la apariencia por defecto: la skin guardada en `localStorage` no se aplica. Cuando Tetris tenga skins, repetir la medición.
