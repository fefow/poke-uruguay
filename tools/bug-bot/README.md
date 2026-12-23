# Bot explorador (busca bugs)

Un bot que juega solo, mapa por mapa, en un navegador sin pantalla, y anota lo que parece roto. No mira la imagen:
lee el estado del juego (`window.__qa` de la build QA) y usa las mismas teclas que un jugador. No saca capturas.

Prefiere los tiles y mapas que menos vio (curiosidad), habla con la gente, pasa diálogos con A/B y pelea eligiendo
«Luchar» y un movimiento con PP.

## Qué reporta

| tipo | qué es |
|---|---|
| error / consola | error de JavaScript o «Ups, algo salió mal» |
| softlock | diálogo, menú, escena o batalla que no termina aunque se apriete A/B |
| atrapado | el jugador no se puede mover para ningún lado y no hay escena |
| pared | el mapa dice que un tile se camina (y no hay nadie ahí), pero el juego no deja entrar |
| solido | el jugador quedó parado sobre un tile que el mapa marca sólido |
| guardado | la partida deja de pasar `validateSave` (por ejemplo, una flag nueva no aceptada) |
| fuera | posición fuera del mapa o el juego salió del modo juego |

`static.mjs` agrega, sin abrir el juego: bordes de llegada sin tile caminable, salidas de un solo sentido,
mapas a los que no lleva nada (huérfanos) y favores, mini historias o leyendas en mapas inalcanzables.

## Cómo correrlo (Windows, PowerShell o CMD)

Playwright ya es una dependencia de desarrollo del proyecto. En la carpeta del juego
(por ejemplo `C:\Users\fefo_\Downloads\pokemonX`), una sola vez:

```
pnpm install
pnpm exec playwright install chromium
```

Después, cada vez:

```
pnpm bot:static
pnpm bot
```

Con npm es lo mismo: `npm install`, `npx playwright install chromium`, `npm run bot:static`, `npm run bot`.

Opciones (con npm van después de `--`):

```
pnpm bot --maps colonia,lab --secs 30
pnpm bot --profile inicio --seed 7 --limit 20 --workers 2 --trace
npm run bot -- --maps colonia,lab --secs 30
```

- `--maps` solo esos mapas · `--secs` segundos por mapa (12-20 va bien) · `--workers` pestañas en paralelo
- `--profile avanzado` (12 medallas, herramientas, equipo nivel 70; por defecto) o `inicio` (solo el inicial)
- `--seed` cambia el recorrido · `--trace` imprime una línea por segundo de lo que ve el bot · `--no-build` reusa `dist/`

La pasada completa (227 mapas, 12 s, 3 pestañas) tarda unos 20-30 minutos.
El reporte queda en `tools\bug-bot\out\report.md` (y `report.json`); la carpeta `out` no se sube al repo.

## Límites

Encuentra bugs de jugabilidad, no de diseño (un texto mal escrito, un sprite feo, el balance). Cada mapa empieza
desde una entrada con una partida fija, así que no recorre la historia en orden. Un hallazgo «pared» o «atrapado»
es un candidato: hay que mirarlo en el juego antes de arreglarlo.
