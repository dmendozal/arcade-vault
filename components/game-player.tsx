"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Game } from "@/lib/games";
import { useSession } from "@/components/session-provider";
import { TouchControls } from "@/components/touch-controls";
import { getMyBestScore, submitScore } from "@/app/games/[id]/play/actions";
import { Avatar } from "@/components/avatar";
import {
  GAME_REGISTRY,
  type GameCanvasHandle,
  type RegisteredGame,
} from "@/lib/games/registry";
import {
  DEFAULT_SKIN,
  SKIN_LABELS,
  loadSkin,
  saveSkin,
  type SkinId,
} from "@/lib/games/skins";

const LIVES = 3;
const POINTS_PER_LEVEL = 2500;

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  // Juegos con motor real; el resto usa el simulador.
  const registered: RegisteredGame | undefined = Object.hasOwn(
    GAME_REGISTRY,
    game.id,
  )
    ? GAME_REGISTRY[game.id]
    : undefined;
  const canvasRef = useRef<GameCanvasHandle>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [engineLevel, setEngineLevel] = useState(1);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  // Solo invitados: null = sin editar (INVITADO). Con sesión el nombre es el del perfil.
  const [nameEdit, setNameEdit] = useState<string | null>(null);
  // Mejor marca del usuario en este juego: undefined = cargando, null = sin partidas guardadas.
  const [best, setBest] = useState<number | null | undefined>(undefined);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [skin, setSkin] = useState<SkinId>(DEFAULT_SKIN);
  const skins = registered?.skins ?? [];

  // Lee la skin guardada tras hidratar (localStorage solo existe en cliente).
  useEffect(() => {
    if (skins.length === 0) return;
    const saved = loadSkin(game.id);
    if (skins.includes(saved)) setSkin(saved); // eslint-disable-line react-hooks/set-state-in-effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  const chooseSkin = (next: SkinId) => {
    setSkin(next);
    saveSkin(game.id, next);
  };

  const name = user ? user.name : (nameEdit ?? "INVITADO");
  const level = registered
    ? engineLevel
    : 1 + Math.floor(score / POINTS_PER_LEVEL);

  useEffect(() => {
    // Los juegos con motor propio no usan el puntaje simulado.
    if (registered || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [registered, over, paused]);

  // "TU MEJOR MARCA": se consulta al abrir el modal de fin de partida (solo con sesión).
  const signedIn = !!user;
  useEffect(() => {
    if (!over || !signedIn) return;
    let active = true;
    getMyBestScore(game.id).then(({ best: b }) => {
      if (active) setBest(b);
    });
    return () => {
      active = false;
    };
  }, [over, signedIn, game.id]);

  const restart = () => {
    setBest(undefined);
    if (registered) {
      // El motor reinicia y notifica puntaje, vidas y nivel por sus callbacks.
      canvasRef.current?.restart();
    } else {
      setScore(0);
    }
    setPaused(false);
    setOver(false);
    setSaved(false);
    setSaveError(null);
  };

  const togglePause = (button: HTMLButtonElement) => {
    // Evita que Espacio vuelva a activar el botón enfocado durante el juego.
    button.blur();
    const next = !paused;
    setPaused(next);
    if (registered) {
      if (next) canvasRef.current?.pause();
      else canvasRef.current?.resume();
    }
  };

  const finish = (button: HTMLButtonElement) => {
    button.blur();
    if (registered) canvasRef.current?.endGame(); // dispara onGameOver
    else setOver(true);
  };

  const handleGameOver = (finalScore: number) => {
    setScore(finalScore);
    setPaused(false);
    setOver(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await submitScore({ gameId: game.id, name, score });
      if (result.ok) setSaved(true);
      else setSaveError(result.error);
    } catch {
      setSaveError("No se pudo guardar la puntuación. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="av-player fade-in">
      <div className="play-stage">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">
              {registered?.hasLives === false
                ? "—"
                : "♥ ".repeat(lives).trim() || "—"}
            </div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            className="btn yellow"
            onClick={(e) => togglePause(e.currentTarget)}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            className="btn magenta"
            onClick={(e) => finish(e.currentTarget)}
          >
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {registered ? (
            <registered.Canvas
              ref={canvasRef}
              skin={skin}
              onScore={setScore}
              onLives={setLives}
              onLevel={setEngineLevel}
              onGameOver={handleGameOver}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {registered && <TouchControls layout={registered.touch} />}
      </div>

      {skins.length > 0 && (
        <div className="gp-themer" role="group" aria-label="Skin">
          <span className="label">SKIN</span>
          {skins.map((id) => (
            <button
              key={id}
              type="button"
              className={`swatch skin-${id}${skin === id ? " active" : ""}`}
              aria-pressed={skin === id}
              onClick={(e) => {
                e.currentTarget.blur(); // Espacio no debe reactivar el chip
                chooseSkin(id);
              }}
            >
              <span className="dot" />
              {SKIN_LABELS[id]}
            </button>
          ))}
        </div>
      )}

      {registered?.controls}

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {user && (
              <div className="final-best">
                <span className="final-label">TU MEJOR MARCA</span>
                <span className="v">
                  {best === undefined
                    ? "…"
                    : (() => {
                        // Una vez guardada, la partida actual también cuenta.
                        const shown = saved ? Math.max(best ?? 0, score) : best;
                        return shown === null ? "—" : shown.toLocaleString("es-ES");
                      })()}
                </span>
              </div>
            )}
            {!saved ? (
              <div className="input-row">
                {user ? (
                  <div className="player-name" aria-label={`Jugador: ${user.name}`}>
                    <Avatar id={user.avatar} size={28} />
                    <span>{user.name}</span>
                  </div>
                ) : (
                  <input
                    value={name}
                    onChange={(e) =>
                      setNameEdit(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                    maxLength={10}
                    disabled={saving}
                  />
                )}
                <button
                  className="btn yellow"
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving
                    ? "GUARDANDO…"
                    : saveError
                      ? "REINTENTAR"
                      : "GUARDAR PUNTUACIÓN"}
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            {!saved && saveError && (
              <div
                role="alert"
                className="mono"
                style={{
                  color: "var(--magenta)",
                  fontSize: 12,
                  letterSpacing: "0.08em",
                  margin: "12px 0",
                }}
              >
                ▸ {saveError}
              </div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link
                href={`/hall-of-fame?game=${game.id}`}
                className="btn yellow"
              >
                VER RANKING
              </Link>
              <Link href="/library" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
