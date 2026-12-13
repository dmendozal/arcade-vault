# SPEC 14 — Perfil del jugador (`profiles`, avatar, `/account` e historial)

> **Status:** Aprobado  
> **Depends on:** SPEC 06, SPEC 13
> **Date:** 2026-12-12
> **Objective:** Añadir el perfil del jugador (tabla `profiles` con nombre único y avatar de pixel-art, página `/account` con historial de puntajes y menú de cuenta en la nav) y vincular a su cuenta los puntajes de los usuarios autenticados.

---

## Por qué existe este spec

SPEC 13 dejó el nombre de jugador en `user_metadata.player_name` y sacó de alcance la tabla `profiles`, los nombres únicos, el avatar, la página de cuenta, `scores.user_id` y "tu mejor marca". Hoy un usuario autenticado solo ve su nombre precargado, puede coincidir con otro jugador, no puede cambiarlo y sus puntajes siguen anónimos. Además, el botón con el nombre en la nav cierra sesión al instante aunque parece un menú (anotado en `CLAUDE.md`).

El spec es grande (dos migraciones, `submitScore`, página nueva, nav). El plan ordena primero el backend (pasos 2 a 5) y después la UI (pasos 6 a 9), de modo que cada paso deja la app funcional.

## Scope

**In:**

- Tabla `profiles` (migración): una fila por usuario de `auth.users`, con nombre de jugador único sin distinguir mayúsculas y avatar.
- Trigger `handle_new_user` en `auth.users` que crea el perfil al registrarse (correo, Google o GitHub) a partir de `getPlayerName` y resuelve colisiones de nombre con sufijo numérico; el trigger no debe impedir nunca el alta del usuario.
- Backfill de los usuarios existentes en la misma migración.
- RLS de `profiles`: `select` público (nombre y avatar), `update` solo del propio perfil, sin `insert` ni `delete` desde el cliente.
- Migración de `scores`: columna `user_id` (uuid, nullable, FK a `auth.users` con `on delete set null`, índice). Los invitados siguen anónimos.
- `submitScore` con sesión: toma `user_id` y `player_name` del perfil en el servidor y no confía en el nombre enviado por el cliente. Sin sesión, igual que hoy.
- `/account` (página): sin sesión redirige a `/login`. Muestra avatar, nombre, correo y el historial; permite editar el nombre y elegir avatar.
- Edición del nombre (`normalizePlayerName`, 1 a 10 caracteres, solo letras, números, `_` y `-`) con error por campo si está tomado o es inválido.
- Avatar: set fijo de pixel-art del portal (`lib/avatars.ts`), guardado como id en `profiles.avatar`; sin subida de archivos ni Storage.
- Historial en `/account`: mejor marca por juego y últimas 10 partidas del usuario.
- "Tu mejor marca" del juego en el modal de fin de partida cuando hay sesión.
- Modal de fin de partida con sesión: el nombre es el del perfil y no es editable; sin sesión sigue "INVITADO" editable como hoy.
- Menú desplegable en `components/nav.tsx` (escritorio): "Mi perfil" y "Cerrar sesión", con avatar y nombre en el botón; en móvil, ambas entradas en el panel lateral.
- Cerrar sesión: desde el menú de la nav, el panel móvil y un botón "CERRAR SESIÓN" en `/account`. Siempre termina en `/` (`router.replace("/")` tras `signOut`), estés donde estés; mientras se ejecuta el botón queda deshabilitado ("CERRANDO…") y, si falla, se muestra un aviso y la sesión se conserva.
- `SessionProvider` expone `name` y `avatar` leídos de `profiles` (tras montar, estado inicial `null`) y un `refreshProfile()` para actualizar la nav sin recargar tras editar.
- Actualizar `CLAUDE.md` (estado, rutas, esquema, quitar de "Pendiente" el perfil, el menú de cuenta y `user_id`).

**Out of scope (para futuros specs):**

- Subir imágenes de avatar (Storage), moderación de nombres y filtro de ofensivos.
- Perfiles públicos de otros jugadores (`/players/[name]`) y enlaces desde el ranking.
- Cambio de correo o contraseña, borrado de cuenta y MFA desde `/account`.
- Reasignar a una cuenta los puntajes anónimos ya guardados.
- Mostrar el avatar en el ranking (`/hall-of-fame`) o en la home.
- Anti-trampa y rate limit de puntajes, Realtime, Edge Functions.
- Dominio propio en Resend.
- Tests automatizados.

## Data model

```sql
-- Migración create_profiles_table
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  player_name text not null check (char_length(player_name) between 1 and 10),
  avatar text not null default 'robot' check (avatar in (/* ids de lib/avatars.ts */)),
  created_at timestamptz not null default now()
);
create unique index profiles_player_name_key on public.profiles (lower(player_name));

alter table public.profiles enable row level security;
create policy "profiles_select_public" on public.profiles for select using (true);
create policy "profiles_update_own" on public.profiles for update
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- sin policies de insert/delete: el perfil lo crea el trigger (security definer)
```

```sql
-- Migración add_scores_user_id
alter table public.scores
  add column user_id uuid references auth.users (id) on delete set null;
create index scores_user_id_idx on public.scores (user_id);
-- La política de insert existente pasa a exigir user_id is null or user_id = (select auth.uid());
-- Sigue sin update ni delete.
```

```ts
// lib/avatars.ts
export const AVATARS = [
  /* 8 a 12 ids, p. ej. "robot", "alien", "ghost"... definidos al implementar */
] as const;
export type AvatarId = (typeof AVATARS)[number];
export const DEFAULT_AVATAR: AvatarId;

// lib/data/profile.ts (lecturas de perfil e historial con el cliente de server.ts)
export interface Profile { id: string; playerName: string; avatar: AvatarId }
export interface BestScore { gameId: string; best: number }
export interface RecentScore { gameId: string; score: number; createdAt: string }

// components/session-provider.tsx
export interface User { name: string; email: string; avatar: AvatarId }
interface SessionContextValue {
  user: User | null;
  // Cierra la sesión y navega a "/"; { ok: false } si Supabase devuelve error (sin navegar).
  signOut: () => Promise<{ ok: boolean }>;
  refreshProfile: () => Promise<void>;
}
```

Reglas:

- `profiles.player_name` es la fuente de verdad del nombre; `user_metadata.player_name` solo se usa como semilla del trigger (`getPlayerName` de `lib/auth.ts` se replica en SQL o el trigger lee `raw_user_meta_data`; se decide al implementar y se cubre con prueba).
- Colisión de nombre en el trigger/backfill: se recorta a 8 caracteres y se añade sufijo numérico (`PX_KAI` → `PX_KAI2`), manteniendo el máximo de 10.
- `scores.player_name` es copia histórica del nombre en el momento de la partida; renombrar el perfil **no** actualiza puntajes previos (no hay `update` sobre `scores`).
- Lectura del historial: consultas con `user_id = auth.uid()` desde el cliente de `lib/supabase/server.ts` (con sesión, dentro de `<Suspense>` por `cacheComponents`); no usa `use cache`. La mejor marca por juego se calcula con `max(score) group by game_id` (consulta o vista `security_invoker`).
- La actualización del perfil es una Server Action `updateProfile({ playerName, avatar })` en `app/account/actions.ts`: valida, normaliza y devuelve error por campo (`player_name_taken` cuando salta el índice único).
- Siempre la publishable key; nunca `service_role`. El trigger usa `security definer` con `search_path` fijo.
- Regenerar `lib/supabase/database.types.ts` con el MCP tras cada migración.

Rutas:

| Ruta | Tipo | Función |
| ---- | ---- | ------- |
| `/account` | página (nueva) | Perfil, edición de nombre y avatar, historial. Sin sesión → `/login` |

## Implementation plan

1. Leer las guías de `node_modules/next/dist/docs/` sobre Server Actions, `redirect`, `cookies()` con `cacheComponents` y `<Suspense>`; consultar con `search_docs` los triggers sobre `auth.users` y RLS con `(select auth.uid())`. Verificación: notas con la API exacta antes de escribir código.
2. Migración `create_profiles_table`: tabla, índice único `lower(player_name)`, RLS, función `handle_new_user` (`security definer`, `search_path` vacío, a prueba de fallos), trigger `on auth.users insert` y backfill con resolución de colisiones. Verificación: `list_tables`; cada fila de `auth.users` tiene perfil; nombres únicos sin distinguir mayúsculas; `get_advisors` (security) sin avisos nuevos; un `signUp` de prueba crea el perfil.
3. Migración `add_scores_user_id` (columna, índice, política de insert ajustada) y regenerar `database.types.ts`. Verificación: los 3 puntajes existentes quedan con `user_id` nulo; insertar con un `user_id` ajeno falla por RLS; invitado (sin `user_id`) inserta.
4. Crear `lib/avatars.ts` (ids, `DEFAULT_AVATAR`, normalización de id desconocido) y un componente `components/avatar.tsx` con pixel-art en SVG/CSS usando los tokens del portal. Usar `/frontend-design` para el set. Verificación: `npx tsc --noEmit`; captura de todos los avatares en `.playwright-screenshots/`.
5. Actualizar `submitScore`: con sesión (`getClaims`/`getUser` en servidor) lee el perfil, guarda `user_id` y `player_name` del perfil e ignora el nombre del cliente; sin sesión, comportamiento actual. Verificación: con sesión y `name: "HACK"` en la petición se guarda el nombre del perfil y `user_id`; invitado guarda `user_id` nulo; `updateTag("scores")` sigue funcionando.
6. `SessionProvider` y nav: leer `profiles` tras montar (`name`, `avatar`), `refreshProfile`, `signOut` con redirección a `/` y resultado `{ ok }` (sin parpadeo de páginas con datos de sesión), y reemplazar el botón de cerrar sesión por un menú desplegable accesible (`aria-haspopup`, `aria-expanded`, cierre con Escape y al hacer clic fuera, foco al abrir) con "Mi perfil" y "Cerrar sesión"; en el panel móvil, las mismas entradas. Verificación: la nav muestra avatar y nombre sin recargar; cerrar sesión desde el menú lleva a `/` y la nav vuelve a "Iniciar Sesión"; se maneja con teclado.
7. Crear `app/account/page.tsx` y componentes (`components/account-profile.tsx`, `account-history.tsx`) más la Server Action `updateProfile`; guard: sin sesión → `/login` (en la página, y `proxy.ts` solo refresca). Incluir edición de nombre con errores por campo (vacío, más de 10, caracteres inválidos, ya tomado), selector de avatar, mejor marca por juego y últimas 10 partidas, y estado vacío sin partidas, y el botón "CERRAR SESIÓN" (deshabilitado mientras se ejecuta, aviso si falla). Usar `/frontend-design` y las clases `auth-card`/`field`/`form-error`. Verificación: renombrar actualiza la nav sin recargar; un nombre en otra capitalización de uno existente se rechaza; el avatar persiste tras recargar; cerrar sesión desde `/account` lleva a `/`.
8. `components/game-player.tsx`: con sesión, el nombre del modal es el del perfil y no editable, y se muestra "TU MEJOR MARCA" del juego (consulta al abrir el modal); sin sesión, sin cambios. Verificación: guardar un puntaje con sesión aparece en el historial de `/account` y en el ranking con el nombre del perfil; como invitado todo igual que antes.
9. Actualizar `CLAUDE.md` y probar en el navegador (Playwright MCP, capturas en `.playwright-screenshots/`): `/account` en escritorio y móvil (390 × 844), menú de la nav, renombrar, cambiar avatar, historial, invitado y que usuario A no pueda actualizar el perfil de B (consulta con RLS). Verificación final: `npm run lint` y `npm run build` sin errores; sin errores de hidratación ni de consola en `/account`, `/login`, `/` y `/games/asteroids/play`.

> Antes de escribir código de Next (pasos 5 a 8), leer la guía correspondiente en `node_modules/next/dist/docs/` según `AGENTS.md`. `/frontend-design` aplica a `/account`, los avatares y el menú de la nav.

## Acceptance criteria

- [ ] Al registrarse por correo, Google o GitHub se crea una fila en `profiles` con un nombre de 1 a 10 caracteres; si el trigger falla, el usuario se crea igualmente.
- [ ] Todo usuario existente antes de la migración tiene perfil y no hay dos nombres iguales sin distinguir mayúsculas (`select lower(player_name), count(*) … having count(*) > 1` vacío).
- [ ] `/account` sin sesión redirige a `/login`; con sesión muestra avatar, nombre y correo.
- [ ] Cambiar el nombre a uno vacío, de más de 10 caracteres o con símbolos distintos de letras, números, `_` y `-` muestra error por campo y no cambia nada.
- [ ] Cambiar el nombre a uno existente con otra capitalización (`px_kai` frente a `PX_KAI`) se rechaza con "ese nombre ya está en uso".
- [ ] Tras guardar un nombre válido, la nav lo muestra sin recargar y tras recargar sigue mostrándolo; los puntajes anteriores conservan el nombre antiguo.
- [ ] Elegir un avatar lo muestra en `/account` y en la nav, y persiste tras recargar; `profiles.avatar` solo acepta ids de `AVATARS` (CHECK).
- [ ] Un usuario no puede actualizar el perfil de otro (la consulta con su sesión actualiza 0 filas) ni insertar ni borrar perfiles desde el cliente.
- [ ] `submitScore` con sesión guarda `user_id` y el `player_name` del perfil aunque el cliente envíe otro nombre; sin sesión guarda `user_id` nulo y funciona como antes.
- [ ] Un insert directo en `scores` con un `user_id` distinto al de la sesión falla por RLS.
- [ ] `scores` sigue sin `update` ni `delete`, y los puntajes existentes no cambian.
- [ ] `/account` muestra la mejor marca por juego y las últimas 10 partidas del usuario, solo las suyas, y un estado vacío si no tiene partidas.
- [ ] El modal de fin de partida con sesión muestra el nombre del perfil sin poder editarlo y "TU MEJOR MARCA" del juego; sin sesión muestra "INVITADO" editable.
- [ ] El botón de la nav con sesión abre un menú con "Mi perfil" y "Cerrar sesión" (Escape y clic fuera lo cierran; se maneja con teclado); cerrar sesión elimina la sesión (cookies `sb-*`), redirige a `/` y la nav vuelve a "Iniciar Sesión".
- [ ] `/account` tiene un botón "CERRAR SESIÓN" que, desde esa página, cierra la sesión y redirige a `/` (sin mostrar los datos del perfil después); desde cualquier otra página (p. ej. `/games/asteroids/play`) también termina en `/`.
- [ ] Mientras `signOut` se ejecuta el botón está deshabilitado; si falla, se muestra un aviso en español y la sesión sigue activa.
- [ ] En 390 × 844 el panel lateral muestra "Mi perfil" y "Cerrar sesión" y `/account` no desborda horizontalmente.
- [ ] `get_advisors` (security) no muestra avisos nuevos; el repositorio no contiene `service_role` y `.env.example` no cambia.
- [ ] `npm run lint` y `npm run build` terminan sin errores, sin errores de hidratación ni de consola en `/account`, `/login`, `/` y `/games/asteroids/play`.

## Decisions

- **Sí:** tabla `profiles`. Decisión del usuario; sustituye a `user_metadata.player_name` como fuente de verdad porque unicidad, avatar y lectura pública lo exigen. Revierte el "No" de SPEC 13, que lo reservaba para este caso.
- **No:** seguir con `user_metadata`. Sin unicidad ni lectura pública del nombre.
- **Sí:** nombres únicos sin distinguir mayúsculas (índice sobre `lower(player_name)`). Decisión del usuario; el nombre se muestra en el ranking y no debe poder suplantarse con otra capitalización.
- **Sí:** avatar de un set fijo de pixel-art con el id en `profiles.avatar`. Decisión del usuario; encaja con la estética del portal y evita Storage, moderación y límites de tamaño.
- **No:** subir imágenes ni iniciales con color. Descartado.
- **Sí:** `scores.user_id` nullable con `on delete set null`. Decisión del usuario; invitados siguen anónimos, habilita historial y "tu mejor marca", y borrar una cuenta no borra el ranking.
- **Sí:** con sesión, `submitScore` toma `user_id` y nombre del perfil en el servidor. Decisión del usuario; no se confía en el nombre del cliente.
- **Sí:** `scores.player_name` como copia histórica; renombrar no toca puntajes previos. Decisión del usuario; evita `update` sobre `scores` y mantiene la RLS sin modificación.
- **No:** reasignar los puntajes anónimos existentes. Decisión por defecto, no discutida: no hay forma fiable de saber de quién son.
- **Sí:** historial con mejor marca por juego y últimas 10 partidas. Decisión del usuario.
- **Sí:** menú desplegable en la nav (Mi perfil · Cerrar sesión). Decisión del usuario; corrige el botón que cerraba sesión al instante.
- **Sí:** cerrar sesión siempre redirige a `/`, también desde `/account`, y hay un botón "CERRAR SESIÓN" en `/account` además del de la nav. Decisión del usuario; evita dejar visibles datos de una sesión inexistente.
- **Sí:** estado de envío y aviso de error al cerrar sesión; si falla, la sesión se conserva. Decisión del usuario (de acuerdo con la propuesta).
- **Sí:** el nombre del modal de fin de partida no es editable con sesión. Decisión por defecto, no discutida: el nombre viene del perfil y se renombra en `/account`.
- **Sí:** guard de `/account` en la propia página y no en `proxy.ts`. Decisión por defecto, no discutida: `proxy.ts` solo refresca la sesión y redirige `/login`; el resto del portal sigue siendo público.
- **Sí:** actualizar el perfil con una Server Action (`updateProfile`), a diferencia del login de SPEC 13. Decisión por defecto, no discutida: valida y normaliza en servidor, y no depende de `onAuthStateChange`; la nav se actualiza con `refreshProfile()`.
- **Sí:** lecturas del historial sin `use cache`, con el cliente de `server.ts` dentro de `<Suspense>`. Decisión por defecto, no discutida: dependen de la sesión.

## Risks

| Risk | Mitigation |
| ---- | ---------- |
| Un trigger que falla bloquea el registro de todos los usuarios | `security definer`, `search_path` fijo, manejo de colisiones en bucle acotado y prueba de `signUp` real en el paso 2 antes de seguir |
| Colisiones de nombre en el backfill y en cuentas OAuth nuevas | Sufijo numérico recortando a 8 caracteres; el usuario puede renombrar en `/account` |
| Insertar puntajes con un `user_id` ajeno saltándose la Server Action | La política de insert exige `user_id is null or user_id = auth.uid()`; criterio de aceptación con prueba |
| Suplantación de nombres ofensivos o engañosos | La unicidad lo reduce; sin moderación (fuera de alcance, mismo riesgo que SPEC 06) |
| Carreras al renombrar (dos usuarios eligen el mismo nombre a la vez) | El índice único decide; la Server Action traduce el error de unicidad a un mensaje por campo |
| Parpadeo de la nav (nombre y avatar llegan tras montar) | Estado inicial `null` como en SPEC 13; aceptado |
| Lecturas dependientes de sesión rompen el prerender con `cacheComponents` | Consultas dentro de `<Suspense>` o en el cliente; sin `use cache` |
| El spec es grande (dos migraciones, acción, página, nav) | El orden del plan deja el backend verificable antes de la UI; si crece, separar historial en otro spec |

## What is **not** in this spec

- Subida de imágenes de avatar, moderación y filtro de nombres.
- Perfiles públicos de otros jugadores y avatar en el ranking o la home.
- Cambio de correo o contraseña, borrado de cuenta y MFA.
- Reasignar puntajes anónimos antiguos, anti-trampa y rate limit.
- Realtime, Edge Functions, dominio propio en Resend y tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
