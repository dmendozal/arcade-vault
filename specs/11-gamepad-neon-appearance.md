# SPEC 11 — Apariencia neón del gamepad táctil

> **Status:** Aprobado  
> **Depends on:** SPEC 10
> **Date:** 2026-11-29
> **Objective:** Cambiar solo la apariencia del gamepad táctil de los juegos con motor para que coincida con la referencia `references/gamepad-assets/` (Gamepad MK-II: carcasa neón, cruceta con flechas SVG y gema central, botones A y B redondos en fila), manteniendo el comportamiento, los tamaños táctiles (≥ 56 px) y el layout sin scroll del SPEC 10.

---

## Por qué existe este spec

El SPEC 10 dejó un gamepad funcional pero plano: teclas rectangulares con glifos de texto (`◀ ▶ ▲ ▼`), botones de acción en diagonal con el texto del juego dentro (`FUEGO`, `CAÍDA`…) y sin carcasa. El usuario aportó `references/gamepad-assets/` (`gamepad.html` standalone y `gamepad-neon.png`) con el diseño que quiere: carcasa con degradado, borde interior y textura de puntos; cruceta con teclas 3D, flechas SVG y una gema cian pulsante en el centro; botones A (magenta) y B (cian) circulares con brillo y anillo punteado al pulsar.

Los colores de la referencia (`#00f5ff`, `#ff006e`, fondo `#0a0a0f`, fuentes Press Start 2P y JetBrains Mono) ya son los tokens del portal (`--cyan`, `--magenta`, `--pixel`, `--mono`), así que el cambio es CSS más un ajuste del marcado de `components/touch-controls.tsx`. La lógica de entrada (Pointer Events, modos `tap`/`hold`/`repeat`, liberación de teclas) no cambia.

La referencia no se importa tal cual: `gamepad.html` es una página con su propio `:root` y su propio JS; aquí se porta el aspecto a las clases `tc-*` existentes.

## Scope

**In:**

- Carcasa compacta alrededor de cruceta y botones, copiada de `.gp` de la referencia: degradado `#1c1c28 → #0c0c14`, borde cian tenue, borde interior (`::before`), textura de puntos (`::after`), sombras e inset. Padding reducido respecto a la referencia para que quepa en 390 × 672.
- Cruceta: teclas con degradado oscuro, borde tenue, sombra inferior 3D y flecha SVG por dirección (arriba, abajo, izquierda, derecha); centro con el `hub` y la gema cian en forma de rombo con pulso (`pulse-led`). Teclas de 56 × 56 px (no los 46 px de la referencia).
- Estado pulsado de la cruceta: la tecla baja 3 px, texto y borde cian, fondo oscuro-cian, brillo interior y exterior, y la flecha con `drop-shadow` cian.
- Botones A y B: círculos de 70 px (no los 64 px de la referencia), borde `2px solid currentColor`, relleno con brillo especular y degradado radial, sombra inferior y resplandor de color, letra en Press Start 2P con `text-shadow` de neón. A = magenta, B = cian.
- Disposición de A y B en fila, como la referencia: B a la izquierda y A a la derecha, centrados verticalmente (sustituye la diagonal actual).
- Estado pulsado de A/B: baja 4 px y se encoge (`scale(0.97)`), resplandor mayor y anillo punteado exterior (`.tc-ring`) visible.
- Leyenda bajo cada botón de acción declarado con la acción del juego (`button.label`: `FUEGO`, `ROTAR`, `CAÍDA`…), en fuente pequeña. El botón dentro muestra solo la letra `A` o `B`.
- Botones no declarados por el juego: mismo sitio y forma nuevos, atenuados y sin respuesta (como hoy), sin leyenda.
- Indicador de pulsado fiable en táctil: `components/touch-controls.tsx` fija el atributo `data-pressed` en el botón al empezar y al terminar la pulsación (en el DOM, sin estado de React), en lugar de depender solo de `:active`.
- `prefers-reduced-motion: reduce` desactiva el pulso de la gema y las transiciones del gamepad.
- Capturas comparativas con Playwright (`.playwright-screenshots/`) entre `gamepad.html` y el portal.
- Actualizar `CLAUDE.md` (párrafo de controles táctiles) y el estado de `specs/10-touch-controls.md` solo si procede (ver paso 6).

**Out of scope (para futuros specs):**

- Cambios de comportamiento: modos `tap`/`hold`/`repeat`, multitoque, liberación de teclas, `GAME_REGISTRY` y `lib/games/touch.ts` (los tipos no cambian).
- Resaltado del gamepad con el teclado físico (WASD, Z/J, X/K) y mostrar el gamepad en escritorio: sigue visible solo con `(hover: none) and (pointer: coarse)`.
- Que el gamepad cambie con la skin del juego (`classic`, `neon`, `retro`): usa los colores del portal.
- Usar `gamepad-neon.png` como imagen o `gamepad.html` como componente: es solo referencia visual.
- Pantalla horizontal con el gamepad a los lados, hápticos y gestos sobre el canvas.
- Cambios en los motores, skins, Supabase o el leaderboard, y tests automatizados.

## Data model

Esta feature no introduce datos nuevos. Los tipos de `lib/games/touch.ts` (`TouchLayout`, `TouchButton`) no cambian.

Cambios de significado, sin cambiar tipos:

- `TouchButton.label` de las acciones A/B pasa a ser la **leyenda** bajo el botón (el botón muestra la letra del slot). Los valores del registro (`FUEGO`, etc.) se conservan.
- `TouchButton.label` de la cruceta (`◀ ▶ ▲ ▼`) deja de pintarse: la flecha es un SVG elegido por `data-dir`. El `ariaLabel` sigue en español en todos los botones.

Marcado resultante de `TouchControls` (clases existentes más las nuevas):

```tsx
<div className="touch-controls" role="group" aria-label="Controles táctiles" tabIndex={-1}>
  <div className="tc-dpad">
    <button className="tc-btn" data-dir="up" aria-label="Arriba" ...><svg className="tc-arrow" .../></button>
    {/* left, right, down igual; los no declarados: <span className="tc-btn tc-off" aria-hidden /> */}
    <span className="tc-hub" aria-hidden><span className="tc-gem" /></span>
  </div>
  <div className="tc-actions">
    <div className="tc-action" data-slot="b">
      <button className="tc-btn" data-slot="b" aria-label="…"><span className="tc-ring" /><span className="tc-letter">B</span></button>
      <span className="tc-caption" aria-hidden>CAÍDA</span>
    </div>
    {/* a igual */}
  </div>
</div>
```

La carcasa es el propio `.touch-controls` (no hay contenedor nuevo).

## Implementation plan

1. Leer `references/gamepad-assets/gamepad.html` y la guía de Client Components en `node_modules/next/dist/docs/01-app/` (según `AGENTS.md`); revisar `components/touch-controls.tsx` y el bloque `/* ===== touch controls (SPEC 10) ===== */` de `app/globals.css` (líneas ~1830–1988). Verificación: lista escrita de qué clases `tc-*` se conservan, cuáles se añaden (`tc-arrow`, `tc-gem`, `tc-ring`, `tc-letter`, `tc-action`, `tc-caption`) y qué reglas de la referencia se portan.
2. Ajustar `components/touch-controls.tsx`: flecha SVG por dirección (paths de la referencia), `tc-gem` dentro de `tc-hub`, botones A/B con `tc-ring` y `tc-letter` (letra del slot) envueltos en `tc-action` con `tc-caption` (solo si el juego declara el botón), y `data-pressed` fijado/retirado en `startPress`/`stopPress`/`releaseAll` sin estado de React. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; en escritorio no cambia nada visible.
3. Reescribir en `app/globals.css` las reglas de `.touch-controls`, `.tc-dpad`, `.tc-hub`, `.tc-actions` y `.tc-btn` dentro del `@media (hover: none) and (pointer: coarse)` existente: carcasa (con `::before`/`::after`), teclas 3D de la cruceta, botones circulares A/B en fila (B a la izquierda), leyendas, estados `[data-pressed]` y `:active`, `.tc-off` atenuado, keyframes `tc-pulse-led` y `@media (prefers-reduced-motion: reduce)`. Mantener tamaños ≥ 56 px, `touch-action: none` y `user-select: none`. Pasar los ajustes que la referencia no cubra (versión compacta, ancho de 360 px) por `/frontend-design` (según `CLAUDE.md`). Verificación: a 390 × 672 con `hover: none` y `pointer: coarse` se ve la carcasa completa bajo el CRT.
4. Reajustar el layout móvil del reproductor (`.play-stage`, `.crt`, `@media (max-width: 360px)`) por la altura extra de carcasa y leyendas. Verificación: sin scroll vertical ni horizontal a 390 × 672, 390 × 844 y 360 × 740, y el canvas mantiene 4:3.
5. Verificar con Playwright MCP en un contexto `hasTouch` + `isMobile` (`browser_run_code_unsafe` si hace falta), con capturas en `.playwright-screenshots/`: (a) `references/gamepad-assets/gamepad.html` y el portal lado a lado en los cuatro juegos (`asteroids`, `tetris`, `arkanoid`, `serpentina`), (b) pulsado de cada botón, (c) mover y disparar a la vez en Asteroids, (d) soltar fuera del botón, y (e) las tres skins. Verificación final: `npm run lint` y `npm run build` sin errores ni errores de consola o hidratación.
6. Actualizar `CLAUDE.md` (párrafo de "Controles táctiles (SPEC 10)": referencia visual `references/gamepad-assets/`, carcasa neón, A/B en fila con leyenda, `data-pressed`) y añadir una nota en `specs/10-touch-controls.md` que remita a este spec para la apariencia. Verificación: el texto refleja el estado final.

> Antes de escribir código de Next (paso 2), leer la guía correspondiente en `node_modules/next/dist/docs/`.

## Acceptance criteria

- [ ] Con `(hover: none) and (pointer: coarse)`, el gamepad de `asteroids`, `tetris`, `arkanoid` y `serpentina` tiene carcasa con degradado, borde interior, textura de puntos y brillo cian, equivalente visualmente a `gamepad-neon.png`.
- [ ] La cruceta muestra teclas con flecha SVG y, en el centro, el `hub` con la gema cian en forma de rombo.
- [ ] A y B son círculos de 70 px en fila (B a la izquierda, A a la derecha), A magenta y B cian, con la letra `A` o `B` dentro.
- [ ] Cada botón de acción declarado muestra bajo él la leyenda de la acción del juego (`FUEGO` en Asteroids, `ROTAR` y `CAÍDA` en Tetris) y los no declarados no tienen leyenda.
- [ ] Las leyendas son `aria-hidden` y cada botón conserva su `aria-label` en español.
- [ ] Todas las teclas de la cruceta y los botones A/B miden al menos 56 × 56 px.
- [ ] Al pulsar un botón (probado con toque real y con `pointerdown` simulado) recibe `data-pressed` y muestra el estado pulsado (cruceta: baja 3 px y resplandor cian con flecha brillante; A/B: baja 4 px, resplandor mayor y anillo punteado); al soltar, al cancelar y al soltar fuera del botón, `data-pressed` desaparece.
- [ ] Los botones no declarados por el juego siguen atenuados, sin respuesta y sin `data-pressed`.
- [ ] Con `prefers-reduced-motion: reduce` la gema no pulsa.
- [ ] Con puntero fino (escritorio) el gamepad sigue oculto y la nota de teclas sigue visible, aunque la ventana sea estrecha.
- [ ] El gamepad completo se ve sin scroll vertical a 390 × 672, 390 × 844 y 360 × 740, sin scroll horizontal a 360 px y 390 px, y el canvas mantiene 4:3.
- [ ] El comportamiento de los SPEC 10 no cambia: mantener `◀`/`▶` en Arkanoid mueve la pala, mover y disparar a la vez funciona en Asteroids, Tetris repite `◀` `▶` `▼` y no queda ninguna tecla pegada al soltar.
- [ ] Contraste ≥ 3:1 de flechas, letras, bordes y leyendas contra el fondo de la carcasa.
- [ ] `git diff` sobre `lib/games/` está vacío (motores, skins, registro y `touch.ts` sin cambios).
- [ ] `npm run lint` y `npm run build` terminan sin errores, sin errores de hidratación ni de consola en las cuatro rutas `/games/<id>/play`.

## Decisions

- **Sí:** copiar el aspecto de `references/gamepad-assets/` (carcasa, cruceta con gema, A/B circulares) como diseño del gamepad. Decisión del usuario.
- **Sí:** A y B en fila, B a la izquierda, como la referencia. Decisión del usuario; sustituye la diagonal del SPEC 10 y ahorra altura.
- **Sí:** letra `A`/`B` dentro del botón y la acción del juego como leyenda pequeña debajo. Decisión del usuario; mantiene el aspecto de la referencia sin perder en móvil la información de `FUEGO`/`ROTAR`/`CAÍDA` (la nota de teclas está oculta en táctil).
- **Sí:** carcasa incluida, con padding compacto. Decisión del usuario; sigue siendo necesario que el gamepad quepa sin scroll.
- **Sí:** mantener teclas ≥ 56 px y A/B de 70 px en lugar de los 46/64 px de la referencia. Decisión del usuario; respeta el criterio de accesibilidad del SPEC 10.
- **No:** importar `gamepad.html` ni usar `gamepad-neon.png` como imagen. Decisión por defecto, no discutida: la referencia tiene su propio `:root` y JS, y el gamepad debe seguir siendo el componente React que ya emite las teclas.
- **No:** resaltado con teclado físico (WASD, Z/J, X/K) de la referencia. Decisión por defecto, no discutida: el gamepad solo existe en táctil y no es parte del aspecto pedido.
- **Sí:** colores del portal (`--cyan`, `--magenta`) y no los de la skin del juego. Decisión por defecto, no discutida: coinciden con los de la referencia y mantienen la regla del SPEC 10.
- **Sí:** `data-pressed` fijado desde el componente además de `:active`. Decisión por defecto, no discutida: con `preventDefault` en `pointerdown` y captura de puntero, `:active` no es fiable en todos los navegadores móviles, y la referencia ya usa una clase `.on` además de `:active`.
- **Sí:** el campo `label` de la cruceta se deja en el registro sin pintarse, y los tipos y el registro no se tocan. Decisión por defecto, no discutida: evita modificar `lib/games/` en un spec solo de apariencia.
- **Sí:** el pulso de la gema respeta `prefers-reduced-motion`. Decisión por defecto, no discutida: la referencia lo anima siempre.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| La carcasa y las leyendas suman altura y el gamepad deja de caber sin scroll en 390 × 672 | Padding compacto y leyendas pequeñas; el canvas cede espacio, no el gamepad (como en el SPEC 10); criterio de aceptación con tres viewports |
| Teclas de 56 px y A/B de 70 px más la carcasa no caben a 360 px de ancho | Reducir el `gap` y el padding de la carcasa en `max-width: 360px`; criterio de aceptación sin scroll horizontal a 360 px |
| `:active` no se aplica en iOS con `preventDefault` en `pointerdown` | `data-pressed` desde el componente, probado en el paso 5 |
| `data-pressed` se queda puesto si se pierde el `pointerup` | Retirarlo en el mismo camino que libera la tecla (`stopPress`, `releaseAll`); criterio de aceptación sobre soltar fuera y cancelar |
| `box-shadow` y `drop-shadow` múltiples penalizan el rendimiento en móviles modestos y compiten con el bucle del juego | Sombras solo en estado pulsado para los filtros; sin animaciones salvo la gema; revisar fluidez en el paso 5 |
| Las leyendas en español largas no caben bajo el botón de 70 px | Fuente pequeña y `white-space: nowrap`; revisar las leyendas reales de los cuatro juegos en el paso 5 |
| Contraste bajo de flechas, borde o leyendas sobre la carcasa oscura | Usar `--ink-dim` o más claro y comprobar ≥ 3:1 en el paso 5 |
| Regresión del comportamiento al tocar `touch-controls.tsx` | Solo cambia el marcado y `data-pressed`; criterio de aceptación con los comportamientos del SPEC 10 y `git diff` vacío sobre `lib/games/` |

## What is **not** in this spec

- Cambios en el comportamiento del gamepad, el registro, `lib/games/touch.ts` o los motores.
- Resaltado con teclado físico y gamepad en escritorio.
- Gamepad que cambie con la skin del juego.
- Layout horizontal, pantalla completa, hápticos y gestos sobre el canvas.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
