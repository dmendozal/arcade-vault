"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthHeader } from "@/components/auth-header";
import { createClient } from "@/lib/supabase/client";
import { PASSWORD_HINT, formatPasswordError, validatePassword } from "@/lib/auth";

type FieldErrors = Partial<Record<"password" | "confirm", string>>;

const REDIRECT_DELAY_MS = 2500;

export function ResetPasswordForm() {
  const router = useRouter();
  // El enlace del correo pasa por /auth/confirm, que deja la sesión de recuperación.
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!active) return;
        if (!data.session) router.replace("/forgot-password");
        else setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => router.replace("/"), REDIRECT_DELAY_MS);
    return () => clearTimeout(t);
  }, [done, router]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;

    const errors: FieldErrors = {};
    const missing = validatePassword(password);
    if (missing.length > 0) errors.password = formatPasswordError(missing);
    if (confirm !== password) errors.confirm = "Las contraseñas no coinciden.";
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setPending(true);
    const { error } = await createClient().auth.updateUser({ password });
    setPending(false);

    if (error) {
      if (error.code === "same_password")
        setFieldErrors({ password: "Elige una contraseña distinta a la anterior." });
      else if (error.code === "weak_password")
        setFieldErrors({ password: PASSWORD_HINT });
      else if (error.code === "session_not_found" || error.status === 401)
        router.replace("/forgot-password");
      else setFormError("No se pudo cambiar la contraseña. Inténtalo de nuevo.");
      return;
    }
    setDone(true);
  };

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <AuthHeader />

        {checking ? (
          <div className="auth-sent" role="status">
            <p>VERIFICANDO ENLACE…</p>
          </div>
        ) : done ? (
          <>
            <p className="form-notice" role="status">
              CONTRASEÑA ACTUALIZADA
            </p>
            <div className="auth-sent">
              <p>Ya puedes jugar con tu nueva contraseña. Te llevamos al vault…</p>
            </div>
            <Link
              href="/"
              className="btn lg"
              style={{ width: "100%", textAlign: "center" }}
            >
              IR AL VAULT
            </Link>
          </>
        ) : (
          <>
            <div className="auth-sent">
              <h3 className="neon-cyan">NUEVA CONTRASEÑA</h3>
              <p>Elige una contraseña nueva para tu cuenta.</p>
            </div>
            <form onSubmit={submit} noValidate>
              <div className="field">
                <label htmlFor="av-new-pass">Nueva contraseña</label>
                <input
                  id="av-new-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  aria-invalid={!!fieldErrors.password}
                  aria-describedby={
                    fieldErrors.password
                      ? "av-new-pass-hint av-new-pass-err"
                      : "av-new-pass-hint"
                  }
                />
                <span id="av-new-pass-hint" className="field-hint">
                  {PASSWORD_HINT}
                </span>
                {fieldErrors.password && (
                  <span id="av-new-pass-err" className="field-error">
                    {fieldErrors.password}
                  </span>
                )}
              </div>
              <div className="field">
                <label htmlFor="av-confirm-pass">Repite la contraseña</label>
                <input
                  id="av-confirm-pass"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  aria-invalid={!!fieldErrors.confirm}
                  aria-describedby={fieldErrors.confirm ? "av-confirm-pass-err" : undefined}
                />
                {fieldErrors.confirm && (
                  <span id="av-confirm-pass-err" className="field-error">
                    {fieldErrors.confirm}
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
                {pending ? "GUARDANDO…" : "GUARDAR CONTRASEÑA"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
