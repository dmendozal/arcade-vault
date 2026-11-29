"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import {
  createFroggerEngine,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type FroggerCallbacks,
  type FroggerEngine,
} from "@/lib/games/frogger/engine";
import { DEFAULT_SKIN, type SkinId } from "@/lib/games/skins";

export interface FroggerCanvasHandle {
  pause: () => void;
  resume: () => void;
  restart: () => void;
  endGame: () => void;
}

interface FroggerCanvasProps extends FroggerCallbacks {
  ref?: Ref<FroggerCanvasHandle>;
  skin?: SkinId;
}

export function FroggerCanvas({
  ref,
  onScore,
  onLives,
  onLevel,
  onGameOver,
  skin = DEFAULT_SKIN,
}: FroggerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FroggerEngine | null>(null);

  // Los callbacks se leen desde una ref para no recrear el motor si cambian.
  const skinRef = useRef<SkinId>(skin);
  const callbacksRef = useRef<FroggerCallbacks>({});
  useEffect(() => {
    callbacksRef.current = { onScore, onLives, onLevel, onGameOver };
  });

  useImperativeHandle(ref, () => ({
    pause: () => engineRef.current?.pause(),
    resume: () => engineRef.current?.resume(),
    restart: () => engineRef.current?.restart(),
    endGame: () => engineRef.current?.endGame(),
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = createFroggerEngine(
      canvas,
      {
        onScore: (v) => callbacksRef.current.onScore?.(v),
        onLives: (v) => callbacksRef.current.onLives?.(v),
        onLevel: (v) => callbacksRef.current.onLevel?.(v),
        onGameOver: (v) => callbacksRef.current.onGameOver?.(v),
      },
      { skin: skinRef.current },
    );
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    skinRef.current = skin;
    engineRef.current?.setSkin(skin);
  }, [skin]);

  return (
    <canvas
      ref={canvasRef}
      width={WORLD_WIDTH}
      height={WORLD_HEIGHT}
      // El CRT es 4:3 y el mapa 8:7: se ajusta al alto y se centra con barras laterales.
      style={{
        position: "absolute",
        inset: 0,
        margin: "auto",
        height: "100%",
        width: "auto",
        maxWidth: "100%",
        objectFit: "contain",
      }}
    />
  );
}
