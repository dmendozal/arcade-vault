"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthHeader } from "@/components/auth-header";
import { createClient } from "@/lib/supabase/client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;

    const clean = email.trim();
    setFormError(null);
    if (!EMAIL_RE.test(clean)) {
      setEmailError("Introduce un correo válido.");
      return;
    }
    setEmailError(null);

    setPending(true);
    const { error } = await createClient().auth.resetPasswordForEmail(clean);
    setPending(false);

    if (error) {
      setFormError(
        error.code === "over_email_send_rate_limit"
          ? "Demasiados intentos. Espera unos minutos."
          : "No se pudo completar la operación. Inténtalo de nuevo.",
      );
      return;
    }
    // Mismo mensaje exista o no la cuenta: no se revela qué correos están registrados.
    setSent(true);
  };

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <AuthHeader />

        {sent ? (
          <>
            <div className="auth-sent">
              <h3 className="neon-cyan">REVISA TU CORREO</h3>
              <p>
                Si <strong>{email.trim()}</strong> tiene una cuenta, recibirás un
                enlace para elegir una contraseña nueva.
              </p>
            </div>
            <Link
              href="/login"
              className="btn ghost"
              style={{ width: "100%", textAlign: "center" }}
            >
              VOLVER AL ACCESO
            </Link>
          </>
        ) : (
          <>
            <div className="auth-sent">
              <h3 className="neon-cyan">RECUPERAR CONTRASEÑA</h3>
              <p>Escribe tu correo y te enviaremos un enlace para cambiarla.</p>
            </div>
            <form onSubmit={submit} noValidate>
              <div className="field">
                <label htmlFor="av-forgot-email">Correo electrónico</label>
                <input
                  id="av-forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jugador@vault.gg"
                  autoComplete="email"
                  aria-invalid={!!emailError}
                  aria-describedby={emailError ? "av-forgot-email-err" : undefined}
                />
                {emailError && (
                  <span id="av-forgot-email-err" className="field-error">
                    {emailError}
                  </span>
                )}
              </div>

              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}

              <button
                className="btn lg"
                type="submit"
                disabled={pending}
                style={{ width: "100%", marginTop: 8 }}
              >
                {pending ? "ENVIANDO…" : "ENVIAR ENLACE"}
              </button>
            </form>
            <Link
              href="/login"
              className="btn ghost"
              style={{ width: "100%", textAlign: "center", marginTop: 10 }}
            >
              VOLVER AL ACCESO
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
