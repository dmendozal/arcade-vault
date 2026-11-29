# SPEC 10 — Controles táctiles para los juegos

> **Status:** Implementado  
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Date:** 2026-11-29
> **Nota:** la apariencia del gamepad (carcasa neón, A/B en fila con leyenda) cambió en el SPEC 11; este spec sigue definiendo el comportamiento.
> **Objective:** Hacer jugables en un móvil táctil los cuatro juegos con motor real (Asteroids, Tetris, Arkanoid y Snake) mediante un gamepad en pantalla estándar (el mismo diseño en todos los juegos: cruceta a la izquierda y botones A y B a la derecha), declarado por juego en `GAME_REGISTRY`, que emite eventos de teclado sintéticos y se muestra solo con `(hover: none) and (pointer: coarse)` en un layout vertical sin scroll.

---

## Por qué existe este spec

SPEC 05, 07, 08 y 09 dejaron fuera el soporte móvil: los cuatro motores solo escuchan teclado en `window` (Arkanoid también `mousemove`) y `components/game-player.tsx` muestra hoy el aviso "Este juego requiere teclado. En pantallas táctiles no se puede jugar." (`.touch-notice`, visible con `@media (pointer: coarse)`). Este spec elimina ese bloqueo.

Los motores no son uniformes: Asteroids y Tetris leen `e.code`, Arkanoid y Snake leen `e.key`. La opción de menor riesgo es no tocar los motores y que el gamepad despache `KeyboardEvent` con `key` y `code` en `window`, que es donde ya escuchan. Cada juego declara su propio layout de botones en el registro, igual que declara hoy su nota de controles, así que un juego nuevo con motor añade su gamepad en la misma entrada.

## Scope

**In:**

- Componente cliente `components/touch-controls.tsx` que pinta el gamepad a partir de un `TouchLayout` estándar y lo muestra solo con `@media (hover: none) and (pointer: coarse)` (CSS, sin detección en JS, sin riesgo de hidratación).
- Módulo `lib/games/touch.ts` con los tipos (`TouchLayout`, `TouchButton`) y los helpers que despachan `keydown`/`keyup` sintéticos en `window` con `key` y `code`.
- Gamepad estándar: el mismo diseño en todos los juegos (cruceta de cuatro direcciones a la izquierda, botones A y B a la derecha). Cada juego declara solo los botones que usa; los demás se muestran atenuados y no responden.
- Campo nuevo `touch: TouchLayout` en `RegisteredGame` y una entrada por juego en `GAME_REGISTRY`:
  - Asteroids: cruceta `←` `→` (mantener, girar) y `↑` (mantener, propulsar); A = `Espacio` disparar (mantener).
  - Tetris: cruceta `←` `→` `↓` (mantener con auto-repetición); A = rotar (`↑`, toque) y B = caída rápida (`Espacio`, toque).
  - Arkanoid: cruceta `←` `→` (mantener).
  - Snake: cruceta de cuatro direcciones (toque).
- Multitoque: mover y disparar a la vez en Asteroids (un `pointerId` por botón).
- Liberación segura de teclas: `pointerup`, `pointercancel`, `lostpointercapture`, `blur`, `visibilitychange` y desmontaje del componente sueltan toda tecla mantenida (sin teclas pegadas).
- Layout vertical para móvil sin scroll: HUD compacto y gamepad debajo del CRT, todo dentro de la altura visible (`.play-stage` con `100dvh`); el canvas toma el espacio que sobra manteniendo 4:3. Márgenes y relleno reducidos en `≤ 640px` y `env(safe-area-inset-bottom)`.
- Botones de al menos 56 × 56 px, `touch-action: none`, sin selección de texto ni menú contextual al mantener pulsado, y `touch-action: none` sobre `.crt-screen` para que el scroll de la página no se dispare jugando.
- Sustituir el aviso `.touch-notice` (ya no es cierto) y ocultar `.controls-note` (teclas) en táctiles.
- Actualizar `CLAUDE.md` y `references/implemented-games.md` solo si procede.

**Out of scope (para futuros specs):**

- Gestos sobre el canvas (deslizar en Snake, arrastrar la pala de Arkanoid, toques para rotar en Tetris).
- Layout horizontal (landscape) con el gamepad a los lados; en horizontal el gamepad queda bajo el canvas igual que en vertical.
- Pantalla completa, bloqueo de orientación y API de vibración (`navigator.vibrate`).
- Gamepad físico (Gamepad API) y teclado virtual para el modal de guardado (se usa el teclado nativo del móvil).
- Cambios en la lógica de los motores, en el esquema de Supabase o en el leaderboard.
- Móvil para los mocks con reproductor simulado (no tienen controles).
- Menú, biblioteca, home y resto de la plataforma: su responsive no se revisa aquí salvo `/games/[id]/play`.
- Tests automatizados.

## Data model

```ts
// lib/games/touch.ts
export interface TouchKey {
  key: string;  // KeyboardEvent.key  (lo leen Arkanoid y Snake)
  code: string; // KeyboardEvent.code (lo leen Asteroids y Tetris)
}

export type TouchMode =
  | "tap"     // keydown al pulsar y keyup inmediato al soltar
  | "hold"    // keydown al pulsar, keyup al soltar (una sola vez)
  | "repeat"; // keydown al pulsar y keydown con repeat: true cada REPEAT_MS tras REPEAT_DELAY_MS

export interface TouchButton {
  id: string;        // estable, p. ej. "left", "fire"
  label: string;     // texto visible, p. ej. "◀", "FUEGO"
  ariaLabel: string; // en español: "Girar a la izquierda"
  input: TouchKey;
  mode: TouchMode;
}

export type DpadDirection = "up" | "down" | "left" | "right";
export type ActionSlot = "a" | "b";

// Gamepad estándar: mismo diseño en todos los juegos; cada juego declara solo
// los botones que usa y el resto se muestra atenuado.
export interface TouchLayout {
  dpad: Partial<Record<DpadDirection, TouchButton>>;
  actions: Partial<Record<ActionSlot, TouchButton>>;
}

export const REPEAT_DELAY_MS = 170;
export const REPEAT_MS = 60;

export function pressKey(input: TouchKey, repeat?: boolean): void;   // dispatchEvent(keydown) en window
export function releaseKey(input: TouchKey): void;                   // dispatchEvent(keyup) en window
```

```ts
// lib/games/registry.ts (campo nuevo en RegisteredGame)
touch: TouchLayout;

// Ejemplo (Snake): cruceta de cuatro direcciones, sin botones de acción
touch: {
  dpad: {
    up:    { id: "up",    label: "▲", ariaLabel: "Arriba",    input: { key: "ArrowUp",    code: "ArrowUp" },    mode: "tap" },
    left:  { id: "left",  label: "◀", ariaLabel: "Izquierda", input: { key: "ArrowLeft",  code: "ArrowLeft" },  mode: "tap" },
    right: { id: "right", label: "▶", ariaLabel: "Derecha",   input: { key: "ArrowRight", code: "ArrowRight" }, mode: "tap" },
    down:  { id: "down",  label: "▼", ariaLabel: "Abajo",     input: { key: "ArrowDown",  code: "ArrowDown" },  mode: "tap" },
  },
  actions: {},
},
```

Convenciones:

- Los eventos sintéticos llevan siempre `key` y `code`, `bubbles: true` y `cancelable: true`; la barra espaciadora es `{ key: " ", code: "Space" }`.
- `TouchControls` crea un `Map<pointerId, TouchButton>` por botón y usa `setPointerCapture` para que soltar fuera del botón libere la tecla.
- La auto-repetición (`mode: "repeat"`) usa un temporizador por botón, cancelado al soltar y al desmontar; el primer `keydown` es inmediato y los siguientes llevan `repeat: true`.
- El componente no conoce el juego: recibe el `TouchLayout` por props desde `game-player.tsx`.
- El gamepad no tiene estado de juego ni persistencia; el único estado es qué botones están pulsados (en refs, no en estado de React).
- Visibilidad solo por CSS: `.touch-controls { display: none }` y `@media (hover: none) and (pointer: coarse) { .touch-controls { display: flex } }`. Los botones no declarados por el juego se renderizan como `<span class="tc-btn tc-off" aria-hidden>` (atenuados, sin eventos).

## Implementation plan

1. Leer en `node_modules/next/dist/docs/01-app/` las guías de Client Components y efectos en el navegador (según `AGENTS.md`) y revisar `components/game-player.tsx`, `lib/games/registry.ts` y el tratamiento de `e.repeat` en `lib/games/tetris/engine.ts`, `lib/games/snake/engine.ts` y `lib/games/asteroids/engine.ts`. Verificación: notas escritas antes de tocar código, incluida la decisión de si Tetris necesita `mode: "repeat"` o acepta `keydown` simple (cierra el único dato abierto del spec).
2. Crear `lib/games/touch.ts` con los tipos, las constantes y `pressKey`/`releaseKey`. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; desde la consola del navegador, `window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", code: "ArrowLeft" }))` mueve la pala de Arkanoid en `/games/arkanoid/play`.
3. Crear `components/touch-controls.tsx` (`"use client"`): botones con Pointer Events, captura de puntero, multitoque, modos `tap`/`hold`/`repeat`, liberación en `pointercancel`, `lostpointercapture`, `blur`, `visibilitychange` y desmontaje. Verificación: typecheck y lint; montar y desmontar repetidamente no deja temporizadores ni teclas pegadas.
4. Añadir `touch` a `RegisteredGame` y las cuatro entradas en `GAME_REGISTRY` (Asteroids, Tetris, Arkanoid, Snake). Verificación: `npx tsc --noEmit` falla si falta `touch` en alguna entrada; los mocks no necesitan entrada.
5. Integrar en `components/game-player.tsx`: renderizar `<TouchControls layout={registered.touch} />` bajo el CRT y quitar el aviso `.touch-notice`. Verificación: en escritorio no cambia nada visible (el gamepad está oculto); `npm run lint` sin errores.
6. CSS en `app/globals.css`: `.touch-controls` (cruceta 3 × 3 con CSS grid por `data-dir`, botones A y B por `data-slot`, botones ≥ 56 px, estados `:active`, `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`), reducir `.av-player` y `.crt` a `≤ 640px`, ocultar `.controls-note` con `(hover: none) and (pointer: coarse)`, `.play-stage` con la altura visible, `touch-action: none` en `.crt-screen` y `padding-bottom: env(safe-area-inset-bottom)`. Pasar el diseño de los botones por `/frontend-design` (según `CLAUDE.md`) y respetar las skins (`classic`, `neon`, `retro`): el gamepad usa los tokens del portal, no los colores de la skin. Verificación: a 390 × 672 con `hover: none` y `pointer: coarse` se ve el gamepad bajo el CRT sin scroll vertical ni horizontal.
7. Probar en el navegador con Playwright MCP emulando móvil táctil (`hasTouch` + `isMobile`, 390 × 844 y 360 × 740; capturas en `.playwright-screenshots/`): jugar una partida corta en cada juego solo con toques, incluido mover y disparar a la vez en Asteroids, soltar el dedo fuera del botón y pulsar `PAUSA` con un botón mantenido. Verificación final: `npm run lint` y `npm run build` sin errores ni errores de consola o hidratación.
8. Actualizar `CLAUDE.md` (sección "Estado del proyecto": soporte táctil con gamepad por juego declarado en el registro, `lib/games/touch.ts`, `components/touch-controls.tsx`, y que el aviso de teclado ya no existe). Verificación: el texto refleja el estado final.

> Antes de escribir código de Next (pasos 3 y 5), leer la guía correspondiente en `node_modules/next/dist/docs/`.

## Acceptance criteria

- [ ] Con `(hover: none) and (pointer: coarse)`, `/games/<id>/play` de `asteroids`, `tetris`, `arkanoid` y `serpentina` muestra el gamepad bajo el CRT y ya no muestra "Este juego requiere teclado".
- [ ] Con puntero fino (escritorio), el gamepad no se ve ni recibe foco, la nota de teclas sigue visible y los juegos se comportan igual que antes.
- [ ] Cada botón del gamepad mide al menos 56 × 56 px y tiene `aria-label` en español.
- [ ] Snake: tocar `▲` `◀` `▶` `▼` cambia la dirección, no hay giro de 180° y la página no hace scroll.
- [ ] Arkanoid: mantener `◀` o `▶` mueve la pala de forma continua y al soltar se detiene.
- [ ] Asteroids: mantener `◀`/`▶` gira, mantener `▲` propulsa y `FUEGO` dispara; girar y disparar a la vez con dos dedos funciona.
- [ ] Tetris: `◀` `▶` `▼` mueven la pieza y se repiten al mantener pulsado (primer paso inmediato, repetición tras 170 ms cada 60 ms); rotar rota una vez por toque y `CAÍDA` baja la pieza de golpe una vez por toque.
- [ ] Soltar el dedo fuera del botón, cancelar el toque o pulsar `PAUSA` con un botón mantenido no deja ninguna tecla pegada al reanudar.
- [ ] Cambiar de pestaña (`visibilitychange`) o salir de la página y volver no deja teclas ni temporizadores del gamepad anterior.
- [ ] Deslizar o tocar sobre el canvas no hace scroll ni zoom de la página.
- [ ] El gamepad se ve completo sin hacer scroll vertical en un viewport de 390 × 672 (altura visible típica de un móvil con barras del navegador); el canvas mantiene 4:3 y no hay scroll horizontal a 360 px ni a 390 px. En viewports muy bajos el canvas se reduce antes que el gamepad.
- [ ] Los cuatro juegos muestran el mismo gamepad (cruceta + A/B); los botones que el juego no usa aparecen atenuados y no responden.
- [ ] El gamepad no aparece con puntero fino aunque la ventana sea estrecha (solo con `(hover: none) and (pointer: coarse)`).
- [ ] Con el modal "FIN DEL JUEGO" abierto, escribir las iniciales con el teclado nativo funciona y el gamepad no envía teclas al input.
- [ ] `PAUSA`, `REANUDAR`, `FIN`, `JUGAR DE NUEVO` y el selector de skin son pulsables con el dedo (≥ 44 px de alto) en 390 × 844.
- [ ] El gamepad es legible y mantiene contraste ≥ 3:1 con las tres skins (`classic`, `neon`, `retro`) de Asteroids, Arkanoid y Snake.
- [ ] Los motores no cambian: `git diff` sobre `lib/games/*/engine.ts` está vacío.
- [ ] `npm run lint` y `npm run build` terminan sin errores, sin errores de hidratación ni de consola en las cuatro rutas `/games/<id>/play`.

## Decisions

- **Sí:** gamepad en pantalla por juego, declarado en `GAME_REGISTRY`. Decisión del usuario; Asteroids exige varias entradas simultáneas que los gestos no cubren bien.
- **No:** gestos sobre el canvas (swipe, arrastre de pala) ni gamepad + gestos. Descartados por el usuario; si se quieren, van en otro spec.
- **Sí:** entran los cuatro juegos con motor real. Decisión del usuario; el catálogo jugable debe ser consistente en móvil.
- **Sí:** layout vertical con el canvas arriba y el gamepad debajo, sin pedir rotar el móvil. Decisión del usuario; no hace falta bloquear orientación.
- **No:** layout horizontal con gamepad a los lados ni aviso de rotación. Descartados por el usuario.
- **Sí:** mostrar el gamepad con `(hover: none) and (pointer: coarse)` y retirar el aviso de teclado. Decisión del usuario; solo debe aparecer en móvil, no en escritorio con ventana estrecha ni en portátiles híbridos con ratón.
- **Sí:** un gamepad estándar con el mismo diseño en todos los juegos (cruceta + botones A y B), con los botones no usados atenuados. Decisión del usuario, tomada al probar en un móvil real; sustituye a los layouts distintos por juego (`left`/`right` con `area`).
- **Sí:** el reproductor móvil cabe en la altura visible (`.play-stage` con `100dvh`) para que el gamepad se vea sin scroll. Decisión del usuario, tomada al probar en un móvil real; el canvas cede espacio, no el gamepad.
- **No:** interruptor manual "mostrar controles táctiles" en escritorio. Descartado por el usuario.
- **Sí:** emitir `KeyboardEvent` sintéticos con `key` y `code` en `window` en lugar de modificar los motores. Decisión por defecto, no discutida: los motores ya escuchan ahí, difieren en `key` vs `code` y esto deja cero cambios en `lib/games/*/engine.ts`; los motores además ya ignoran teclas fuera de partida.
- **Sí:** visibilidad por CSS puro, sin `matchMedia` en JS. Decisión por defecto, no discutida: evita desajustes de hidratación y reutiliza la técnica del aviso actual.
- **Sí:** Pointer Events con captura de puntero (no `touchstart`/`touchend`). Decisión por defecto, no discutida: un único camino para multitoque, cancelación y soltar fuera del botón.
- **Sí:** tres modos (`tap`, `hold`, `repeat`) por botón. Decisión por defecto, no discutida: Snake y las acciones de Tetris son discretas, Asteroids y Arkanoid leen teclas mantenidas y los desplazamientos de Tetris necesitan repetición como el teclado físico.
- **Sí:** el gamepad usa los tokens del portal y no cambia con la skin del juego. Decisión por defecto, no discutida: las skins son solo de dibujo en canvas (`@skin-designer`) y el gamepad vive fuera.
- **Sí:** arrastre de la pala de Arkanoid fuera de este spec; los botones `◀` `▶` bastan. Decisión por defecto, no discutida: es lo que implica elegir gamepad y no gestos.
- **Sí:** los motores y su `mousemove` no se tocan. Decisión por defecto, no discutida: un toque ya genera eventos de ratón compatibles, pero no se depende de ellos.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| Los motores filtran eventos por `isTrusted`, por `e.repeat` o leen solo `key` o solo `code` | Los eventos llevan `key` y `code`; el paso 1 revisa `e.repeat` en cada motor y el paso 2 comprueba el envío manual desde la consola |
| Teclas pegadas si se pierde el `pointerup` (cambio de app, notificación, `PAUSA`) | Liberar en `pointercancel`, `lostpointercapture`, `blur`, `visibilitychange` y desmontaje; criterio de aceptación explícito |
| Tetris no se repite al mantener `◀`/`▶`/`▼` | `mode: "repeat"` emite `keydown` con `repeat: true`; si el motor descarta `repeat`, el paso 1 decide emitir `keydown` completos |
| Playwright MCP no emula `(pointer: coarse)` solo con `browser_resize` | El paso 7 crea un contexto con `hasTouch` e `isMobile` (p. ej. con `browser_run_code_unsafe`); si no es posible, se verifica con el emulador de dispositivos de Chrome y se anota en el spec |
| El botón recibe foco y `Espacio` lo reactiva o desplaza la página | `preventDefault` en `pointerdown`, `tabIndex={-1}` en el gamepad y quitar el foco, como ya hace el reproductor con el resto de botones |
| Doble toque rápido hace zoom en iOS o el mantener pulsado abre el menú contextual | `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y `onContextMenu` con `preventDefault` en los botones |
| La barra inferior del navegador móvil o el notch tapan el gamepad | `padding-bottom: env(safe-area-inset-bottom)` y revisión del paso 7 en 390 × 844 y 360 × 740 |
| El canvas queda pequeño por los márgenes del reproductor | Reducir `.av-player` y `.crt` a `≤ 640px`; criterio de aceptación con ancho mínimo de 340 px |
| Un dedo mantenido durante el modal de fin dispara teclas en el input de iniciales | Los motores ya ignoran teclas fuera de partida y el gamepad queda bajo el modal; criterio de aceptación explícito |
| Un juego futuro con motor olvida declarar su gamepad | `touch` es obligatorio en `RegisteredGame`; el compilador lo exige |

## What is **not** in this spec

- Gestos sobre el canvas (swipe, arrastre de pala, toques para rotar).
- Layout horizontal con gamepad lateral, pantalla completa y bloqueo de orientación.
- Vibración háptica y Gamepad API.
- Cambios en los motores, el esquema de Supabase o el leaderboard.
- Revisión responsive del resto de la plataforma (home, biblioteca, ranking, about).
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
