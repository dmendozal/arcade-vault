"use client";

import { useState, type FormEvent } from "react";
import { updateProfile } from "@/app/account/actions";
import { Avatar } from "@/components/avatar";
import { useSession } from "@/components/session-provider";
import { useSignOut } from "@/components/use-sign-out";
import { PLAYER_NAME_ERRORS, validatePlayerName } from "@/lib/auth";
import { AVATARS, AVATAR_LABELS, type AvatarId } from "@/lib/avatars";

interface AccountProfileProps {
  email: string;
  initialName: string;
  initialAvatar: AvatarId;
}

export function AccountProfile({ email, initialName, initialAvatar }: AccountProfileProps) {
  const { refreshProfile } = useSession();
  const { run: signOut, pending: signingOut, error: signOutError } = useSignOut();

  // Last saved values: the header shows these, the form edits `name` / `avatar`.
  const [saved, setSaved] = useState({ name: initialName, avatar: initialAvatar });
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarId>(initialAvatar);
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const [pending, setPending] = useState(false);
  // Once the session is closed, stop showing profile data while "/" loads.
  const [leaving, setLeaving] = useState(false);

  const dirty = name.trim().toUpperCase() !== saved.name || avatar !== saved.avatar;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    setNotice(false);
    setFormError(null);
    setAvatarError(null);

    const check = validatePlayerName(name);
    if (!check.ok) {
      setNameError(PLAYER_NAME_ERRORS[check.error]);
      return;
    }
    setNameError(null);

    setPending(true);
    const result = await updateProfile({ playerName: name, avatar });
    setPending(false);

    if (!result.ok) {
      setNameError(result.errors.playerName ?? null);
      setAvatarError(result.errors.avatar ?? null);
      setFormError(result.errors.form ?? null);
      return;
    }
    setSaved({ name: result.playerName, avatar: result.avatar });
    setName(result.playerName);
    setAvatar(result.avatar);
    setNotice(true);
    await refreshProfile(); // updates the nav without reloading
  };

  const closeSession = async () => {
    const { ok } = await signOut();
    if (ok) setLeaving(true);
  };

  if (leaving) {
    return (
      <p className="account-leaving" role="status">
        Cerrando sesión…
      </p>
    );
  }

  return (
    <>
      <section className="account-card" aria-labelledby="account-name">
        <Avatar id={saved.avatar} size={112} className="account-card-avatar" />
        <div className="account-card-info">
          <h1 id="account-name" className="neon-cyan">
            {saved.name}
          </h1>
          <p className="account-card-email">{email}</p>
        </div>
        <div className="account-card-actions">
          <button
            type="button"
            className="btn ghost"
            disabled={signingOut}
            onClick={() => void closeSession()}
          >
            {signingOut ? "CERRANDO…" : "CERRAR SESIÓN"}
          </button>
          {signOutError && (
            <p role="alert" className="field-error">
              {signOutError}
            </p>
          )}
        </div>
      </section>

      <section className="account-section" aria-labelledby="account-edit-title">
        <h2 id="account-edit-title">Editar perfil</h2>
        <form onSubmit={submit} noValidate className="account-form">
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="field">
            <label htmlFor="av-account-name">Nombre de jugador</label>
            <input
              id="av-account-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNotice(false);
              }}
              autoComplete="nickname"
              spellCheck={false}
              aria-invalid={!!nameError}
              aria-describedby={nameError ? "av-account-name-err" : "av-account-name-hint"}
            />
            {nameError ? (
              <span id="av-account-name-err" className="field-error" role="alert">
                {nameError}
              </span>
            ) : (
              <span id="av-account-name-hint" className="field-hint">
                Hasta 10 caracteres: letras, números, _ y -. Se guarda en mayúsculas.
              </span>
            )}
          </div>

          <fieldset className="avatar-picker" aria-describedby={avatarError ? "av-avatar-err" : undefined}>
            <legend>Avatar</legend>
            <div className="avatar-grid">
              {AVATARS.map((id) => (
                <label key={id} className="avatar-option">
                  <input
                    type="radio"
                    name="avatar"
                    value={id}
                    checked={avatar === id}
                    onChange={() => {
                      setAvatar(id);
                      setNotice(false);
                    }}
                    className="av-visually-hidden"
                  />
                  <Avatar id={id} size={56} />
                  <span>{AVATAR_LABELS[id]}</span>
                </label>
              ))}
            </div>
            {avatarError && (
              <span id="av-avatar-err" className="field-error" role="alert">
                {avatarError}
              </span>
            )}
          </fieldset>

          <div className="account-form-actions">
            <button type="submit" className="btn" disabled={pending || !dirty}>
              {pending ? "GUARDANDO…" : "GUARDAR CAMBIOS"}
            </button>
            {notice && (
              <span className="form-notice-inline" role="status">
                PERFIL ACTUALIZADO
              </span>
            )}
          </div>
        </form>
      </section>
    </>
  );
}
