# Auditoría móvil (@mobile-porter)

Toda ruta y todo juego con motor deben verse y funcionar bien en escritorio y en móvil táctil.
Lo mantiene el agente `mobile-porter`; el usuario puede editar estados y notas a mano.

Estados: `pendiente` · `ok` · `falla`.

| Ruta / juego | 1280×800 | 390×844 | 390×672 | 360×740 | Fecha | Notas |
|---|---|---|---|---|---|---|
| `/` | pendiente | pendiente | pendiente | pendiente | — | |
| `/library` | pendiente | pendiente | pendiente | pendiente | — | |
| `/games/[id]` | pendiente | pendiente | pendiente | pendiente | — | |
| `/hall-of-fame` | pendiente | pendiente | pendiente | pendiente | — | |
| `/about` | pendiente | pendiente | pendiente | pendiente | — | |
| `/login` | pendiente | pendiente | pendiente | pendiente | — | |
| `asteroids` (play) | pendiente | pendiente | pendiente | pendiente | — | SPEC 10 implementado; sin re-auditar |
| `tetris` (play) | pendiente | pendiente | pendiente | pendiente | — | SPEC 10 implementado; sin re-auditar |
| `arkanoid` (play) | pendiente | pendiente | pendiente | pendiente | — | SPEC 10 implementado; sin re-auditar |
| `serpentina` (play) | pendiente | pendiente | pendiente | pendiente | — | SPEC 10 implementado; sin re-auditar |
| `frogger` (play) | ok | ok | ok | ok | 2026-11-30 | touch: cruceta 4 flechas `tap`, sin A/B (el motor ignora `e.repeat`, lee `e.key`); botones 56×56; canvas 8:7 centrado con barras, completo; tap emite keydown+keyup ArrowUp; sin overflow horizontal ni errores de consola. Verificado en build :3002 |

## Requisitos para un juego nuevo

- Entrada `touch: TouchLayout` en `GAME_REGISTRY` (solo los botones que usa; modos acordes a su motor).
- `/games/<id>/play` sin scroll en 390 × 672, botones ≥ 56 px y sin teclas pegadas.
- Tras implementar un juego, ejecutar `@mobile-porter` y añadir su fila aquí.
