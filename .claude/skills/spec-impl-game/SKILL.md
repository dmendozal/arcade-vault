---
name: spec-impl-game
description: Implementa un spec aprobado de un juego de Arcade Vault siguiendo exactamente el flujo de /spec-impl y, al terminar, lanza en serie los agentes skin-designer (skins), mobile-porter (móvil/táctil) y game-performance-booster (rendimiento).
disable-model-invocation: true
argument-hint: '<NN-spec | game-jam/<id>/NN-spec>'
allowed-tools: Read(~/.claude/skills/spec-impl/**), Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*)
---

# /spec-impl-game — Implementador de specs de juegos

## Session context

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ specs/game-jam/*/ 2>/dev/null || echo "No existe specs/"`

Motores existentes:
!`ls lib/games/ 2>/dev/null`

Config del workflow:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin config — defaults: AutoCreateBranch: true, AutoCommitSteps: false"`

---

`/spec-impl-game` es una especialización de `/spec-impl`: **no duplica su método, lo reutiliza**. Añade (a) soporte para specs de `specs/game-jam/<id>/`, (b) validar que el spec es de un juego y (c) una Fase 5 que lanza `skin-designer` y luego `mobile-porter`. Responde en español; identificadores, rutas, ramas y commits en inglés.

`$ARGUMENTS` es el spec (`07`, `07-tetris-game`, `game-jam/ranaria/01`, `ranaria/01`...).

## Fase 0 — Leer `/spec-impl` (obligatorio, antes de todo)

Lee completo `~/.claude/skills/spec-impl/SKILL.md`. Si no existe, avisa al usuario y detente (no improvises el flujo).

Prioridad: `/spec-impl` manda en el método: sus Fases 1 a 4 (identificar, validar que el estado significa "Aprobado", rama, resumen del spec, implementación paso a paso con pausas, flags `AutoCreateBranch` / `AutoCommitSteps`, ambigüedades, fuera de alcance) se siguen **tal cual**, incluido el mensaje de error estándar si el estado no es Aprobado. Esta skill solo añade lo siguiente.

## Añadidos a las Fases 1–4

- **Fase 1:** además de `specs/`, busca en `specs/game-jam/<id>/`. Acepta `<id>/NN` o `game-jam/<id>/NN-slug`.
- **Rama** para specs de `game-jam`: `spec-<id>-NN-slug` (p. ej. `ranaria/01-ranaria-engine.md` → `spec-ranaria-01-ranaria-engine`) para evitar colisiones de numeración. Para el resto, `spec-NN-slug` como en `/spec-impl`. Los commits por paso (si `AutoCommitSteps: true`) usan esa misma base: `spec-<id>-NN-step-MM` o `spec-NN-step-MM`.
- **Validación de juego** (tras validar el estado, antes de crear la rama): el spec debe tratar de un juego con motor (`lib/games/<id>/`, entrada en `GAME_REGISTRY`). Si no, detente, indica que no es un spec de juego y sugiere `/spec-impl`. No crees rama ni toques código.
- Deduce el `<game-id>` del spec (nombre del motor/carpeta en `lib/games/`) y recuérdalo para la Fase 5.

## Fase 5 — Agentes post-implementación (en serie)

Solo cuando **todos los pasos del plan estén implementados y el usuario los haya confirmado**. Nunca en paralelo: `mobile-porter` debe auditar el estado final, incluido lo que deje `skin-designer`, y `game-performance-booster` mide el resultado final de ambos.

1. Si `AutoCommitSteps` es `false`, avisa de que los agentes trabajarán sobre cambios sin commitear y pide confirmación para lanzarlos. Si es `true`, sigue sin preguntar.
2. Reúne el contexto: ruta del spec, `<game-id>`, archivos tocados (`git status --short` y `git diff --stat`).
3. **Primer agente — `skin-designer`** (herramienta `Agent`, `subagent_type: "skin-designer"`, en primer plano, sin `run_in_background`). Prompt autocontenido: el spec y el `<game-id>` recién implementado, la lista de archivos tocados, y que aplique/valide las skins `classic`, `neon` y `retro` **solo a ese juego**, con contraste WCAG ≥ 3:1 y actualice `references/game-with-themes.md`. Espera su resultado.
4. Muestra al usuario un resumen breve del resultado. Si reporta fallo de `lint`/`build` o un bloqueo, **detente y pregunta** antes de seguir.
5. **Segundo agente — `mobile-porter`** (`subagent_type: "mobile-porter"`, primer plano), solo después de recibir el resultado del anterior. Prompt autocontenido: mismo contexto + resumen de `skin-designer`; que declare `touch` en la entrada del juego en `GAME_REGISTRY`, verifique `/games/<id>/play` en escritorio y móvil táctil (sin scroll en `/play`, objetivos táctiles, overflow) y actualice `references/mobile-audit.md`. Espera su resultado.
6. Muestra un resumen breve; si reporta fallo de `lint`/`build` o un bloqueo, **detente y pregunta**.
7. **Tercer agente — `game-performance-booster`** (`subagent_type: "game-performance-booster"`, primer plano), solo después del anterior. Prompt autocontenido: mismo contexto + resúmenes de `skin-designer` y `mobile-porter`; que audite `<game-id>` contra SPEC 12, lo mida con `npm run perf` (requiere build de producción levantado en `PERF_URL`; si no lo está, avisa al usuario) y actualice `references/game-performance.md`. Espera su resultado.
8. Cierre: resumen de los tres agentes (archivos tocados, hallazgos, qué quedó pendiente) y después el mensaje final de `/spec-impl` (verificar criterios de aceptación uno a uno, pasar el spec a "Implementado"). No hagas commits salvo `AutoCommitSteps: true` o petición explícita del usuario; nunca `push`.

Los agentes tienen sus propios límites (skin-designer no toca lógica de juego; mobile-porter no toca motores, skins ni Supabase; game-performance-booster no cambia reglas, skins ni Supabase). Si piden algo fuera de esos límites, anótalo para un spec aparte.
