# Base de datos del juego en Supabase

Cuentas (usuario + contraseña), partidas en la nube y reportes de errores viven en un
proyecto de Supabase. Sin proyecto configurado el juego funciona igual, pero sin cuentas:
las partidas quedan solo en cada navegador.

## 1. Crear el proyecto

1. Entrar a supabase.com → **New project**. Región sugerida: São Paulo (`sa-east-1`), la más cercana a Uruguay.
2. Guardar la contraseña de la base en un lugar seguro. El juego no la usa y nadie más la necesita.

## 2. Crear las tablas

1. **SQL Editor** → **New query**.
2. Pegar todo `supabase/schema.sql` → **Run**. Si avisa que hay operaciones destructivas
   (`drop policy`, `drop constraint`), confirmar: solo rehacen reglas, no borran datos.
3. Nueva query: pegar todo `supabase/bug_reports.sql` → **Run**.

Los dos archivos se pueden volver a correr cuando cambien; no borran partidas.

Qué crean:
- `saves`: una fila por cuenta y ranura (1 a 10). Cada jugador solo lee y borra las suyas (RLS).
  Escribir solo se puede con `submit_save()`, que revisa la partida antes de guardarla.
- `game_builds`: huellas de versión del juego. Se registran solas en el primer guardado.
  Para retirar una: `update game_builds set active = false where build = '<huella>';`
- `save_audit`: partidas rechazadas y por qué (solo visible desde el panel).
- `bug_reports`: reportes de errores del juego. Los jugadores solo pueden insertar.

## 3. Configurar Auth

**Authentication → Sign In / Providers → Email**:
- **Enable Email provider**: activado.
- **Confirm email**: DESACTIVADO. El juego usa correos inventados
  (`usuario@users.pokeuy.invalid`) y nunca manda mails.
- **Minimum password length**: 8.

**Authentication → URL Configuration**:
- **Site URL**: `https://fefow.github.io/poke-uruguay/`

No hay recuperación de contraseña. Para cambiar una: **Authentication → Users** → el usuario → reset password.

## 4. Conectar el juego

**Project Settings → API Keys** (o **Connect**):
- **Project URL**: `https://<ref>.supabase.co`
- **Publishable key** (`sb_publishable_...`) o la **anon key** legacy.

Pegar las dos en `const PROJECT = { url: '...', anonKey: '...' };` en `src/save/config.ts`.

Nunca usar la **service_role** ni una **secret key** (`sb_secret_...`): saltean todas las
reglas y ese archivo llega a todos los jugadores. Un test lo impide.

El CSP de `index.html` ya permite `https://*.supabase.co`. Otro dominio hay que sumarlo a `connect-src`.

## 5. Partidas de antes

Cuando un jugador inicia sesión, el juego sube solo las copias que su navegador guardó
para esa cuenta (`urumon:backup:<usuario>:<ranura>`) y que el servidor no tiene. Tras
perder la base vieja alcanza con crear la cuenta otra vez con el mismo nombre, en el
mismo navegador donde jugaba. Las partidas jugadas sin cuenta se siguen ofreciendo para subir.

## Notas del plan gratis

- Un proyecto gratis se pausa tras 7 días sin uso. Se reactiva desde el panel.
- Sin backups automáticos descargables en el plan gratis: exportar a mano de vez en cuando
  (**Database → Backups** o `pg_dump` con la cadena de conexión).
