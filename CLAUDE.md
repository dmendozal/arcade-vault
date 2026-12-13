# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Comandos

- `npm run dev` — servidor de desarrollo en http://localhost:3000
- `npm run build` / `npm start` — build de producción y servidor
- `npm run lint` — ESLint (`eslint-config-next` core-web-vitals + typescript)
- `npm run perf` — mide el frame time de los juegos con motor (SPEC 12): requiere un build de producción levantado (`npm run build && npm start`; `PERF_URL`, por defecto `http://localhost:3000`). Recorre juego × skin × perfil (`desktop` y `cpu4x` móvil con CPU ×4), 20 s por combinación, y añade una sección fechada a `references/perf-report.md`. Opciones: `--label`, `--games`, `--skins`, `--profiles`, `--duration`, `--warmup`, `--no-report`. Umbral: `desktop` p95 ≤ 20 ms y < 5 % de frames > 33 ms; `cpu4x` p95 ≤ 33 ms; `neon` fuera de umbral. Usa `playwright` (devDependency; el navegador se instala con `npx playwright install chromium`).
- No hay framework de tests configurado.

## Next.js no estándar

`AGENTS.md` advierte que esta versión (Next 16.4.6, React 19.3) tiene cambios incompatibles respecto al conocimiento previo. Antes de escribir código de Next, leer la guía relevante en `node_modules/next/dist/docs/` (`01-app`, `02-pages`, `03-architecture`, `04-community`; empezar por `index.md`). Respetar los avisos de deprecación. El bloque de `AGENTS.md` lo regenera `next dev`.

Configuración relevante en `next.config.ts`: headers de seguridad en todas las rutas (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` sin cámara, micrófono ni geolocalización; sin CSP ni HSTS, este último lo aplica el hosting), `poweredByHeader: false`, `cacheComponents: true`, `partialPrefetching: true`, `experimental.agentFeedback`, y una regla de Turbopack que procesa `*.css` con `@tailwindcss/turbopack` (Tailwind v4, importado vía `@import "tailwindcss"` en `app/globals.css`, sin `tailwind.config`). Alias de path: `@/*` → raíz del repo. En `app/layout.tsx` se usa el tipo global `LayoutProps<"/">`.

## Estado del proyecto

`app/` (App Router) ya implementa el producto "Arcade Vault · Portal Retro" (plataforma para jugar online y competir por puntos, UI en español): landing (`/`, textos y datos de `lib/home.ts`), `/library`, `/games/[id]`, `/games/[id]/play`, `/hall-of-fame`, `/about` (con formulario de contacto), `/login` (correo y contraseña, Google y GitHub), `/forgot-password`, `/reset-password` y `/account` (perfil del jugador, SPEC 14). Los juegos con motor real están listados en `references/implemented-games.md`; el resto de juegos, incluidos los mocks `caida` (que convive con `tetris`) y `bloque-buster` (que convive con `arkanoid`), usa un reproductor simulado. Cada motor vive en `lib/games/<juego>/` (TypeScript sin globals, `createXEngine(canvas, callbacks)`) con un componente de canvas delgado en `components/`; el registro `lib/games/registry.ts` (`GAME_REGISTRY`: id → canvas, `hasLives`, nota de controles) lo usa `components/game-player.tsx` para despachar, así que un juego nuevo con motor es una entrada más. `.crt-screen` es 4:3: un canvas con otra proporción (p. ej. Frogger, 8:7) debe ajustarse al alto y centrarse (`position: absolute; inset: 0; margin: auto; height: 100%; width: auto; object-fit: contain`), no usar `width: 100%`, que recorta. El prototipo original sigue en `references/templates/` (trackeado en git) como referencia visual.

Controles táctiles (SPEC 10): todos los juegos con motor comparten un gamepad estándar (cruceta a la izquierda, botones A y B a la derecha), visible solo con `(hover: none) and (pointer: coarse)` (CSS, sin JS). Cada entrada de `GAME_REGISTRY` declara `touch: TouchLayout` (`dpad` y `actions`; los botones sin declarar se ven atenuados). `components/touch-controls.tsx` emite `KeyboardEvent` sintéticos en `window` con `key` y `code` (`lib/games/touch.ts`: `pressKey`/`releaseKey`, modos `tap`/`hold`/`repeat`), por lo que los motores no cambian; usa los tokens del portal, no los de la skin. Su apariencia (SPEC 11) sigue la referencia visual `references/gamepad-assets/`: carcasa neón (el propio `.touch-controls`), cruceta con flechas SVG y gema central, y botones A (magenta) y B (cian) redondos en fila, B a la izquierda, con la acción del juego (`label`) como leyenda `aria-hidden` bajo cada botón; el estado pulsado usa `data-pressed`, fijado desde el componente en el DOM (además de `:active`). En móvil `.play-stage` ocupa la altura visible (HUD, CRT y gamepad sin scroll) y la nota de teclas se oculta. El aviso "Este juego requiere teclado" ya no existe.

Al terminar una partida, el modal de fin muestra "VER RANKING", que enlaza a `/hall-of-fame?game=<id>`: la página lee `searchParams` y pasa `initialTab` a `HallOfFame` (si el id no existe, cae al primer juego). La biblioteca, la home y el ranking solo listan juegos con `games.active = true` (filtro en `getGames`); las stats y la actividad de la home (`STATS`, `ACTIVITY` en `lib/home.ts`) solo mencionan juegos reales.

Formulario de contacto (SPEC 03): la Server Action `sendContactMessage` (`app/about/actions.ts`) envía el mensaje con Resend (remitente `onboarding@resend.dev`), valida y limpia los campos (anti header injection) y devuelve un error genérico al usuario. Componente: `components/contact-form.tsx`.

El catálogo y los puntajes viven en Supabase (SPEC 06): la capa de lectura está en `lib/data/` (`getGames`, `getGame`, `getTopScores`, con `use cache` y los tags `games` y `scores`) y los puntajes se guardan con la Server Action `submitScore` (`app/games/[id]/play/actions.ts`), que invalida el tag `scores` con `updateTag`. `lib/games.ts` solo conserva tipos y `CATS`. La sesión es Supabase Auth (SPEC 13, sección "Auth"); `av_user` y `lib/storage.ts` ya no existen.

El `README.md` indica que el proyecto sigue Spec Driven Design (comandos `/spec` y `/spec-impl`, skills de `Klerith/fernando-skills`, instaladas con `npx skills@latest add Klerith/fernando-skills`).

## Prototipo de referencia (`references/templates/`)

- `Arcade Vault.html` — standalone: React 18 UMD + Babel standalone, carga los `.jsx` como `text/babel` en orden (data → nav → biblioteca → detalle → reproductor → auth → salon → app). Fuentes: Press Start 2P, Courier Prime, JetBrains Mono.
- Los `.jsx` comparten scope global (sin módulos): por eso `app.jsx` renombra hooks (`useStateApp`, etc.) para evitar colisiones. Al portar, convertir a módulos/componentes reales.
- `data.jsx` — datos mock (`GAMES`: id, title, cat, cover, color, best, plays…).
- `app.jsx` — router casero: la ruta es un objeto `{name, ...}` serializado en `location.hash`; la sesión vive en `localStorage["av_user"]` y los puntajes en `localStorage["av_scores"]`. Al portar, esto es estado solo de cliente (requiere `"use client"`) y debe encajar con el modelo de routing y cache de Next en vez de replicar el hash.
- Pantallas: `biblioteca` (catálogo), `detalle`, `reproductor` (jugar), `auth`, `salon` (ranking); `nav.jsx` es la barra de navegación.
- `styles.css` (~950 líneas) — todo el estilo del prototipo (clases `av-*`, covers `cover-*`).


## Supabase

Proyecto vinculado: `emrhttofgulwnllfvvdn`, gestionado con el MCP de Supabase (`.mcp.json`, versionado: solo contiene el `project_ref`, no secretos). No hay Supabase CLI ni entorno local.

Variables de entorno (`.env.local`, plantilla en `.env.example`): `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; para el formulario de contacto, `RESEND_API_KEY` y `CONTACT_TO_EMAIL` (solo servidor, nunca `NEXT_PUBLIC_`; con el remitente `onboarding@resend.dev`, `CONTACT_TO_EMAIL` debe ser el correo de la cuenta Resend). Usar siempre la publishable key; nunca `service_role` ni la `anon` legacy, y jamás en variables `NEXT_PUBLIC_`.

Clientes (`@supabase/ssr`), ambos exportan `createClient` y lanzan un error claro si falta una variable (validación en `lib/supabase/env.ts`):

- `lib/supabase/client.ts` — para Client Components (`createBrowserClient`).
- `lib/supabase/server.ts` — asíncrono, para Server Components, Route Handlers y Server Actions (`createServerClient` con `await cookies()`). Crear uno por petición. Con `cacheComponents`, `cookies()` es un API de request time: llamarlo dentro de `<Suspense>` o en un route handler.

Esquema (migraciones `create_games_table`, `create_scores_table`, `create_profiles_table` y `add_scores_user_id`, tipos generados en `lib/supabase/database.types.ts`; regenerar con el MCP tras cada migración):

- `games` — catálogo sembrado en la migración, con columna `active` (boolean; los inactivos no se muestran); RLS solo `select` público. Los cambios de catálogo van en nuevas migraciones.
- `scores` — `game_id` (FK), `player_name` (1 a 10 caracteres), `score` (1 a 1.000.000); RLS con `select` e `insert` públicos y sin `update`/`delete`. `user_id` (uuid nullable, FK a `auth.users` con `on delete set null`, índice): los invitados siguen anónimos (`user_id` nulo) y con sesión se vincula a la cuenta; la política de `insert` exige `user_id is null or user_id = (select auth.uid())`. `player_name` es una copia histórica: renombrar el perfil no toca puntajes previos.
- `profiles` — una fila por usuario de `auth.users` (`id` PK/FK con `on delete cascade`, `player_name` de 1 a 10 caracteres, `avatar`, `created_at`). Índice único sobre `lower(player_name)` (nombres únicos sin distinguir mayúsculas) y CHECK de `avatar` con los ids de `lib/avatars.ts` (cambiarlos exige migración). RLS: `select` público, `update` solo del propio perfil (y solo `player_name` y `avatar` por `GRANT` de columnas), sin `insert` ni `delete` desde el cliente. El trigger `on_auth_user_created` → `handle_new_user` (`security definer`, a prueba de fallos: nunca bloquea el alta) crea el perfil con `derive_player_name` (réplica en SQL de `getPlayerName`) y `unique_player_name` (sufijo numérico en colisiones: `PX_KAI` → `PX_KAI2`); las tres funciones tienen `execute` revocado a `anon` y `authenticated`.
- `game_stats` — vista `security_invoker` con `plays` (`COUNT`) y `best` (`MAX`) por juego.
- `rls_auto_enable()` — función del event trigger `ensure_rls` (activa RLS en cada tabla nueva de `public`), con `execute` revocado a `public`, `anon` y `authenticated` (migración `revoke_rls_auto_enable_execute`, SPEC 15): no se borra ni se vuelve a conceder.

Seguridad: tras cada migración ejecutar `get_advisors` con `type: security` y dejar 0 warnings o documentar los aceptados en `references/security/security-checklist.md` (hoy solo `auth_leaked_password_protection`, descartado por plan). Esa verificación periódica la hace `@security-auditor`.

Cliente adicional: `lib/supabase/public.ts` (sin cookies, `@supabase/supabase-js`) es el único que se usa dentro de funciones con `use cache`, donde `cookies()` no está permitido. `server.ts` se usa en las Server Actions (`submitScore` y `getMyBestScore` en `app/games/[id]/play/actions.ts`, `updateProfile` en `app/account/actions.ts`), en las lecturas de perfil e historial de `lib/data/profile.ts` (dependen de la sesión, sin `use cache`) y en los Route Handlers de Auth (`app/auth/confirm`, `app/auth/callback`).

Limitación asumida: cualquiera con la publishable key puede insertar puntajes falsos directamente, saltándose la Server Action; la defensa real son los CHECKs y la RLS de `scores`. No hay anti-trampa ni rate limit.

Pendiente (cada uno en su propio spec): anti-trampa y rate limit, Realtime y Edge Functions, subida de avatares (Storage) y moderación de nombres, perfiles públicos de otros jugadores (y avatar en el ranking), reasignar a una cuenta los puntajes anónimos antiguos, cambio de correo o contraseña y borrado de cuenta, dominio propio en Resend.

## Auth (SPEC 13)

Supabase Auth con correo y contraseña (confirmación de correo obligatoria, recuperación de contraseña) y OAuth con Google y GitHub. Los invitados siguen guardando puntajes anónimos; con sesión, `submitScore` guarda `user_id` y el nombre del perfil (ignora el que envía el cliente) y el modal de fin de partida muestra el nombre del perfil sin poder editarlo y "TU MEJOR MARCA" del juego.

- `proxy.ts` (raíz) + `lib/supabase/proxy.ts` (`updateSession`): en cada petición llama a `getClaims()` y reescribe las cookies `sb-*` refrescadas; además, si hay sesión y la ruta es `/login`, redirige a `/` desde el servidor (conservando las cookies refrescadas) para no mostrar el formulario, y si no hay sesión y la ruta está en `PROTECTED_PATHS` (hoy solo `/account`), redirige a `/login` como comprobación optimista (SPEC 15; el guard de la página sigue siendo la verificación real; añadir rutas privadas = ampliar la constante, sin estrechar el `matcher`, porque el refresco de sesión corre en todas las rutas); `auth-form.tsx` mantiene un `router.replace("/")` de respaldo para la navegación del lado cliente. El `matcher` excluye `_next/static`, `_next/image`, favicon y assets por extensión. Entre `createServerClient` y `getClaims` no debe haber código.
- `lib/auth.ts` (utilidades puras): `PLAYER_NAME_MAX`, `PASSWORD_MIN`, la política de contraseña (SPEC 15: `PASSWORD_RULES`, una regex por requisito, `validatePassword`, `formatPasswordError`, `PASSWORD_HINT`; 8+ caracteres con minúscula, mayúscula, número y símbolo, solo en registro y `/reset-password`, nunca en el login), `normalizePlayerName`, `safeNextPath` (solo rutas relativas; evita redirección abierta con `next`) y `getPlayerName` (`player_name` → `user_name` → `full_name`/`name` → parte local del correo → `PLAYER`, solo letras, números, `_` y `-`).
- El nombre de jugador vive en `profiles.player_name` (SPEC 14; único sin distinguir mayúsculas). `user_metadata.player_name` solo es la semilla del trigger que crea el perfil; nunca se usa para autorizar. Si una cuenta se vincula por correo (correo y GitHub/Google con el mismo correo verificado), es un único usuario y conserva el `player_name` del registro.
- `components/session-provider.tsx`: estado inicial `null`, `getSession` tras montar y `onAuthStateChange`; `useSession()` expone `user: { name, email, avatar } | null` (`name` y `avatar` se leen de `profiles` tras montar; sin perfil cae a `getPlayerName` y al avatar por defecto), `refreshProfile()` (actualiza la nav sin recargar) y `signOut()`, que devuelve `{ ok }` y hace `router.replace("/")` solo si tuvo éxito. `components/use-sign-out.ts` añade el estado de envío y el aviso de error (nav, panel móvil y `/account`). `components/guest-only.tsx` renderiza sus hijos solo sin sesión (p. ej. el botón "CREAR CUENTA" de la home).
- Login, registro y recuperación se hacen con el cliente de navegador (`lib/supabase/client.ts`), no con Server Actions. `lib/supabase/server.ts` solo se usa en los Route Handlers `app/auth/confirm/route.ts` (`verifyOtp` con `token_hash` y `type` `email` o `recovery`, error → `/login?error=confirm`) y `app/auth/callback/route.ts` (`exchangeCodeForSession`, error → `/login?error=oauth`).
- Pantallas: `components/auth-form.tsx` (`/login`; pestañas, errores por campo, "REVISA TU CORREO", reenvío), `forgot-password-form.tsx` (mismo mensaje exista o no la cuenta) y `reset-password-form.tsx` (exige sesión; si no hay, redirige a `/forgot-password`). Comparten `components/auth-header.tsx` y las clases `auth-card`, `field`, `form-error`, `form-notice`.
- Perfil (SPEC 14): `/account` (`app/account/page.tsx`) lleva el guard en la propia página (sin sesión → `/login`; `proxy.ts` solo refresca) y lee con `lib/data/profile.ts` dentro de `<Suspense>`. `components/account-profile.tsx` (tarjeta, edición de nombre y selector de avatar, botón "CERRAR SESIÓN") usa la Server Action `updateProfile` (valida con `validatePlayerName` de `lib/auth.ts`, errores por campo, `player_name_taken` si salta el índice único); `components/account-history.tsx` muestra la mejor marca por juego y las últimas 10 partidas. Avatares: `lib/avatars.ts` (ids, `DEFAULT_AVATAR`, `normalizeAvatar`) y `components/avatar.tsx` (sprites pixel-art SVG con los tokens del portal). La nav usa `components/account-menu.tsx` (menú desplegable accesible en escritorio; en móvil las mismas entradas van en el panel lateral).

Configuración manual en el dashboard de Supabase (el MCP no la cubre; claves y secrets solo ahí, nunca en el repo ni en `.env`):

- Authentication → Sign In / Providers → Email: confirmación de correo activada, contraseña mínima de 8 y "Password requirements" = "Lowercase, uppercase letters, digits and symbols" (misma política que `validatePassword` en `lib/auth.ts`). Leaked password protection no está disponible en el plan actual.
- Authentication → URL Configuration: Site URL `http://localhost:3000` y Redirect URLs `http://localhost:3000/auth/confirm` y `http://localhost:3000/auth/callback` (añadir el dominio de producción cuando exista).
- SMTP personalizado de Resend: `smtp.resend.com`, puerto 465, usuario `resend`, la API key como contraseña, remitente `onboarding@resend.dev`. Con ese remitente los correos solo llegan al correo de la cuenta Resend (otros destinos dan 500 en `signUp`); para usuarios reales hay que verificar un dominio en Resend. Conviene desactivar el click tracking de Resend para que el enlace del correo sea directo.
- Plantillas de correo con `token_hash`: Confirm signup → `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`; Reset password → `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`.
- Proveedores Google y GitHub (Authentication → Providers): Client ID y secret del cliente OAuth de Google Cloud (tipo web) y de la OAuth App de GitHub, con el callback `https://emrhttofgulwnllfvvdn.supabase.co/auth/v1/callback` registrado en ambos proveedores.

El flujo OAuth real no se automatiza con Playwright; se prueba a mano.

## Specs

El trabajo se hace por specs numerados en `specs/` (en español, identificadores en inglés): 01 MVP de pantallas, 02 home y about, 03 formulario de contacto (Resend), 04 setup de Supabase, 05 Asteroids, 06 leaderboard y tabla `games`, 07 Tetris, 08 Arkanoid, 09 Snake, 10 controles táctiles, 11 apariencia neón del gamepad, 12 rendimiento de los juegos, 13 autenticación (correo, Google y GitHub), 14 perfil del jugador (`profiles`, avatar, `/account`). Cabecera con `Status:` (`Borrador` → `Aprobado` tras revisión humana), `Depends on:` y `Date:`. Flujo: `/spec` (genera el spec) → revisión → `/spec-impl NN` (implementa). Los juegos nuevos con motor usan `/game-spec` y se implementan con `/spec-impl-game`. Los specs del agente `game-jam` viven en `specs/game-jam/<id>/` (p. ej. `frogger/01-frogger-core.md`, ya implementado, y `ranaria/01` y `ranaria/02`, en `Borrador`); su rama es `spec-<id>-NN-slug`.

Rendimiento (SPEC 12): el informe `references/perf-report.md` guarda el baseline y la medición final; el baseline cumplía el umbral, por lo que los motores no se optimizaron. Mientras hay un reproductor en pantalla (`body:has(.av-player)` en `app/globals.css`, solo CSS) el portal desactiva sus efectos costosos: sin `gridscroll`, sin `mix-blend-mode` (fondo y scanlines del CRT), sin `av-noise` y nav opaco sin `backdrop-filter`. Fuera de `/play` el portal no cambia; al añadir efectos globales nuevos, comprobar que `/play` los desactiva.

Referencias en `references/`: `perf-report.md` (informe de `npm run perf`), `templates/` (prototipo), `home-about/` (prototipo de home y about), `started-games/` (código fuente de Asteroids, Tetris y Arkanoid a portar), `source-assets/` (assets originales, p. ej. `snake-assets/`), `gamepad-assets/` (referencia visual del gamepad, SPEC 11), `implemented-games.md` (juegos con motor real) y la memoria de los agentes: `game-suggestions.md` (`@game-planner`), `game-with-themes.md` (`@skin-designer`), `mobile-audit.md` (`@mobile-porter`) y `game-performance.md` (`@game-performance-booster`, se crea en su primera ejecución) y `security/security-checklist.md` (`@security-auditor`, con el historial de auditorías) y `security/audit-<fecha>.md` (un informe por auditoría).

Skins: cada motor con skins tiene `lib/games/<id>/skins.ts` (`classic`, `neon`, `retro`); Tetris aún no (pendiente en `references/game-with-themes.md`).

## Skills

- Utiliza siempre /frontend-design para diseñar la interfaz de usuario.
- `/game-spec <referencia | descripción>` (`.claude/skills/game-spec/`, solo manual): genera `specs/NN-<id>-game.md` en borrador para portar o crear un juego con su leaderboard. No escribe código.
- `/spec-impl-game <NN | game-jam/<id>/NN>` (`.claude/skills/spec-impl-game/`, solo manual): `/spec-impl` para specs de juegos; al terminar lanza **en serie** (nunca en paralelo) `@skin-designer`, `@mobile-porter` y `@game-performance-booster`.
- `/spec` y `/spec-impl` vienen de `Klerith/fernando-skills` (instaladas globalmente).

## Agentes

Definiciones en `.claude/agents/<nombre>.md` (leer el archivo para el detalle):

- `@game-planner` — decide qué juego añadir al catálogo y deja un brief para `/game-spec`.
- `@game-jam` — dado un tema, inventa un juego original y escribe sus specs en borrador en `specs/game-jam/<id>/`.
- `@skin-designer` — asegura que cada juego con motor tenga las skins `classic`, `neon` y `retro` con buen contraste.
- `@mobile-porter` — audita y arregla que el portal y el gamepad funcionen en escritorio y móvil táctil.
- `@game-performance-booster <id>` — audita y optimiza el frame time de un juego con motor (SPEC 12).
- `@security-auditor` — audita la seguridad de Supabase (RLS, grants, funciones `security definer`, advisors) y de la app (Auth, Proxy, headers, secretos, Server Actions) contra SPEC 13 y SPEC 15. Solo lectura: únicamente escribe en `references/security/` (edita `security-checklist.md` y crea un informe nuevo `audit-<fecha>.md` por ejecución); las correcciones las propone para un spec. Ejecutarlo tras cada migración o cambio en Auth, Proxy o Server Actions.

## Herramientas

- MCP de Supabase (`.mcp.json`) habilitado en `.claude/settings.local.json`.
- Playwright MCP para verificar la UI: guardar las capturas en `.playwright-screenshots/` (raíz del repo), no en `.playwright-mcp/`.