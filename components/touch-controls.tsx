"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import {
  REPEAT_DELAY_MS,
  REPEAT_MS,
  pressKey,
  releaseKey,
  type ActionSlot,
  type DpadDirection,
  type TouchButton,
  type TouchLayout,
} from "@/lib/games/touch";

const DPAD_ORDER: DpadDirection[] = ["up", "left", "right", "down"];
const ACTION_ORDER: ActionSlot[] = ["b", "a"];

// Flechas de la cruceta (paths de references/gamepad-assets/gamepad.html).
const ARROW_PATHS: Record<DpadDirection, string> = {
  up: "M12 4 L20 16 L4 16 Z",
  right: "M8 4 L20 12 L8 20 Z",
  down: "M4 8 L20 8 L12 20 Z",
  left: "M16 4 L16 20 L4 12 Z",
};

// Gamepad en pantalla. Emite KeyboardEvent sintéticos en `window` (ver
// lib/games/touch.ts). Su visibilidad la decide solo el CSS con (hover: none) and (pointer: coarse).

interface ActivePress {
  button: TouchButton;
  element: HTMLButtonElement;
  delayTimer?: number;
  repeatTimer?: number;
}

// pointerId → botón que ese dedo mantiene pulsado.
type ActiveMap = Map<number, ActivePress>;

const isButtonDown = (active: ActiveMap, id: string) =>
  [...active.values()].some((p) => p.button.id === id);

// `data-pressed` se fija en el DOM (sin estado de React) para que el estado
// pulsado no dependa de `:active`, poco fiable con preventDefault en táctil.
function startPress(
  active: ActiveMap,
  pointerId: number,
  button: TouchButton,
  element: HTMLButtonElement,
) {
  // Un pointerId que sigue en el mapa es un dedo cuyo pointerup se perdió: se
  // suelta antes de aceptar la nueva pulsación para no dejarla bloqueada.
  if (active.has(pointerId)) stopPress(active, pointerId);
  if (isButtonDown(active, button.id)) return;
  const press: ActivePress = { button, element };
  active.set(pointerId, press);
  element.setAttribute("data-pressed", "");
  pressKey(button.input);
  if (button.mode === "repeat") {
    press.delayTimer = window.setTimeout(() => {
      pressKey(button.input, true);
      press.repeatTimer = window.setInterval(
        () => pressKey(button.input, true),
        REPEAT_MS,
      );
    }, REPEAT_DELAY_MS);
  }
}

function stopPress(active: ActiveMap, pointerId: number) {
  const press = active.get(pointerId);
  if (!press) return; // idempotente: pointerup y lostpointercapture llegan juntos
  window.clearTimeout(press.delayTimer);
  window.clearInterval(press.repeatTimer);
  active.delete(pointerId);
  press.element.removeAttribute("data-pressed");
  releaseKey(press.button.input);
}

function releaseAll(active: ActiveMap) {
  for (const pointerId of [...active.keys()]) stopPress(active, pointerId);
}

export function TouchControls({ layout }: { layout: TouchLayout }) {
  const activeRef = useRef<ActiveMap>(new Map());

  // Suelta toda tecla mantenida si la página pierde el foco o se oculta, y al
  // desmontar (sin teclas pegadas ni temporizadores huérfanos).
  useEffect(() => {
    const active = activeRef.current;
    const release = () => releaseAll(active);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") release();
    };
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", onVisibility);
      release();
    };
  }, []);

  const handleDown = (e: PointerEvent<HTMLButtonElement>, button: TouchButton) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault(); // sin foco: Espacio no debe reactivar el botón
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Puntero ya inactivo: el pointerup/cancel posterior libera igualmente.
    }
    startPress(activeRef.current, e.pointerId, button, e.currentTarget);
  };

  const handleUp = (e: PointerEvent<HTMLButtonElement>) =>
    stopPress(activeRef.current, e.pointerId);

  const renderButton = (
    button: TouchButton | undefined,
    slot: { dir?: DpadDirection; action?: ActionSlot },
  ) => {
    const key = slot.dir ?? slot.action;
    // Botón que el juego no usa: se muestra atenuado para mantener el mismo diseño.
    if (!button) {
      const off = (
        <span
          key={slot.action ? undefined : key}
          className="tc-btn tc-off"
          data-dir={slot.dir}
          data-slot={slot.action}
          aria-hidden="true"
        />
      );
      if (!slot.action) return off;
      return (
        <div key={key} className="tc-action" data-slot={slot.action}>
          {off}
        </div>
      );
    }
    const btn = (
      <button
        key={slot.action ? undefined : key}
        type="button"
        tabIndex={-1}
        className="tc-btn"
        data-dir={slot.dir}
        data-slot={slot.action}
        aria-label={button.ariaLabel}
        onPointerDown={(e) => handleDown(e, button)}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onLostPointerCapture={handleUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {slot.dir ? (
          <svg className="tc-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d={ARROW_PATHS[slot.dir]} fill="currentColor" />
          </svg>
        ) : (
          <>
            <span className="tc-ring" aria-hidden="true" />
            <span className="tc-letter" aria-hidden="true">
              {slot.action?.toUpperCase()}
            </span>
          </>
        )}
      </button>
    );
    if (!slot.action) return btn;
    return (
      <div key={key} className="tc-action" data-slot={slot.action}>
        {btn}
        <span className="tc-caption" aria-hidden="true">
          {button.label}
        </span>
      </div>
    );
  };

  return (
    <div
      className="touch-controls"
      role="group"
      aria-label="Controles táctiles"
      tabIndex={-1}
    >
      <div className="tc-dpad">
        {DPAD_ORDER.map((dir) => renderButton(layout.dpad[dir], { dir }))}
        <span className="tc-hub" aria-hidden="true">
          <span className="tc-gem" />
        </span>
      </div>
      <div className="tc-actions">
        {ACTION_ORDER.map((action) => renderButton(layout.actions[action], { action }))}
      </div>
    </div>
  );
}
