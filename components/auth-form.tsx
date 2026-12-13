"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthHeader } from "@/components/auth-header";
import { useSession } from "@/components/session-provider";
import { createClient } from "@/lib/supabase/client";
import {
  PASSWORD_HINT,
  PLAYER_NAME_MAX,
  formatPasswordError,
  normalizePlayerName,
  validatePassword,
} from "@/lib/auth";

type Tab = "in" | "up";
type OAuthProvider = "google" | "github";
type FieldErrors = Partial<Record<"name" | "email" | "password", string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_ERROR = "No se pudo completar la operación. Inténtalo de nuevo.";

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useSession();
  const urlError = searchParams.get("error");

  const [tab, setTab] = useState<Tab>("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [redirecting, setRedirecting] = useState<OAuthProvider | null>(null);
  // Email awaiting confirmation: shows the "REVISA TU CORREO" screen.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resend, setResend] = useState<"idle" | "sending" | "sent">("idle");

  // Already signed in: nothing to do here.
  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  const switchTab = (next: Tab) => {
    setTab(next);
    setFieldErrors({});
    setFormError(null);
    setUnconfirmed(false);
  };

  const resendConfirmation = async (target: string) => {
    setResend("sending");
    setFormError(null);
    const { error } = await createClient().auth.resend({
      type: "signup",
      email: target,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    if (error) {
      setResend("idle");
      setFormError(GENERIC_ERROR);
      return;
    }
    setResend("sent");
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;

    const cleanEmail = email.trim();
    const errors: FieldErrors = {};
    if (!EMAIL_RE.test(cleanEmail)) errors.email = "Introduce un correo válido.";
    if (tab === "in") {
      if (!password) errors.password = "Introduce tu contraseña.";
    } else {
      const cleanName = name.trim();
      if (!cleanName) errors.name = "El nombre de jugador es obligatorio.";
      else if (cleanName.length > PLAYER_NAME_MAX)
        errors.name = `Máximo ${PLAYER_NAME_MAX} caracteres.`;
      const missing = validatePassword(password);
      if (missing.length > 0) errors.password = formatPasswordError(missing);
    }
    setFieldErrors(errors);
    setFormError(null);
    setUnconfirmed(false);
    if (Object.keys(errors).length > 0) return;

    setPending(true);
    const supabase = createClient();

    if (tab === "in") {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      setPending(false);
      if (error) {
        if (error.code === "email_not_confirmed") setUnconfirmed(true);
        else if (error.code === "invalid_credentials")
          setFormError("Correo o contraseña incorrectos.");
        else setFormError(GENERIC_ERROR);
        return;
      }
      router.replace("/");
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { player_name: normalizePlayerName(name) },
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
      },
    });
    setPending(false);
    if (error) {
      if (error.code === "weak_password")
        setFieldErrors({ password: PASSWORD_HINT });
      else if (error.code === "over_email_send_rate_limit")
        setFormError("Demasiados intentos. Espera unos minutos.");
      else setFormError(GENERIC_ERROR);
      return;
    }
    // With email confirmation on there is no session yet; if one exists, go in.
    if (data.session) router.replace("/");
    else {
      setResend("idle");
      setSentTo(cleanEmail);
    }
  };

  const signInWithProvider = async (provider: OAuthProvider) => {
    if (redirecting || pending) return;
    setRedirecting(provider);
    setFormError(null);
    // Success redirects the browser to the provider, so there is nothing to do after it.
    const { error } = await createClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/`,
      },
    });
    if (error) {
      setRedirecting(null);
      setFormError(GENERIC_ERROR);
    }
  };

  const playAsGuest = () => router.push("/");

  const header = <AuthHeader />;

  if (sentTo) {
    return (
      <div className="av-auth-wrap fade-in">
        <div className="auth-card">
          {header}
          <div className="auth-sent">
            <h3 className="neon-cyan">REVISA TU CORREO</h3>
            <p>
              Te hemos enviado un enlace de confirmación a{" "}
              <strong>{sentTo}</strong>. Ábrelo para activar tu cuenta y entrar.
            </p>
          </div>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          {resend === "sent" && (
            <p className="form-notice" role="status">
              CORREO REENVIADO
            </p>
          )}
          <button
            type="button"
            className="btn lg"
            style={{ width: "100%" }}
            disabled={resend === "sending"}
            onClick={() => resendConfirmation(sentTo)}
          >
            {resend === "sending" ? "ENVIANDO…" : "REENVIAR CORREO"}
          </button>
          <button
            type="button"
            className="btn ghost"
            style={{ width: "100%", marginTop: 10 }}
            onClick={() => {
              setSentTo(null);
              switchTab("in");
            }}
          >
            VOLVER
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        {header}

        <div className="auth-tabs">
          <button
            type="button"
            className={tab === "in" ? "on" : ""}
            onClick={() => switchTab("in")}
          >
            INICIAR SESIÓN
          </button>
          <button
            type="button"
            className={tab === "up" ? "on" : ""}
            onClick={() => switchTab("up")}
          >
            CREAR CUENTA
          </button>
        </div>

        {urlError === "confirm" && (
          <p className="form-error" role="alert">
            El enlace de confirmación no es válido o ya se usó. Solicita uno
            nuevo.
          </p>
        )}

        {urlError === "oauth" && (
          <p className="form-error" role="alert">
            No se pudo iniciar sesión con el proveedor. Inténtalo de nuevo.
          </p>
        )}

        <form onSubmit={submit} noValidate>
          {tab === "up" && (
            <div className="field slide-in">
              <label htmlFor="av-name">Nombre de jugador</label>
              <input
                id="av-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="px_kai"
                autoComplete="nickname"
                aria-invalid={!!fieldErrors.name}
                aria-describedby={fieldErrors.name ? "av-name-err" : undefined}
              />
              {fieldErrors.name && (
                <span id="av-name-err" className="field-error">
                  {fieldErrors.name}
                </span>
              )}
            </div>
          )}
          <div className="field">
            <label htmlFor="av-email">Correo electrónico</label>
            <input
              id="av-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jugador@vault.gg"
              autoComplete="email"
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? "av-email-err" : undefined}
            />
            {fieldErrors.email && (
              <span id="av-email-err" className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="av-pass">Contraseña</label>
            <input
              id="av-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={tab === "in" ? "current-password" : "new-password"}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={
                [
                  tab === "up" ? "av-pass-hint" : null,
                  fieldErrors.password ? "av-pass-err" : null,
                ]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
            />
            {tab === "up" && (
              <span id="av-pass-hint" className="field-hint">
                {PASSWORD_HINT}
              </span>
            )}
            {fieldErrors.password && (
              <span id="av-pass-err" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          {tab === "in" && (
            <div className="auth-forgot">
              <Link href="/forgot-password">¿OLVIDASTE TU CONTRASEÑA?</Link>
            </div>
          )}

          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          {unconfirmed && (
            <div className="form-error" role="alert">
              Tu correo aún no está confirmado. Revisa tu bandeja o reenvía el
              enlace.
              <button
                type="button"
                className="btn ghost"
                style={{ width: "100%", marginTop: 10 }}
                disabled={resend === "sending"}
                onClick={() => resendConfirmation(email.trim())}
              >
                {resend === "sending" ? "ENVIANDO…" : "REENVIAR CORREO"}
              </button>
              {resend === "sent" && (
                <span className="form-notice-inline" role="status">
                  CORREO REENVIADO
                </span>
              )}
            </div>
          )}

          <button
            className="btn lg"
            type="submit"
            disabled={pending}
            style={{ width: "100%", marginTop: 8 }}
          >
            {pending
              ? "ENVIANDO…"
              : tab === "in"
                ? "ENTRAR AL VAULT"
                : "CREAR CUENTA"}
          </button>
        </form>

        <button
          type="button"
          className="btn ghost"
          style={{ width: "100%", marginTop: 10 }}
          onClick={playAsGuest}
        >
          JUGAR COMO INVITADO
        </button>

        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <button
            className="btn ghost"
            type="button"
            disabled={pending || redirecting !== null}
            onClick={() => signInWithProvider("google")}
          >
            {redirecting === "google" ? "REDIRIGIENDO…" : "◆ \u00a0GOOGLE"}
          </button>
          <button
            className="btn ghost"
            type="button"
            disabled={pending || redirecting !== null}
            onClick={() => signInWithProvider("github")}
          >
            {redirecting === "github" ? "REDIRIGIENDO…" : "▣ \u00a0GITHUB"}
          </button>
        </div>

        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}
