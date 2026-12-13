# SPEC 15 — Endurecimiento de seguridad básico (headers, `rls_auto_enable`, política de contraseña y Auth)

> **Status:** Implementado  
> **Depends on:** SPEC 04, SPEC 13, SPEC 14
> **Date:** 2026-12-13
> **Objective:** Cerrar los pendientes de `references/security/security-checklist.md` (headers de seguridad, `execute` de `rls_auto_enable()` revocado, protección optimista de `/account` en el Proxy y configuración de Auth) y exigir una contraseña fuerte, validada con regex en el cliente y por Supabase en el servidor, dejando el advisor de seguridad en 0 warnings o con los aceptados documentados.

---

## Por qué existe este spec

La revisión del 2026-12-13 (`references/security/security-checklist.md`) dejó tres frentes abiertos: la app no envía headers de seguridad (ni `X-Content-Type-Options` ni protección contra clickjacking), el advisor de Supabase marca 3 warnings (`rls_auto_enable()` invocable por `/rest/v1/rpc/rls_auto_enable` como `anon` y `authenticated`, y leaked password protection desactivada) y la contraseña mínima de 8 solo se valida en el cliente, sin exigir ninguna complejidad. Son cambios pequeños y de bajo riesgo; se agrupan en un spec para cerrarlos y dejar la verificación periódica como regla.

## Scope

**In:**

- `next.config.ts`: `headers()` con `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: camera=(), microphone=(), geolocation=()` para todas las rutas (`/(.*)`), y `poweredByHeader: false`.
- Migración `revoke_rls_auto_enable_execute`: `revoke execute on function public.rls_auto_enable() from public, anon, authenticated;`. La función y el event trigger `ensure_rls` se conservan.
- Protección de rutas con el Proxy de Next.js (`proxy.ts` + `lib/supabase/proxy.ts`): sin sesión, una petición a `/account` se redirige a `/login` antes de renderizar, como comprobación optimista. Se mantiene el guard de la propia página (`app/account/page.tsx`), que sigue siendo la verificación real. Se sigue el patrón de la guía oficial (`export function proxy(request)` + `export const config = { matcher }`, convención de Next 16); la lista de rutas privadas vive en una constante (`PROTECTED_PATHS`) para añadir más sin tocar la lógica.
- Política de contraseña en el cliente (`lib/auth.ts`): mínimo `PASSWORD_MIN` (8) caracteres y al menos una minúscula, una mayúscula, un dígito y un símbolo del set de Supabase Auth, cada requisito con su propia expresión regular. Se aplica en la pestaña "CREAR CUENTA" de `components/auth-form.tsx` y en `components/reset-password-form.tsx`; **no** en "INICIAR SESIÓN", que solo exige que no esté vacía.
- UI de la política: pista fija bajo el campo de contraseña (registro y reset) con los requisitos; al enviar, si no se cumplen, error por campo (`field-error`, `aria-invalid`, `aria-describedby`) que enumera lo que falta (p. ej. "Falta: una mayúscula, un símbolo.") y **no** se llama a `signUp` ni a `updateUser`. El `weak_password` del servidor muestra el mismo texto de requisitos.
- Pasos manuales en el dashboard de Supabase (los hace el usuario; el MCP no los cubre):
  - Authentication → Password security: activar leaked password protection; si el plan no lo permite, se acepta el warning y se documenta.
  - Authentication → Sign In / Providers → Email: contraseña mínima de 8 y "Password requirements" = "Lowercase, uppercase letters, digits and symbols (recommended)".
  - Authentication → Rate Limits: revisar el límite de sign-ups/sign-ins por IP, mantener el valor por defecto si es razonable y anotar el valor vigente.
- Actualizar `references/security/security-checklist.md`: marcar lo hecho con fecha, anotar el valor del rate limit y, si aplica, leaked password protection como descartado por plan.
- Actualizar `CLAUDE.md`: headers en la descripción de `next.config.ts`, `rls_auto_enable` con `execute` revocado en la sección Supabase, la política de contraseña (`validatePassword` en `lib/auth.ts`, configuración del dashboard), el redirect de `/account` en el Proxy (`PROTECTED_PATHS`) y la regla de ejecutar `get_advisors` (`type: security`) tras cada migración.

**Out of scope (para futuros specs):**

- CSP (con `cacheComponents` exige nonces y scripts inline).
- HSTS desde la app (lo aplica el hosting en producción).
- Anti-trampa y rate limit en `scores`.
- Cambiar otras políticas RLS, CHECKs o funciones existentes.
- Validar la complejidad en el login u obligar a las cuentas existentes con contraseña débil a cambiarla.
- Medidor de fuerza o checklist en vivo de la contraseña.
- Cambio de contraseña desde `/account`.
- Tests automatizados.

## Data model

Sin tablas ni columnas nuevas. En `lib/auth.ts` (utilidades puras, compartidas por ambos formularios):

```ts
export type PasswordRequirement = "length" | "lowercase" | "uppercase" | "digit" | "symbol";

// One regex per requirement so the UI can list exactly what is missing.
// Symbols: the ASCII set Supabase Auth accepts, so client and server agree.
export const PASSWORD_RULES: Record<PasswordRequirement, RegExp> = {
  length: new RegExp(`^.{${PASSWORD_MIN},}$`, "u"),
  lowercase: /[a-z]/,
  uppercase: /[A-Z]/,
  digit: /[0-9]/,
  symbol: /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/,
};

export const PASSWORD_REQUIREMENT_LABELS: Record<PasswordRequirement, string> = {
  length: `${PASSWORD_MIN} caracteres`,
  lowercase: "una minúscula",
  uppercase: "una mayúscula",
  digit: "un número",
  symbol: "un símbolo",
};

export const PASSWORD_HINT = `Mínimo ${PASSWORD_MIN} caracteres con mayúscula, minúscula, número y símbolo.`;

// Returns the unmet requirements (empty array = valid).
export function validatePassword(password: string): PasswordRequirement[];

// "Falta: una mayúscula, un símbolo." for the field error.
export function formatPasswordError(missing: PasswordRequirement[]): string;
```

Los nombres son orientativos para la implementación; el set de símbolos debe coincidir con el documentado por Supabase (se confirma con `search_docs` en el paso 1).

Permisos en Supabase:

```sql
-- Migración revoke_rls_auto_enable_execute
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
```

`database.types.ts` no cambia de forma (la función puede seguir listada en `Functions`); regenerarlo igualmente con el MCP por convención.

## Implementation plan

1. Leer en `node_modules/next/dist/docs/` la guía de `headers` y `poweredByHeader` de `next.config` (avisos de deprecación incluidos) y consultar con `search_docs` los requisitos de contraseña de Supabase Auth (set exacto de símbolos y el error `weak_password`), y la guía de Proxy (`node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md` y su referencia de `matcher`, más la guía de autenticación sobre "optimistic checks with Proxy"). Verificación: notas con la API exacta de Next 16.4.6 y el set de símbolos.
2. `next.config.ts`: añadir `securityHeaders`, `headers: async () => [{ source: "/(.*)", headers: securityHeaders }]` y `poweredByHeader: false`, sin tocar el resto de la configuración. Verificación: con `npm run dev`, `curl -I http://localhost:3000/` y `curl -I http://localhost:3000/games/asteroids/play` muestran los 4 headers y no `X-Powered-By`.
3. Comprobar con `execute_sql` el estado previo (`has_function_privilege('anon', 'public.rls_auto_enable()', 'execute')` → `true`) y aplicar la migración `revoke_rls_auto_enable_execute` con `apply_migration`; regenerar `database.types.ts`. Verificación: `has_function_privilege` devuelve `false` para `anon` y `authenticated`; `POST /rest/v1/rpc/rls_auto_enable` con la publishable key responde error de permiso; crear una tabla de prueba en `public` dentro de una transacción con `rollback` (o crearla y borrarla) confirma que `ensure_rls` sigue activando RLS.
4. `get_advisors` (`type: security`): desaparecen `anon_security_definer_function_executable` y `authenticated_security_definer_function_executable`.
5. Política de contraseña en `lib/auth.ts` (`PASSWORD_RULES`, `validatePassword`, `formatPasswordError`, `PASSWORD_HINT`). Verificación: `npx tsc --noEmit`; con `node`/`tsx` o en la consola, `validatePassword("abc")` devuelve los 4 requisitos que faltan y `validatePassword("Arcade#2026")` devuelve `[]`.
6. `components/auth-form.tsx` (pestaña "CREAR CUENTA") y `components/reset-password-form.tsx`: sustituir el chequeo `password.length < PASSWORD_MIN` por `validatePassword`, mostrar la pista fija bajo el campo y el error que enumera lo que falta, sin llamar a Supabase si hay errores; el `weak_password` del servidor muestra `PASSWORD_HINT`. La pestaña "INICIAR SESIÓN" no cambia. Reutilizar las clases `field`, `field-error`; usar `/frontend-design` para la pista. Verificación: en `/login` (registro) y `/reset-password`, `abcdefgh` muestra "Falta: una mayúscula, un número, un símbolo." y la pestaña de red no muestra petición a `/auth/v1/signup` ni `/auth/v1/user`; `Arcade#2026` sí envía; el login con una contraseña sin símbolo sí envía la petición.
7. Pasos manuales del usuario en el dashboard (leaked password protection, contraseña mínima 8, "Password requirements" = "Lowercase, uppercase letters, digits and symbols", rate limits). El agente los presenta como lista, espera la confirmación y pide el valor vigente del rate limit y si leaked password protection se pudo activar. Verificación: `get_advisors` sin `auth_leaked_password_protection`, o el usuario confirma que el plan no lo permite; un `signUp` hecho directamente contra la API de Auth (saltándose el cliente) con `Abcdefg1` (sin símbolo) y con `Ab#1` (corta) es rechazado con `weak_password`.
8. Actualizar `references/security/security-checklist.md` y `CLAUDE.md`.
9. Protección de `/account` en el Proxy. En `lib/supabase/proxy.ts` (`updateSession`), tras `getClaims()`, si `!data?.claims` y `request.nextUrl.pathname` está en `PROTECTED_PATHS` (`["/account"]`), responder `NextResponse.redirect(new URL("/login", request.url))` copiando las cookies `sb-*` refrescadas, igual que el redirect existente de `/login`. `proxy.ts` conserva la forma de la guía oficial (`export async function proxy` + `config.matcher`) y su `matcher` no se estrecha, porque el refresco de sesión debe seguir corriendo en todas las rutas. El guard de `app/account/page.tsx` no se quita. Verificación: `curl -I -s http://localhost:3000/account` sin cookies devuelve 307 con `location: /login`; con sesión (Playwright) `/account` carga sin parpadeo; `/login` con sesión sigue redirigiendo a `/`; `/`, `/library` y `/games/asteroids/play` siguen siendo públicas.
10. Verificación final: `npm run lint` y `npm run build`; con `npm start`, `curl -I` en `/` y `/games/asteroids/play` muestra los headers; en el navegador (Playwright MCP, capturas en `.playwright-screenshots/`, escritorio y 390 × 844) la home, `/login` (login y registro con el error de contraseña), `/reset-password`, `/account` y una partida en `/games/asteroids/play` funcionan sin errores de consola. OAuth (Google y GitHub) se prueba a mano.

> Antes de tocar `next.config.ts`, los formularios y el Proxy (pasos 2, 6 y 9), leer la guía correspondiente en `node_modules/next/dist/docs/` según `AGENTS.md`.

## Acceptance criteria

- [ ] `curl -I` en `/` y `/games/asteroids/play`, tanto en `npm run dev` como en `npm start`, devuelve `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- [ ] Ninguna respuesta incluye el header `X-Powered-By`.
- [ ] El resto de `next.config.ts` (`cacheComponents`, `partialPrefetching`, `experimental.agentFeedback`, `allowedDevOrigins`, regla de Turbopack) no cambia.
- [ ] `has_function_privilege` de `anon` y `authenticated` sobre `public.rls_auto_enable()` es `false`, y la llamada por `/rest/v1/rpc/rls_auto_enable` con la publishable key falla por permisos.
- [ ] La función `rls_auto_enable()` y el event trigger `ensure_rls` siguen existiendo, y una tabla nueva en `public` se crea con RLS activado.
- [ ] `get_advisors` (security) devuelve 0 warnings, o como máximo `auth_leaked_password_protection`, anotado en el checklist como descartado por plan.
- [ ] En "CREAR CUENTA" y en `/reset-password`, una contraseña que no cumple (menos de 8, o sin minúscula, mayúscula, número o símbolo) muestra bajo el campo un error que enumera exactamente lo que falta, con `aria-invalid` y `aria-describedby`, y no se envía ninguna petición a Supabase Auth.
- [ ] Ambos formularios muestran una pista fija con los requisitos bajo el campo de contraseña.
- [ ] Una contraseña que cumple (p. ej. `Arcade#2026`) se envía y el flujo sigue como antes ("REVISA TU CORREO" en registro, cambio de contraseña en reset).
- [ ] "INICIAR SESIÓN" no valida complejidad: una cuenta existente con contraseña sin símbolo puede entrar.
- [ ] Si el servidor responde `weak_password`, el error por campo muestra los requisitos completos.
- [ ] Un `signUp` enviado directamente a la API de Auth con una contraseña de menos de 8 caracteres o sin alguno de los cuatro tipos de carácter es rechazado con `weak_password`.
- [ ] `references/security/security-checklist.md` tiene marcados con fecha todos los ítems resueltos, el valor vigente del rate limit de Auth anotado y los aceptados con su motivo.
- [ ] `CLAUDE.md` menciona los headers, el `revoke` de `rls_auto_enable`, la política de contraseña y la regla de ejecutar `get_advisors` tras cada migración.
- [ ] Sin sesión, `GET /account` responde con un redirect a `/login` desde el Proxy (sin renderizar la página); con sesión carga normalmente.
- [ ] El redirect del Proxy conserva las cookies `sb-*` refrescadas, y `/login` con sesión sigue redirigiendo a `/`.
- [ ] `proxy.ts` mantiene `export function proxy` y `export const config = { matcher }` al estilo de la guía oficial, y su `matcher` sigue cubriendo todas las rutas salvo los assets estáticos.
- [ ] El guard de `app/account/page.tsx` sigue presente; `/`, `/library`, `/games/[id]`, `/games/[id]/play` y `/hall-of-fame` siguen siendo públicas.
- [ ] `npm run lint` y `npm run build` terminan sin errores; la home, `/login`, `/account` y `/games/asteroids/play` funcionan sin errores de consola con los headers activos.

## Decisions

- **Sí:** los ítems del dashboard entran como pasos manuales del usuario. Decisión del usuario; el MCP no los cubre y así el checklist queda cerrado en un solo spec.
- **Sí:** si el plan de Supabase no permite leaked password protection, se acepta el warning y se documenta en el checklist. Decisión del usuario.
- **Sí:** los 4 headers del checklist más `poweredByHeader: false`. Decisión del usuario; quitar `X-Powered-By` no tiene coste y evita anunciar el framework.
- **No:** HSTS desde la app. Decisión del usuario; lo aplica el hosting y en `localhost` no aporta.
- **No:** CSP en este spec. Requiere nonces con `cacheComponents`; va en un spec aparte.
- **Sí:** `X-Frame-Options: DENY`. La app no se embebe en iframes ni usa iframes propios.
- **Sí:** revocar `execute` de `rls_auto_enable()` sin borrar la función. La invoca Postgres desde el event trigger `ensure_rls`, no los roles cliente.
- **Sí:** rate limit de Auth: revisar y anotar el valor vigente, sin bajarlo. Decisión del usuario.
- **Sí:** verificar los headers con `curl -I` en dev y en el build de producción. Decisión del usuario; el comportamiento de `headers()` puede diferir entre ambos.
- **Sí:** actualizar el checklist y `CLAUDE.md`. Decisión del usuario.
- **Sí:** redirect de `/account` a `/login` en el Proxy además del guard de la página (defensa en profundidad). Decisión del usuario; sigue la guía de Next de usar el Proxy para comprobaciones optimistas, sin sustituir la verificación en la página ni en las Server Actions (`updateProfile` ya comprueba la sesión). Matiza la decisión del SPEC 14 de que `proxy.ts` "solo refresca": ahora también redirige rutas privadas.
- **No:** estrechar el `matcher` a `/account`. El Proxy debe seguir refrescando la sesión en todas las rutas; la lógica de rutas privadas va dentro de `updateSession`.
- **No:** autorización completa en el Proxy. No lleva consultas a la base de datos; solo usa `getClaims()`.
- **Sí:** política de contraseña con regex en el cliente (8+, minúscula, mayúscula, dígito y símbolo) además de la del servidor. Decisión del usuario; evita enviar a Supabase una contraseña que se sabe que será rechazada y da un error claro. La defensa real es la configuración del dashboard, porque el cliente se puede saltar.
- **Sí:** una regex por requisito en vez de una sola con lookaheads. Permite enumerar lo que falta.
- **Sí:** solo en registro y `/reset-password`; el login solo exige que no esté vacía. Decisión del usuario; las cuentas creadas antes con contraseñas débiles deben poder seguir entrando.
- **Sí:** error al enviar que enumera lo que falta, más una pista fija de requisitos. Decisión del usuario.
- **No:** checklist en vivo ni mensaje genérico. Descartados por el usuario.
- **Sí:** símbolos = el set ASCII de Supabase Auth. Decisión del usuario; cliente y servidor aceptan y rechazan lo mismo.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| `X-Frame-Options: DENY` o `Permissions-Policy` rompen algo (flujo OAuth, overlay de dev, `agentFeedback`) | Verificación en navegador de login, `/account` y una partida; OAuth probado a mano; si algo falla, se ajusta el header concreto y se anota en el spec |
| Revocar `execute` rompe el event trigger `ensure_rls` | El trigger lo ejecuta Postgres con el rol que crea la tabla, no `anon`/`authenticated`; el paso 3 crea una tabla de prueba y comprueba la RLS |
| El revoke a `public` afecta a otros roles que sí la necesitan | Solo la usa el event trigger; el propietario conserva el privilegio |
| La regex del cliente y la regla del servidor divergen (p. ej. un símbolo Unicode pasa en uno y no en el otro) | Set de símbolos copiado de la documentación de Supabase (paso 1); el `weak_password` del servidor sigue mapeado a un error por campo; prueba directa contra la API en el paso 7 |
| Cuentas existentes con contraseña débil | El login no valida complejidad; Supabase solo aplica la regla al crear o cambiar la contraseña |
| El Proxy redirige con una sesión caducada y se pierden las cookies refrescadas | El redirect copia las cookies de `response`, como ya hace el de `/login`; criterio de aceptación con sesión |
| Bucle de redirecciones `/account` ↔ `/login` | `/login` solo redirige a `/` con sesión y `/account` solo a `/login` sin ella; prueba con y sin sesión en el paso 9 |
| Los pasos manuales quedan sin hacer | El spec no se da por terminado hasta que el usuario los confirma y el checklist lo refleja |

## What is **not** in this spec

- CSP y HSTS desde la app.
- Autorización por roles o protección de más rutas (solo `/account`; `PROTECTED_PATHS` queda listo para ampliarse).
- Anti-trampa y rate limit en `scores`.
- Cambios en otras políticas RLS, funciones o CHECKs.
- Complejidad de contraseña en el login, medidor de fuerza y cambio de contraseña desde `/account`.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
