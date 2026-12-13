# Checklist de seguridad básico

Estado revisado el 2026-12-13 contra el código y el advisor de seguridad de Supabase (proyecto `emrhttofgulwnllfvvdn`). Resuelto con el SPEC 15 (`specs/15-security-hardening.md`).

## Hecho

- [x] **RLS habilitado** en `games`, `scores` y `profiles`. `game_stats` es una vista `security_invoker`, así que hereda la RLS de `scores`. Dónde: migraciones `create_games_table`, `create_scores_table`, `create_profiles_table`.
- [x] **Política de contraseña en el cliente** (2026-12-13): mínimo `PASSWORD_MIN` (8) con minúscula, mayúscula, número y símbolo; una regex por requisito (`PASSWORD_RULES`, `validatePassword` en `lib/auth.ts`). Se aplica en registro (`components/auth-form.tsx`) y en `components/reset-password-form.tsx`; el login no valida complejidad (las cuentas antiguas deben poder entrar).
- [x] **Headers de seguridad** (2026-12-13) en `next.config.ts`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: camera=(), microphone=(), geolocation=()` en todas las rutas, y `poweredByHeader: false`. La app no usa iframes, por lo que `DENY` es seguro. HSTS lo aplica el hosting en producción.
- [x] **`rls_auto_enable()` sin `execute` para `anon` y `authenticated`** (2026-12-13). Migración `revoke_rls_auto_enable_execute`. La función y el event trigger `ensure_rls` se conservan (una tabla nueva en `public` sigue naciendo con RLS); `/rest/v1/rpc/rls_auto_enable` responde `42501 permission denied`.
- [x] **Contraseña mínima de 8 y requisitos de caracteres en el servidor** (2026-12-13). Dashboard → Authentication → Sign In / Providers → Email: longitud mínima 8 y "Lowercase, uppercase letters, digits and symbols". Verificado con `signUp` directo contra `/auth/v1/signup`: `Ab#1`, `Ab#1xyz` y `Abcdefg1` dan `422 weak_password`.
- [x] **Rate limits de Auth revisados** (2026-12-13), sin cambios (valores por defecto): sign-ups y sign-ins 30 por 5 min por IP (360/h), correos 30/h, refrescos de token 150 por 5 min por IP, verificaciones de token 30 por 5 min por IP, intervalo mínimo por usuario 60 s.
- [x] **Protección de `/account` en el Proxy** (2026-12-13): sin sesión, `GET /account` responde `307` a `/login` desde `lib/supabase/proxy.ts` (`PROTECTED_PATHS`), conservando las cookies refrescadas. El guard de `app/account/page.tsx` se mantiene como verificación real.

## Aceptado (con motivo)

- **Leaked password protection** (`auth_leaked_password_protection`): descartado por plan (2026-12-13). Requiere el plan Pro o superior; el dashboard no permite activarlo. El advisor de seguridad seguirá mostrando este único warning hasta que se suba de plan. Para compensar, el servidor exige 8+ caracteres con los cuatro tipos de carácter.

## Fuera de alcance (spec aparte)

- **CSP**: con `cacheComponents` exige nonces y scripts inline.
- **Anti-trampa y rate limit en `scores`**: cualquiera con la publishable key puede insertar puntajes falsos; la defensa actual son los CHECKs y la RLS (ver `CLAUDE.md`, sección Supabase).

## Verificación periódica

- [ ] Ejecutar el advisor de seguridad de Supabase (`get_advisors` con `type: security`) tras cada migración y dejar 0 warnings, o documentar aquí por qué se aceptan (hoy: solo `auth_leaked_password_protection`, aceptado por plan).
