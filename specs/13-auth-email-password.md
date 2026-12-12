# SPEC 13 — Autenticación con correo, Google y GitHub (Supabase Auth)

> **Status:** Implementado  
> **Depends on:** SPEC 01, SPEC 03, SPEC 04, SPEC 06
> **Date:** 2026-12-06
> **Objective:** Sustituir el login simulado (`av_user` en `localStorage`) por Supabase Auth con correo y contraseña (registro con nombre de jugador, confirmación por correo y recuperación de contraseña) y con Google y GitHub, con sesión real refrescada por `proxy.ts`.

---

## Por qué existe este spec

`/login` es hoy una maqueta: el formulario acepta cualquier valor, guarda `{ name }` en `localStorage["av_user"]` y no hay cuenta, contraseña ni sesión reales (SPEC 06 lo dejó explícito como pendiente). Este spec es el primero que usa Supabase Auth y que añade un `proxy.ts`.

El spec es grande (UI, Auth, SMTP, OAuth, `proxy.ts`). Se propuso separar Google y GitHub en otro spec; el usuario decidió mantenerlos aquí. Por eso el plan deja el login por correo funcionando y verificado (pasos 1 a 9) antes de añadir OAuth (pasos 10 a 12), que depende de crear apps en Google Cloud y GitHub.

## Scope

**In:**

- Registro en `/login` (pestaña "CREAR CUENTA") con tres campos: nombre de jugador (1 a 10 caracteres), correo y contraseña (mínimo 8 caracteres), mediante `supabase.auth.signUp` con `options.data.player_name`.
- Confirmación de correo obligatoria: tras registrarse, la pantalla muestra "REVISA TU CORREO"; el enlace del correo abre `/auth/confirm`, que valida el token e inicia sesión.
- Inicio de sesión en `/login` (pestaña "INICIAR SESIÓN") con correo y contraseña mediante `signInWithPassword`.
- Cierre de sesión desde el menú de la nav (`signOut`).
- Recuperación de contraseña: `/forgot-password` (pide el correo) y `/reset-password` (nueva contraseña, solo con sesión de recuperación).
- Ruta `app/auth/confirm/route.ts` (Route Handler): `verifyOtp` con `token_hash` y `type` (`email` o `recovery`), redirige a `next` o a `/`.
- `proxy.ts` en la raíz que refresca la sesión de Supabase en cada petición (patrón de `@supabase/ssr`) y, si hay sesión, redirige `/login` a `/` desde el servidor, sin renderizar el formulario (ajuste posterior a la aprobación, pedido por el usuario).
- `SessionProvider` pasa a leer la sesión real (cliente de `lib/supabase/client.ts`, `getSession` + `onAuthStateChange`); `useSession()` expone `user: { name, email } | null` y `signOut`.
- La nav y el reproductor siguen usando `useSession()`: la nav muestra `player_name`, y el modal de fin de partida precarga ese nombre.
- "JUGAR COMO INVITADO" se conserva: navega a `/` sin sesión.
- Estados de UI: enviando, error por campo y error general en español, "revisa tu correo", "correo reenviado", contraseña actualizada.
- Configuración manual en el dashboard de Supabase (el MCP no la cubre), documentada en `CLAUDE.md`: confirmación de correo activada, SMTP personalizado con Resend, Site URL, Redirect URLs y plantillas de correo con `token_hash`.
- Inicio de sesión con Google y GitHub: los botones existentes de `auth-form.tsx` (separador "O CONTINÚA CON") llaman a `signInWithOAuth` con `redirectTo` a `/auth/callback`; sirven igual para iniciar sesión y para crear cuenta.
- Route Handler `app/auth/callback/route.ts`: intercambia el `code` por sesión (`exchangeCodeForSession`) y redirige a `next` o a `/`; si falla, a `/login?error=oauth`.
- Nombre de jugador para cuentas OAuth: se deriva de los metadatos del proveedor con `getPlayerName(user)` (ver Data model), sin pedirlo.
- Configuración manual de proveedores (cliente OAuth de Google Cloud y OAuth App de GitHub) en el dashboard de Supabase, documentada en `CLAUDE.md`.
- Eliminar `lib/storage.ts` (`av_user`) y actualizar `CLAUDE.md`.

**Out of scope (para futuros specs):**

- Otros proveedores OAuth (Apple, Discord…), vincular o desvincular identidades manualmente desde una pantalla de cuenta.
- `scores.user_id`, "tu mejor marca" y cualquier cambio en `submitScore`: los puntajes siguen anónimos; un usuario autenticado solo ve su nombre precargado.
- Tabla `profiles`, nombres de jugador únicos, avatar y página de cuenta o edición de perfil.
- Rutas protegidas: todo el portal sigue siendo público.
- Magic link, MFA, cambio de correo y borrado de cuenta.
- Rate limit propio, captcha y anti-bots (se usan los límites por defecto de Supabase Auth).
- Dominio propio en Resend: con `onboarding@resend.dev` los correos solo llegan al correo de la cuenta Resend.
- Migrar el `av_user` existente: se descarta.
- Tests automatizados.

## Data model

Esta feature no crea tablas ni migraciones: usa `auth.users` de Supabase. El nombre de jugador vive en `user_metadata`.

```ts
// lib/supabase (sin cambios de API); metadatos del usuario en Auth
// signUp({ email, password, options: { data: { player_name: "PX_KAI" }, emailRedirectTo } })
type UserMetadata = { player_name: string }; // 1 a 10 caracteres, recortado, en mayúsculas

// components/session-provider.tsx
export interface User { name: string; email: string } // name = user_metadata.player_name
interface SessionContextValue {
  user: User | null;     // null = invitado o aún sin hidratar
  signOut: () => Promise<void>;
}
// Se elimina login(); el alta y el inicio de sesión los hace auth-form con el cliente de Supabase.
```

```ts
// lib/auth.ts — utilidades puras, sin dependencia de Next
export const PLAYER_NAME_MAX = 10;
export const PASSWORD_MIN = 8;
export function normalizePlayerName(raw: string): string; // trim + toUpperCase + slice(0, 10)
export function safeNextPath(next: string | null): string; // solo rutas relativas ("/…", nunca "//" ni esquema); si no, "/"
// Orden: user_metadata.player_name → user_name (GitHub) → full_name/name → parte local del correo → "PLAYER";
// se normaliza con normalizePlayerName y se eliminan caracteres que no sean letras, números, "_" o "-".
export function getPlayerName(user: { email?: string; user_metadata?: Record<string, unknown> }): string;
```

Rutas nuevas:

| Ruta | Tipo | Función |
| ---- | ---- | ------- |
| `/login` | página (existe) | Iniciar sesión y crear cuenta |
| `/forgot-password` | página | Pide el correo y llama a `resetPasswordForEmail` |
| `/reset-password` | página | Formulario de nueva contraseña (`updateUser({ password })`) |
| `/auth/confirm` | Route Handler | `verifyOtp({ token_hash, type })` y redirige |
| `/auth/callback` | Route Handler | `exchangeCodeForSession(code)` tras Google o GitHub y redirige |

Convenciones:

- Cliente de login/registro/recuperación: `lib/supabase/client.ts` (navegador), para que `onAuthStateChange` actualice la nav sin recarga. `lib/supabase/server.ts` solo se usa en `/auth/confirm` y en `proxy.ts` (que usa `createServerClient` con las cookies de la petición).
- Siempre la publishable key; nunca `service_role`.
- `emailRedirectTo` y `redirectTo` se construyen con `window.location.origin`; no hay variable de entorno nueva.
- Plantillas de correo (Confirm signup y Reset password) apuntan a `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (y `type=recovery&next=/reset-password`).
- El error de login es genérico ("Correo o contraseña incorrectos"); el de registro con correo ya existente no revela si la cuenta existe (Supabase ya lo ofusca con confirmación activada).
- OAuth usa el flujo PKCE por defecto del cliente de navegador; el callback de los proveedores es `https://emrhttofgulwnllfvvdn.supabase.co/auth/v1/callback`. Client IDs y secrets solo en el dashboard de Supabase, nunca en el repo ni en `.env`.
- Supabase vincula automáticamente identidades con el mismo correo verificado (Google/GitHub/correo): una persona que entra por dos vías cae en la misma cuenta.
- Error `email_not_confirmed` se muestra aparte con botón "REENVIAR CORREO" (`supabase.auth.resend`).

## Implementation plan

1. Leer las guías de `node_modules/next/dist/docs/` sobre `proxy` (sustituto de `middleware` en esta versión), Route Handlers y `cookies()` con `cacheComponents`; consultar con `search_docs` del MCP el flujo SSR de Supabase Auth (`getClaims`, `verifyOtp`, plantillas con `token_hash`). Verificación: notas con la API exacta de `proxy` y del refresco de sesión antes de escribir código.
2. Configuración en el dashboard de Supabase (manual, el usuario la ejecuta): confirmación de correo activada, longitud mínima de contraseña 8, Site URL `http://localhost:3000`, Redirect URLs (`http://localhost:3000/auth/confirm`, y el dominio de producción cuando exista), SMTP personalizado de Resend (`smtp.resend.com`, puerto 465, usuario `resend`, la API key como contraseña; la key solo en el dashboard, nunca en el repo) y las dos plantillas con `token_hash`. Verificación: un `signUp` de prueba envía el correo al correo de la cuenta Resend y el enlace apunta a `/auth/confirm?token_hash=…`; `get_advisors` (security) sin avisos nuevos.
3. Crear `lib/auth.ts` (`normalizePlayerName`, `safeNextPath`, constantes). Verificación: `npx tsc --noEmit`; prueba rápida en consola de `safeNextPath("//evil.com")`, `("https://x")` y `("/reset-password")` → `/`, `/`, `/reset-password`.
4. Crear `proxy.ts` con el refresco de sesión de `@supabase/ssr` (matcher que excluye `_next/static`, `_next/image`, favicon y assets). Verificación: `npm run build` sin errores; la app navega igual que antes y la respuesta incluye las cookies `sb-*` tras iniciar sesión (paso 6). Con sesión, `/login` responde 307 a `/`; sin sesión responde 200.
5. Crear `app/auth/confirm/route.ts`: lee `token_hash`, `type` y `next` (con `safeNextPath`), llama a `verifyOtp` con el cliente de `server.ts` y redirige; si falla, redirige a `/login?error=confirm`. Verificación: el enlace del correo del paso 2 inicia sesión y aterriza en `/`; un token inválido o reutilizado cae en `/login?error=confirm`.
6. Reescribir `components/auth-form.tsx`: pestaña "INICIAR SESIÓN" (correo + contraseña, `signInWithPassword`, enlace "¿OLVIDASTE TU CONTRASEÑA?" a `/forgot-password`) y pestaña "CREAR CUENTA" (nombre de jugador, correo, contraseña, `signUp`); estados enviando, errores por campo y generales, pantalla "REVISA TU CORREO" con "REENVIAR CORREO", aviso si llega `?error=confirm`. Los botones GOOGLE/GITHUB se dejan deshabilitados hasta el paso 11. Si ya hay sesión, `router.replace("/")` como respaldo del lado cliente (la redirección principal la hace `proxy.ts`). Verificación: registro de una cuenta real, correo recibido, confirmación y entrada; login con contraseña incorrecta muestra el error genérico.
7. Reescribir `components/session-provider.tsx` con el cliente de Supabase (`getSession` tras el montaje, `onAuthStateChange`, estado inicial `null` para coincidir con el HTML del servidor), sin `login`; `signOut` llama a `supabase.auth.signOut()`. Ajustar `components/nav.tsx` (`user.name`, cerrar sesión) y comprobar `components/game-player.tsx`. Verificación: tras iniciar sesión la nav muestra el nombre sin recargar; cerrar sesión la devuelve a "Iniciar Sesión"; el modal de fin de partida precarga el nombre.
8. Crear `app/forgot-password/page.tsx` y `app/reset-password/page.tsx` con sus componentes de formulario (mismas clases `auth-card`/`field`; usar `/frontend-design` solo para los estados nuevos). `forgot-password` llama a `resetPasswordForEmail` y muestra siempre el mismo mensaje exista o no la cuenta. `reset-password` exige sesión de recuperación (si no hay, redirige a `/forgot-password`), valida 8+ caracteres y confirmación, llama a `updateUser({ password })` y redirige a `/` con aviso. Verificación: flujo completo con el correo recibido; la nueva contraseña permite iniciar sesión y la anterior no.
9. Limpieza parcial: borrar `lib/storage.ts`, quitar sus imports y comprobar `grep -rn "av_user\|readUser\|writeUser" app components lib`. Verificación: grep vacío; `npm run lint` y `npm run build` sin errores. Con esto el login por correo está completo y funcional.
10. Configuración de proveedores (manual, el usuario la ejecuta): crear el cliente OAuth en Google Cloud (tipo web, URI de redirección `https://emrhttofgulwnllfvvdn.supabase.co/auth/v1/callback`) y la OAuth App de GitHub (mismo callback), pegar Client ID y secret en Supabase (Authentication → Providers), y añadir `http://localhost:3000/auth/callback` (y producción cuando exista) a las Redirect URLs. Verificación: ambos proveedores aparecen activados en el dashboard.
11. Crear `lib/auth.ts#getPlayerName`, `app/auth/callback/route.ts` y habilitar los botones GOOGLE/GITHUB de `auth-form.tsx` (`signInWithOAuth` con `redirectTo` = `origin + "/auth/callback?next=/"`, estado "redirigiendo…", aviso si llega `?error=oauth`). Usar `getPlayerName` en `SessionProvider` para el nombre de la nav. Verificación: entrar con Google y con GitHub crea sesión, la nav muestra un nombre válido de 1 a 10 caracteres y cancelar en el proveedor vuelve a `/login?error=oauth`.
12. Actualizar `CLAUDE.md` (estado del proyecto, rutas nuevas, `proxy.ts`, configuración manual del dashboard para SMTP y proveedores; Auth ya no está pendiente, quedan `scores.user_id` y rate limit). Prueba en el navegador (Playwright MCP, capturas en `.playwright-screenshots/`): registro, confirmación, cierre e inicio de sesión, recuperación de contraseña, invitado, y las pantallas en móvil (390 × 844); el redirect real de Google/GitHub lo prueba el usuario a mano. Verificación final: sin errores de hidratación ni de consola en `/login`, `/forgot-password`, `/reset-password`, `/` y `/games/asteroids/play`.

> Antes de escribir código de Next (pasos 4, 5 y 8), leer la guía correspondiente en `node_modules/next/dist/docs/` según `AGENTS.md`. La pantalla `/login` ya existe: se conservan sus clases y estética; `/frontend-design` aplica solo a los estados y pantallas nuevos.

## Acceptance criteria

- [ ] `/login` ya no acepta credenciales falsas: un correo no registrado o una contraseña incorrecta muestra "Correo o contraseña incorrectos" y no crea sesión.
- [ ] Registrarse con nombre de jugador, correo y contraseña de 8+ caracteres crea un usuario en `auth.users` con `raw_user_meta_data.player_name` en mayúsculas y de 1 a 10 caracteres.
- [ ] El formulario de registro rechaza nombre vacío o de más de 10 caracteres, correo inválido y contraseña de menos de 8 caracteres, con mensaje por campo.
- [ ] Tras registrarse no hay sesión hasta pulsar el enlace del correo; la pantalla muestra "REVISA TU CORREO" y permite reenviar.
- [ ] El enlace de confirmación abre `/auth/confirm`, inicia sesión y redirige a `/`; un enlace inválido o reutilizado redirige a `/login?error=confirm` y muestra el aviso.
- [ ] Iniciar sesión con una cuenta no confirmada muestra el aviso de confirmación y el botón "REENVIAR CORREO".
- [ ] Tras iniciar sesión, la nav muestra el nombre de jugador sin recargar la página, y tras recargar sigue mostrándolo.
- [ ] Cerrar sesión desde la nav elimina la sesión (cookies `sb-*`) y la nav vuelve a mostrar "Iniciar Sesión".
- [ ] Con sesión iniciada, abrir `/login` redirige a `/` desde el servidor (`proxy.ts`, respuesta 307, sin mostrar el formulario).
- [ ] El modal de fin de partida precarga el nombre del jugador autenticado; sin sesión sigue mostrando "INVITADO" y guardar un puntaje funciona igual que antes.
- [ ] "JUGAR COMO INVITADO" lleva a `/` sin crear sesión.
- [ ] `/forgot-password` muestra el mismo mensaje para un correo existente y uno inexistente.
- [ ] El enlace de recuperación abre `/auth/confirm?type=recovery`, lleva a `/reset-password`, y tras cambiar la contraseña solo la nueva permite iniciar sesión.
- [ ] Abrir `/reset-password` sin sesión de recuperación redirige a `/forgot-password`.
- [ ] `safeNextPath` devuelve `/` para `//evil.com`, `https://evil.com` y `null`, y `/reset-password` para `/reset-password`.
- [ ] `proxy.ts` existe y `npm run build` lo reconoce; la sesión se mantiene tras 2 navegaciones y una recarga.
- [ ] `lib/storage.ts` no existe y `grep -rn "av_user\|readUser\|writeUser" app components lib` no devuelve resultados.
- [ ] Pulsar GOOGLE o GITHUB en `/login` redirige al proveedor; al aceptar, vuelve por `/auth/callback`, hay sesión y la nav muestra un nombre de 1 a 10 caracteres sin símbolos distintos de letras, números, `_` y `-`.
- [ ] Cancelar o fallar en el proveedor redirige a `/login?error=oauth` y muestra el aviso, sin sesión.
- [ ] Entrar con Google/GitHub usando un correo ya registrado por correo y contraseña no crea un segundo usuario en `auth.users`.
- [ ] `getPlayerName` devuelve `PLAYER` para un usuario sin metadatos ni correo, y `PX_KAI` para `user_metadata.user_name = "px_kai"`.
- [ ] El repositorio no contiene `service_role`, la API key de Resend ni client secrets de Google o GitHub; `.env.example` no cambia.
- [ ] `npm run lint` y `npm run build` terminan sin errores, sin errores de hidratación ni de consola en `/login`, `/forgot-password`, `/reset-password` y `/`.

## Decisions

- **Sí:** correo + contraseña con nombre de jugador separado. Decisión del usuario; el nombre de jugador es lo que se ve en el ranking arcade, el correo es privado.
- **No:** login con "usuario" sin correo real. Frágil y sin recuperación de contraseña.
- **Sí:** Google y GitHub dentro de este spec. Decisión del usuario, tomada tras proponerle separarlos en un spec 14 por tamaño; el plan mitiga el riesgo ordenando los pasos para que el login por correo quede completo antes de OAuth.
- **No:** separar OAuth en otro spec. Descartado por el usuario.
- **Sí:** nombre de jugador derivado de los metadatos del proveedor en cuentas OAuth. Decisión por defecto, no discutida: evita una pantalla de "elige tu nombre" tras el primer login.
- **Sí:** aceptar la vinculación automática de identidades por correo verificado de Supabase. Decisión por defecto, no discutida: es el comportamiento por defecto y evita cuentas duplicadas.
- **Sí:** confirmación de correo obligatoria. Decisión del usuario; evita cuentas con correos ajenos.
- **Sí:** SMTP personalizado con Resend. Decisión del usuario; el SMTP por defecto de Supabase entrega pocos correos por hora y solo a miembros del proyecto.
- **Sí:** el nombre de jugador en `user_metadata.player_name`. Decisión del usuario; sin migración ni tabla.
- **No:** tabla `profiles` ni nombres únicos. Se añadirá si hace falta unicidad o perfil público; implica migración, RLS y trigger.
- **Sí:** "JUGAR COMO INVITADO" se conserva y los puntajes siguen anónimos, sin `scores.user_id`. Decisión del usuario; `submitScore` no cambia y "tu mejor marca" queda para otro spec.
- **Sí:** recuperación de contraseña dentro de este spec. Decisión del usuario; reutiliza `/auth/confirm` y el mismo SMTP.
- **No:** rutas protegidas. Decisión del usuario (no se eligió); jugar como invitado sigue siendo parte del producto.
- **Sí:** login, registro y recuperación desde el cliente de navegador de Supabase, no desde Server Actions. Decisión por defecto, no discutida: `onAuthStateChange` actualiza la nav sin recarga y se conserva el prerender de las páginas; la sesión llega a las cookies igualmente y `proxy.ts` la refresca.
- **Sí:** `SessionProvider` con estado inicial `null` y lectura tras el montaje. Decisión por defecto, no discutida: mantiene el patrón actual y evita leer `cookies()` en el layout con `cacheComponents`.
- **Sí:** `/auth/confirm` con `verifyOtp` y `token_hash` en vez del flujo PKCE por `code`. Decisión por defecto, no discutida: funciona aunque el correo se abra en otro navegador o dispositivo.
- **Sí:** contraseña mínima de 8 caracteres, sin reglas de complejidad. Decisión por defecto, no discutida: coincide con el mínimo recomendado y evita fricción en un portal arcade.
- **Sí:** el nombre de jugador se normaliza igual que hoy (`trim`, mayúsculas, 10 caracteres). Decisión por defecto, no discutida: es el formato que ya muestran la nav y el ranking.
- **Sí:** redirigir `/login` a `/` desde `proxy.ts` cuando hay sesión. Decisión del usuario, tomada tras la implementación: la redirección solo del lado cliente mostraba el formulario un instante. Se mantiene el `router.replace` de `auth-form.tsx` como respaldo.
- **Sí:** descartar `av_user` sin migración. Decisión por defecto, no discutida: era una sesión simulada.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| Con `onboarding@resend.dev` los correos solo llegan al correo de la cuenta Resend, así que no se puede probar con otros correos | Probar con ese correo; para usuarios reales hace falta verificar un dominio en Resend (fuera de alcance, anotado en `CLAUDE.md`) |
| Si la configuración del dashboard (SMTP, Site URL, plantillas) no se hace, el registro parece funcionar pero no llega ningún correo | El paso 2 es previo y tiene verificación propia; el paso 6 no se empieza sin él |
| Redirección abierta mediante `next` en `/auth/confirm` | `safeNextPath` acepta solo rutas relativas y tiene criterio de aceptación |
| Enumeración de cuentas por mensajes de error | Error de login genérico, mensaje único en `/forgot-password` y respuesta ofuscada de Supabase al registrar un correo existente |
| El `SessionProvider` cliente muestra "Iniciar Sesión" un instante antes de hidratar la sesión | Comportamiento ya existente con `av_user`; aceptado, sin parpadeo de datos sensibles |
| `proxy.ts` añade latencia a cada petición | El refresco solo valida el token con `getClaims`; el matcher excluye assets estáticos |
| Límites de envío de Supabase Auth (correos por hora) bloquean pruebas repetidas | Reutilizar cuentas de prueba y anotar el límite al probar |
| Cuentas sin confirmar quedan huérfanas en `auth.users` | Aceptado; limpieza manual con SQL si molesta |
| Mal configurado el callback o las Redirect URLs, OAuth falla con error del proveedor | El paso 10 es previo y manual con verificación; el callback usa exactamente la URL de Supabase indicada |
| Un nombre derivado de OAuth puede ser ofensivo o chocar con otro jugador | No hay unicidad ni moderación (fuera de alcance); mismo riesgo que los nombres libres de SPEC 06 |
| Toma de cuenta si un proveedor entrega un correo no verificado | Supabase solo vincula por correo verificado; GitHub y Google lo marcan verificado. No se habilitan otros proveedores |
| El flujo OAuth real no se puede automatizar con Playwright | Se prueba a mano; el resto de verificaciones sí son automatizables |

## What is **not** in this spec

- Otros proveedores OAuth y gestión manual de identidades vinculadas.
- `scores.user_id`, "tu mejor marca" y cambios en `submitScore`.
- `profiles`, nombres únicos, avatar o página de cuenta.
- Rutas protegidas, magic link, MFA, cambio de correo y borrado de cuenta.
- Rate limit propio, captcha y dominio propio en Resend.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
