# SPEC 02 — Ranaria: mecánicas extra (tortugas, mosca y reloj de arena)

> **Status:** Borrador  
> **Depends on:** SPEC 05, SPEC 06, SPEC 07, SPEC 08, SPEC 09, Game Jam ranaria/01
> **Date:** 2026-11-29
> **Objective:** Ampliar el motor de Ranaria con tres mecánicas nuevas (tortugas que se sumergen, mosca bonus en los nidos y reloj de arena que devuelve tiempo) sin cambiar el catálogo ni el leaderboard.

---

## Por qué existe este spec

El spec 01 de esta carpeta dejó Ranaria jugable de principio a fin: carriles de carretera y río, 4 nidos, reloj de 30 s por rana, 3 vidas y 5 niveles, con un máximo de 7.000 puntos. Esa base es correcta pero previsible: los carriles solo cambian de velocidad entre niveles y el reloj es solo una barra que baja.

Este spec añade tres elementos que refuerzan el tema "contra reloj" sin tocar la estructura del motor: las tortugas del río se sumergen en ciclos (la plataforma deja de ser fiable), una mosca aparece un tiempo limitado en un nido libre (un riesgo que paga) y un reloj de arena en la mediana devuelve segundos a quien se arriesga a recogerlo. Las constantes y fórmulas del spec 01 no cambian, salvo el máximo de puntaje (de 7.000 a 11.000) y el contenido de `constants.ts` y de `engine.ts`.

No hay migración, ni cambios en `games`, en el registro, en `components/ranaria-canvas.tsx` ni en la capa de leaderboard: el motor sigue exponiendo la misma API y los mismos callbacks.

## Scope

**In:**

- **Tortugas que se sumergen.** Los carriles de tortugas (filas 4 y 2 de `LANES`) siguen un ciclo de `DIVE_PERIOD_MS = 6000` ms por grupo de tortugas, solo desde el nivel `DIVE_FROM_LEVEL = 2`. En el nivel 1 se comportan como en el spec 01 (siempre emergidas).
  - Fases del ciclo: emergida 3.500 ms, hundiéndose 800 ms (parpadea, sigue siendo segura), hundida 1.200 ms (no sostiene a la rana) y emergiendo 500 ms (segura).
  - Cada grupo `i` del carril tiene su propio desfase: `i × DIVE_PERIOD_MS / count` (2.000 ms entre grupos en la fila 4 y 1.500 ms en la fila 2).
  - Una rana sobre un grupo que pasa a la fase "hundida" se ahoga (`'water'`), igual que sobre agua libre.
- **Mosca bonus.** Una mosca aparece en un nido libre al azar durante `FLY_DURATION_MS = 5000` ms.
  - La primera aparece `FLY_FIRST_MS = 4000` ms después de empezar cada nivel; las siguientes, `FLY_INTERVAL_MS = 8000` ms después de que la anterior desaparezca o se recoja. Solo hay una mosca a la vez y nunca en un nido ocupado.
  - Ocupar el nido donde está la mosca suma `FLY_POINTS = 200` puntos además de los del nido (`50 + 5 × segundos`), y la mosca desaparece. Si el nido se ocupa sin mosca, no hay bonus.
  - El reloj de la mosca solo avanza en fase `'playing'` (no en pausa, muerte ni transición de nivel).
- **Reloj de arena.** Si en un intento el reloj baja a `CLOCK_TRIGGER_S = 15` s o menos y la rana aún no ha llegado a la mediana (`bestRow > 6`), aparece un reloj de arena en una columna al azar de la fila 6 durante `CLOCK_LIFETIME_MS = 6000` ms.
  - Máximo un reloj por intento; desaparece al reaparecer la rana, al morir o al terminar su vida útil.
  - Saltar a la fila 6 sobre la columna del reloj (`floor(x / 50)`) suma `CLOCK_BONUS_S = 8` s al reloj de la rana, con tope de `TIME_LIMIT_S = 30` s, y lo recoge.
- Dibujo con primitivas de canvas: tortugas con caparazón que parpadea al hundirse y desaparecen dejando una onda en el agua; mosca (cuerpo oscuro y alas claras) sobre el nido; reloj de arena amarillo sobre la mediana.
- Nuevas constantes en `lib/games/ranaria/constants.ts` y estado nuevo en el cierre del motor.
- Puntaje máximo posible actualizado a 11.000 puntos.

**Out of scope (para futuros specs):**

- Sonido, partículas, animación de salto y `prefers-reduced-motion` (spec 03 de esta carpeta): aquí los elementos aparecen y desaparecen sin efectos ni avisos sonoros.
- Más enemigos (serpientes, nutrias, cocodrilos), más bonus o power-ups.
- Cambios en vidas, reloj base, nidos, niveles, velocidades o puntajes del spec 01.
- Mostrar textos de puntaje flotante (`+200`) o contadores de la mosca o el reloj en el canvas.
- Migración, cambios en el catálogo, el registro, la cover o el leaderboard.
- Tests automatizados.

## Data model

```ts
// lib/games/ranaria/constants.ts (se añaden a las del spec 01)
export const DIVE_FROM_LEVEL = 2;
export const DIVE_PERIOD_MS = 6000;
export const DIVE_UP_MS = 3500;        // emergida: [0, 3500)
export const DIVE_SINKING_MS = 800;    // hundiéndose: [3500, 4300), segura y parpadeando
export const DIVE_DOWN_MS = 1200;      // hundida: [4300, 5500), no sostiene a la rana
export const DIVE_RISING_MS = 500;     // emergiendo: [5500, 6000), segura
export const FLY_FIRST_MS = 4000;
export const FLY_INTERVAL_MS = 8000;
export const FLY_DURATION_MS = 5000;
export const FLY_POINTS = 200;
export const CLOCK_TRIGGER_S = 15;
export const CLOCK_LIFETIME_MS = 6000;
export const CLOCK_BONUS_S = 8;
```

```ts
// lib/games/ranaria/lanes.ts (función pura nueva)
export type DivePhase = "up" | "sinking" | "down" | "rising";
// t = (diveClock + i × DIVE_PERIOD_MS / count) mod DIVE_PERIOD_MS
export function divePhase(t: number): DivePhase;
```

Convenciones:

- Estado nuevo dentro del cierre de `createRanariaEngine`, sin variables de módulo mutables: `diveClock` (ms, solo avanza en fase `'playing'`; se reinicia en `restart()`), `fly` (`{ nest: number; remaining: number } | null`), `flyTimer` (ms hasta la próxima aparición), `clock` (`{ col: number; remaining: number } | null`) y `clockSpawned` (booleano por intento).
- Fase de buceo del grupo `i` de un carril de tortugas: `t = (diveClock + i × DIVE_PERIOD_MS / count) mod DIVE_PERIOD_MS`; `up` si `t < 3500`, `sinking` si `t < 4300`, `down` si `t < 5500`, `rising` en otro caso. Si `level < DIVE_FROM_LEVEL` la fase es siempre `up`. Las duraciones suman 6.000 ms (`3500 + 800 + 1200 + 500`).
- Un grupo en fase `down` no cuenta como plataforma en la búsqueda del paso (1) del frame (el resto del orden del frame es el del spec 01); en las demás fases se comporta como en el spec 01, incluido el arrastre. Una rana sobre un grupo que entra en `down` encuentra el hueco en el frame siguiente y muere por `'water'`.
- Mosca: con `fly === null`, `flyTimer` baja `dt` por frame en fase `'playing'`; al llegar a 0 se elige un nido libre al azar (si no hay ninguno libre no aparece) y se crea `fly = { nest, remaining: FLY_DURATION_MS }`. `flyTimer` empieza en `FLY_FIRST_MS` al comenzar cada nivel (y en `restart()`) y se reinicia a `FLY_INTERVAL_MS` cuando la mosca desaparece o se recoge. Al ocupar un nido se suma `NEST_POINTS + TIME_BONUS_PER_S × floor(timeLeft)` y, si `fly.nest` es ese nido, también `FLY_POINTS`, en una sola llamada a `onScore`. Al completar el nivel la mosca se borra.
- Reloj de arena: cuando `timeLeft ≤ CLOCK_TRIGGER_S`, `!clockSpawned` y `frog.bestRow > ROW_MEDIAN`, se crea `clock = { col: entero aleatorio en [0, 15], remaining: CLOCK_LIFETIME_MS }` y `clockSpawned = true`. Al aterrizar la rana en la fila 6 con `floor(x / 50) === clock.col`, `timeLeft = min(TIME_LIMIT_S, timeLeft + CLOCK_BONUS_S)` y `clock = null`. `clock` y `clockSpawned` se reinician en cada reaparición y al completar el nivel.
- `Math.random` solo se usa dentro de `update` (elección del nido de la mosca y de la columna del reloj).
- Puntaje máximo posible: los 7.000 puntos del spec 01 más `20 × 200 = 4.000` de moscas (a lo sumo una por nido ocupado: 4 nidos × 5 niveles) dan **11.000** puntos. El reloj de arena no suma puntos y `timeLeft` nunca supera 30 s, así que la cota de `5 × 30 = 150` de bonus por tiempo del spec 01 sigue valiendo. Muy por debajo del CHECK de 1.000.000 de `scores`; el motor no necesita tope.
- Los callbacks no cambian: `onScore` al sumar, `onLives` al morir, `onLevel` al cambiar de nivel, `onGameOver` una sola vez.
- No hay migración; la migración `activate_ranaria_game` del spec 01 y los tipos generados quedan intactos.

## Implementation plan

1. Revisar `lib/games/ranaria/constants.ts`, `lanes.ts` y `engine.ts` del spec 01 (orden del frame, evaluación por fila y reinicios) y confirmar que los pasos del spec 01 están implementados. Verificación: `npm run lint` y `npx tsc --noEmit` pasan antes de empezar y `/games/ranaria/play` funciona.
2. Añadir las constantes nuevas a `constants.ts` y la función pura `divePhase` a `lanes.ts`. Verificación: typecheck y lint; `DIVE_UP_MS + DIVE_SINKING_MS + DIVE_DOWN_MS + DIVE_RISING_MS === DIVE_PERIOD_MS` (6.000) y `divePhase` devuelve `up` en 0, `sinking` en 3.500, `down` en 4.300 y `rising` en 5.500.
3. Implementar en `engine.ts` el buceo de tortugas: `diveClock`, fase por grupo, exclusión de los grupos `down` en la búsqueda de plataforma y dibujo (parpadeo al hundirse, onda en lugar de tortuga hundida). Verificación: en el nivel 1 las tortugas nunca se hunden; desde el nivel 2 cada grupo se hunde cada 6 s y una rana encima muere al entrar en `down`.
4. Implementar la mosca bonus: `fly`, `flyTimer`, elección de nido libre, bonus en la suma del nido, borrado al completar el nivel y dibujo. Verificación: aparece 4 s tras empezar el nivel en un nido libre, dura 5 s, no aparece en nidos ocupados, y ocupar su nido suma 200 extra en una sola actualización del HUD.
5. Implementar el reloj de arena: `clock`, `clockSpawned`, disparo a 15 s, recogida y dibujo. Verificación: aparece a 15 s si la rana no ha llegado a la fila 6, no aparece si ya la pisó, dura 6 s y recogerlo suma 8 s con tope de 30 s.
6. Asegurar que `pause()`, `restart()`, la muerte, la reaparición y la transición de nivel congelan o reinician los relojes nuevos como se describe. Verificación: durante `PAUSA` la mosca, el reloj de arena y las tortugas no avanzan; `JUGAR DE NUEVO` reinicia `diveClock`, mosca y reloj.
7. Probar en el navegador (Playwright MCP, capturas en `.playwright-screenshots/`): nivel 1 sin buceo, buceo desde el nivel 2, ahogarse al hundirse la tortuga, mosca recogida y perdida, reloj de arena recogido y expirado, tope de 30 s, pausa, jugar de nuevo y guardado de puntaje. Verificación final: `npm run lint` y `npm run build` sin errores ni errores de consola o hidratación.
8. Revisar que `CLAUDE.md` y `references/implemented-games.md` no contradicen el juego (el máximo de puntaje no se documenta allí). Verificación: sin cambios necesarios, o el texto corregido.

> Los pasos no escriben código de Next (solo el motor y el dibujo); si se toca `components/ranaria-canvas.tsx`, leer antes la guía relevante en `node_modules/next/dist/docs/`. Usar `/frontend-design` solo para el aspecto de la mosca y del reloj de arena si se retocan, según `CLAUDE.md`.

## Acceptance criteria

- [ ] En el nivel 1 las tortugas de las filas 4 y 2 nunca se hunden y se comportan como en el spec 01.
- [ ] Desde el nivel 2 cada grupo de tortugas sigue el ciclo de 6.000 ms (emergida 3.500, hundiéndose 800 con parpadeo, hundida 1.200, emergiendo 500) y los grupos de una misma fila están desfasados (2.000 ms en la fila 4 y 1.500 ms en la fila 2).
- [ ] Una rana sobre una tortuga que se hunde sigue a salvo durante la fase de parpadeo y muere ahogada al entrar en la fase hundida; un grupo hundido no sostiene a la rana aunque esté encima.
- [ ] La mosca aparece 4 s después de empezar cada nivel en un nido libre, permanece 5 s y reaparece 8 s después de desaparecer; nunca hay más de una ni aparece en un nido ocupado.
- [ ] Ocupar el nido con mosca suma `200 + 50 + 5 × segundos enteros restantes` en un único cambio del HUD; ocupar un nido sin mosca suma solo `50 + 5 × segundos`.
- [ ] Al completar el nivel desaparece la mosca y la primera del nivel siguiente tarda 4 s.
- [ ] Cuando el reloj de la rana llega a 15 s o menos y la rana aún no ha pisado la fila 6, aparece un reloj de arena en una columna de la mediana durante 6 s; si la rana ya pisó la fila 6 o ya hubo uno en ese intento, no aparece.
- [ ] Saltar a la fila 6 sobre la columna del reloj de arena suma 8 s al reloj de la rana sin superar 30 s y quita el reloj de arena; saltar a otra columna no lo recoge.
- [ ] Al morir, reaparecer o completar un nivel desaparece el reloj de arena y se permite uno nuevo en el siguiente intento.
- [ ] `PAUSA` congela el buceo, la mosca y el reloj de arena; `REANUDAR` continúa desde el mismo punto sin saltos; `JUGAR DE NUEVO` los reinicia.
- [ ] El puntaje nunca supera 11.000 en una partida completa (5 niveles, 20 moscas); las reglas y constantes del spec 01 (vidas, 30 s, velocidades, puntajes base) no cambian.
- [ ] Las mecánicas nuevas no rompen los criterios del spec 01 (salto, colisiones, nidos, niveles, guardado, un solo loop y listeners limpios al salir).
- [ ] `npm run lint` y `npm run build` terminan sin errores, sin errores de hidratación ni de consola en `/games/ranaria` y `/games/ranaria/play`.

## Decisions

- **Sí:** tres mecánicas nuevas (tortugas que se sumergen, mosca bonus y reloj de arena). Decisión por defecto, no discutida: las tres tocan el tema "contra reloj" (la plataforma caduca, el bonus caduca y el reloj se recupera) y se implementan solo con estado dentro del motor.
- **No:** cocodrilos, serpientes u otros enemigos. Descartado por defecto, no discutido: añaden entidades con colisiones propias y exceden este spec.
- **Sí:** buceo desde el nivel 2 (`DIVE_FROM_LEVEL = 2`). Decisión por defecto, no discutida: el nivel 1 sirve de aprendizaje y la dificultad crece con los niveles.
- **Sí:** ciclo de 6.000 ms con 800 ms de aviso (parpadeo) antes de hundirse. Decisión por defecto, no discutida: el aviso hace el buceo justo y legible sin sonido.
- **Sí:** desfase `i × DIVE_PERIOD_MS / count` entre grupos de un carril. Decisión por defecto, no discutida: con 1.200 ms hundidos y desfases de 1.500 ms o más nunca hay dos grupos de la misma fila hundidos a la vez.
- **Sí:** mosca de 5 s cada 8 s, 200 puntos, en un nido libre al azar. Decisión por defecto, no discutida: es un riesgo que paga más que el nido (50 + tiempo) sin romper el techo de puntaje (11.000).
- **Sí:** el reloj de la mosca solo avanza en fase `'playing'`. Decisión por defecto, no discutida: pausa y muerte no deben consumir su ventana.
- **Sí:** reloj de arena de +8 s con tope de 30 s, a lo sumo uno por intento y solo mientras la rana no ha pisado la mediana. Decisión por defecto, no discutida: el tope mantiene la cota de bonus por tiempo del spec 01 y la condición evita que aparezca cuando ya no sirve.
- **Sí:** el reloj de arena no suma puntos directamente. Decisión por defecto, no discutida: su valor es el tiempo extra, que ya se paga a 5 puntos por segundo al llegar a un nido.
- **Sí:** el máximo posible pasa de 7.000 a 11.000 puntos y no se añade tope al motor. Decisión por defecto, no discutida: sigue muy por debajo del CHECK de 1.000.000.
- **Sí:** sin migración ni cambios de catálogo, registro o API del motor. Decisión por defecto, no discutida: las mecánicas son internas y el leaderboard ya es genérico.
- **Sí:** sin textos flotantes ni sonido para las mecánicas nuevas. Decisión por defecto, no discutida: el feedback pertenece al spec 03.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| Strict Mode monta el motor dos veces y duplica loops o listeners | Estado encapsulado (incluidos `diveClock`, `fly` y `clock`), `destroy()` idempotente, criterio heredado del spec 01 |
| Teclas del juego hacen scroll o activan un botón enfocado | Sin cambios respecto al spec 01: `preventDefault` solo mientras se juega |
| Salto pendiente pegado al pausar o perder el foco | Sin cambios: se descarta en `pause()` y `blur`; la verificación del paso 6 incluye pausa con mosca y reloj de arena activos |
| Las tortugas se hunden sin aviso suficiente y el jugador siente injusticia | 800 ms de parpadeo antes de la fase hundida; duraciones en constantes, afinables en el paso 7 |
| Una rana sobre una tortuga que entra en `down` muere en el frame siguiente en lugar de en el mismo | Se acepta: el hueco se detecta en la búsqueda de plataforma del frame siguiente; la diferencia es de un frame (≤ 50 ms) y se documenta |
| La mosca nunca aparece porque no hay nido libre | Si no hay nido libre no aparece y el temporizador se reinicia a `FLY_INTERVAL_MS`; el último nido se ocupa sin mosca |
| El reloj de arena aparece en la columna justo bajo la rana y se recoge sin intención | Es un bonus legítimo; solo se recoge al saltar a la fila 6 en esa columna |
| Superar 30 s de reloj rompe la cota de puntaje | Tope explícito `min(TIME_LIMIT_S, timeLeft + CLOCK_BONUS_S)` y criterio de aceptación |
| Pausas largas desincronizan `diveClock` con la posición de las tortugas | Los relojes nuevos solo avanzan con `dt` limitado a 50 ms en fase `'playing'`, igual que los carriles |
| Los números de puntaje se desajustan respecto al spec 01 | El máximo se recalcula aquí (11.000) y se revisa en Decisions y Acceptance criteria |

## What is **not** in this spec

- Sonido, partículas, animación del salto, sacudida y `prefers-reduced-motion` (spec 03).
- Más enemigos, más bonus o power-ups.
- Cambios de reglas base, velocidades o puntajes del spec 01.
- Textos de puntaje flotante o contadores en el canvas.
- Controles táctiles, gamepad o soporte móvil.
- Cambios de esquema, catálogo, cover o leaderboard.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
