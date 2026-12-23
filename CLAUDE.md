# Poke Uruguay: reglas del proyecto

## Historia
`docs/HISTORIA.md` es el documento único y actualizado de la historia. **Todo cambio que toque la historia** (orden de ciudades o gimnasios, líderes, jefes del PP, misiones, eventos, favores, mini historias, objetos o MT de historia, diálogos clave, final) debe actualizar `docs/HISTORIA.md` en el mismo PR, y la línea «Última actualización» con fecha y versión.

## Wiki para jugadores
`docs/wiki/*.md` es la wiki del juego (se publica en Pages como `/wiki/`, la arma `tools/wiki.mjs` desde `build.mjs` y se abre desde el menú de pausa, «Ayuda (wiki)»). **Todo cambio de historia, mapas o mecánicas** (lo mismo que actualiza `docs/HISTORIA.md`, y además: caminos y bloqueos, herramientas y la medalla que piden, mecanismos de gimnasios o edificios, controles, menús, eventos, festivales, favores, cañas, Safari, Casino, Liga y posliga) debe actualizar la página que corresponda de la wiki **en el mismo PR**.
- Escribir para el jugador, sin nombres de código (flags, ids, archivos) y sin capturas de pantalla.
- Nada de spoilers a la vista: primero lo que el jugador ve y tiene que lograr; las ayudas van en bloques `:::pista` (de más vaga a más concreta) y la respuesta completa en `:::solucion`. Las sorpresas de historia van en `:::spoiler Texto`.
- Las tablas de criaturas, tipos, objetos, MT, líderes, Alto Mando y favores salen solas de los datos (`{{auto:...}}` en `tools/wiki.mjs`): no copiarlas a mano.
- Una página nueva se agrega en `PAGES` de `tools/wiki.mjs`. La prueba «wiki» de `tests/unit.test.mjs` exige que todos los enlaces lleguen a una sección y que estén cada gimnasio, cada ciudad y cada mini historia.

## Flujo
- PR a main; no se mergea hasta que el usuario lo pida.
- Subir `VERSION` en `src/version.ts` en cada publicación.
- `npx tsc --noEmit`, `npm test` y `npm run build` antes de empujar.
- Las flags nuevas de historia deben aceptarse en la validación de partidas.

## Sprites de personajes
- El look `mom` es **solo** de la madre del protagonista (su casa y su cara en el diálogo). Ningún otro NPC, entrenador, mini historia, favor, evento, festival ni mapa del editor puede usarlo: elegir otro look que encaje (mujeres adultas: `maestra`, `campesina`, `artesana`, `abuela`, `turista`). La prueba «looks: the mother's sprite…» de `tests/unit.test.mjs` falla si aparece en otro lado.
- Todo sprite de NPC es 16x17 (los de PixelLab se ajustan con `npc_box.py`).
