# Juegos con skins (@skin-designer)

Todo juego con motor debe tener tres skins: `classic` (default, colores originales), `neon` y `retro`.
Lo mantiene el agente `skin-designer`; el usuario puede editar estados y notas a mano.

Estados: `pendiente` · `ok` · `falla contraste`.

| Juego | classic | neon | retro | Contraste mínimo | Fecha | Notas |
|---|---|---|---|---|---|---|
| `serpentina` | pendiente | pendiente | pendiente | — | — | |
| `asteroids` | pendiente | pendiente | pendiente | — | — | |
| `tetris` | pendiente | pendiente | pendiente | — | — | |
| `arkanoid` | pendiente | pendiente | pendiente | — | — | |

## Requisitos para un juego nuevo

- Paleta por skin en `lib/games/<id>/skins.ts` (`<ID>_SKINS: Record<SkinId, <Name>Palette>`), contrato común en `lib/games/skins.ts`.
- El motor recibe `{ skin }` y expone `setSkin(skin)` (cambio en caliente); sin colores literales en `engine.ts`/`entities.ts`.
- Contraste en oscuro: WCAG ≥ 3:1 en elementos jugables y ≥ 4.5:1 en texto del canvas, contra el fondo de cada skin.
- Tras implementar un juego, ejecutar `@skin-designer` y añadir/actualizar su fila aquí.
