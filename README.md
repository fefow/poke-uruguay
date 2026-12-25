# Poke Uruguay: La tierra de los charrúas

A single-player, low-poly 3D creature-collecting RPG set in Uruguay. Explore from Colonia del Sacramento to the Quebrada de los Cuervos, catch 42 original creatures inspired by Uruguayan wildlife (carpincho, ñandú, hornero, tero, yacaré, lobo marino…), beat three gyms, stop Equipo PP, and become Champion at the Estadio Centenario. After the credits the game keeps going, with legendary creatures to find and a Champion rematch.

No Nintendo names or assets are used. All art is generated in code (canvas pixel art), all music is chiptune synthesized with Web Audio.

## Play

```bash
npm install        # only needed for the production build
npm run dev        # serves the folder at http://localhost:8080
```

Open `http://localhost:8080`. No build step is needed in development: the game is plain ES modules.

**Controls:** arrows / WASD move · hold Space for 2x speed (walking and battles) · Z = A · X or Shift = B · Enter, Esc or M = menu · N toggles music · O opens settings · P toggles the team panel. Gamepads work, and phones get on-screen touch controls.

**TypeScript:** `npm run typecheck` runs `tsc --noEmit`; the build (esbuild) strips types. The two editor-written override files stay plain `.js`.

**Bug log:** the 🐞 button (or F2) opens a panel that records errors automatically, plus map changes and battles as context. You can add your own notes, then copy the report, download it as a .txt, or open a prefilled GitHub issue. If you paste a fine-grained GitHub token (Contents: write on this repo only) into the panel, it is kept only in that browser and the log is uploaded automatically to `reports/<device>.json` on the `bug-reports` branch.

**Wiki:** a player's guide lives in `docs/wiki/` (Markdown with graded hints) and is published at `/wiki/` by `npm run build` (`tools/wiki.mjs`). The pause menu opens it ("Ayuda (wiki)").

## Build and deploy to a VPS

```bash
npm run build      # -> dist/ (static site) and dist/urumon.html (single file)
npm test           # unit tests + map checks
```

Copy `dist/` to any static host (nginx, Caddy…). Serve it over HTTPS so the offline service worker and Web Crypto work; it still runs on plain HTTP.

## What's inside

| Area | Where |
| --- | --- |
| Boot, loader, game loop | `src/main.ts` |
| World maps, NPCs, trainers, story scripts | `src/data/maps.ts`, `src/data/story.ts` |
| Creatures, moves, items, type chart | `src/data/*.js` (deep-frozen at runtime) |
| Overworld engine (movement, warps, encounters, trainer sight) | `src/game/world.ts` |
| Battle rules (pure, seeded, replayable) | `src/game/battle-engine.ts` |
| Battle presentation | `src/game/battle-scene.ts` |
| Menus: team, bag, PokeDex, card, options, save, shop, PC | `src/game/menus.ts` |
| Title, intro, hall of fame, credits | `src/game/scenes.ts` |
| Pixel art generators | `src/gfx/` |
| Save system | `src/save/` (provider interface, signing, validation) |
| Supabase schema for the VPS phase | `supabase/schema.sql` |
| Security notes | `docs/SECURITY.md` |

### Content

- 8 regions: Colonia, Ruta 1, Montevideo (Rambla, Palacio Salvo, Estadio Centenario), Ruta Interbalnearia, Maldonado (La Mano), Cabo Polonio, Ruta 8, Treinta y Tres / Quebrada de los Cuervos. 17 interiors.
- 42 creatures across 13 types, 3 starters (Ceibito, Tejuchispa, Carpinchito), evolutions, 60+ moves (Danza Candombe, Mate Amargo, Garra Charrúa, Rayo Pampero…).
- Items with local flavor: Té de Marcela, Mate, Dulce de Leche, Chivito, Alfajor, Torta Frita, Garrapiñada.
- Story: rival Paolo, Maestro Tabárez, three gym leaders, Equipo PP (Bruma, Brumario, Garúa), Champion Obdulio, hall of fame, credits, post-game legendaries (Pamperón, Ballenaplata, Soldemayo).

### Modern web features used

ES modules, private class fields, HMAC save signing with Web Crypto (plus a pure-JS fallback), View Transitions, CSS nesting, `@property` animated HP bars, `oklch()` colors, container query units for a UI that scales with the screen, `@starting-style` entry animations, `dvh` units and safe-area insets, Gamepad API, Pointer Events touch controls with haptics, PWA manifest + service worker, Web Audio synthesis, and a real-clock day/night tint.

## Saves: accounts on a self-hosted Supabase

Saves go through one interface (`list / load / save / remove`). With `backend: 'supabase'` (the default in `src/save/config.ts`) players sign in with **username + password** (`src/save/auth.ts`, plain `fetch` against Supabase Auth; the username maps to a synthetic `name@users.pokeuy.invalid` email, nothing is ever mailed) and their saves live in the `saves` table, so they can continue from any device. "Jugar sin cuenta" keeps the old behaviour (`LocalStorageProvider`), and on first sign-in the game offers to upload the saves found on the device.

Server setup (once, then on every change to the SQL; both files are idempotent):

1. Run `supabase/schema.sql` and `supabase/bug_reports.sql` in the database.
2. Build fingerprints (`getBuildHash()` in `src/save/index.ts`, changes when `SPECIES`, `MOVES` or `ITEMS` change) register themselves in `game_builds` on their first save. To retire one: `update game_builds set active = false where build = '<hash>';`
3. In Auth: email confirmation off, `GOTRUE_PASSWORD_MIN_LENGTH=8`, `SITE_URL` set to the game URL and CORS limited to that origin.
4. Keep the Supabase origin in `connect-src` of the Content-Security-Policy in `index.html`.

There is no password recovery by design (no email): reset a password from Supabase Studio → Authentication → Users.

See `docs/SECURITY.md` for what is protected today and the plan for server-authoritative validation.
