# Juegos con skins (@skin-designer)

Todo juego con motor debe tener tres skins: `classic` (default, colores originales), `neon` y `retro`.
Lo mantiene el agente `skin-designer`; el usuario puede editar estados y notas a mano.

Estados: `pendiente` · `ok` · `falla contraste`.

| Juego | classic | neon | retro | Contraste mínimo | Fecha | Notas |
|---|---|---|---|---|---|---|
| `serpentina` | ok | ok | ok | 6.18 (neon, fruta); retro ≥ 7.58 | 2026-11-29 | Paleta en `lib/games/snake/skins.ts`. classic conserva el tablero verde original y oscurece el azul (cuerpo #2f55c9 ≥ 3.60:1, cabeza #1f3a9e ≥ 5.4:1); neon/retro dibujan la fruta como forma geométrica (sin sprites). |
| `asteroids` | ok | ok | ok | 6.18 (neon, asteroide); texto ≥ 15.84 | 2026-11-29 | Paleta en `lib/games/asteroids/skins.ts`; glow neon 8px. |
| `tetris` | pendiente | pendiente | pendiente | — | — | |
| `arkanoid` | ok | ok | ok | 5.61 (neon, magenta); retro 5.82; texto ≥ 15.84 | 2026-11-29 | Paleta en `lib/games/arkanoid/skins.ts`. classic usa el spritesheet original (contraste de sprites no medido); neon/retro dibujan formas vectoriales. |
| `frogger` | ok | ok | ok | 3.26 (retro, patas sobre tronco); 3.41 (neon, patas/tronco); resto ≥ 3.43; texto HUD ≥ 18.1 | 2026-11-30 | Paleta en `lib/games/frogger/skins.ts` (campo `glow`: 8px en neon, 0 en classic/retro). classic no cumple 3:1 en tronco/río (2.34), tortuga sumergida (1.65), rana sobre tortuga (2.43) ni rana en bahía (1.46): se mantiene por la regla de cero regresión. En neon/retro tronco y tortuga son de tono medio para que rana y río contrasten ≥ 3. Zonas río/carretera de neon/retro se distinguen por tono más que por luminancia (1.08-1.18). No verificado en navegador: `/games/frogger/play` da 404 (falta fila en Supabase `games`). |

## Requisitos para un juego nuevo

- Paleta por skin en `lib/games/<id>/skins.ts` (`<ID>_SKINS: Record<SkinId, <Name>Palette>`), contrato común en `lib/games/skins.ts`.
- El motor recibe `{ skin }` y expone `setSkin(skin)` (cambio en caliente); sin colores literales en `engine.ts`/`entities.ts`.
- Contraste en oscuro: WCAG ≥ 3:1 en elementos jugables y ≥ 4.5:1 en texto del canvas, contra el fondo de cada skin.
- Tras implementar un juego, ejecutar `@skin-designer` y añadir/actualizar su fila aquí.
