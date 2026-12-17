# Poke Uruguay: la historia completa

> **Documento vivo.** Es la fuente de consulta de la historia. Cada cambio de historia (jefes, orden de ciudades, diálogos clave, eventos, misiones, MT, objetos de historia) debe actualizar este archivo **en el mismo PR**. Ver `CLAUDE.md`.
> Última actualización: 2026-12-17 (v327)
>
> Entrenadores: cada entrenador usa en batalla un retrato grande dibujado a partir de su sprite del mapa, y su nombre, título y sprite corresponden a la misma persona (mujer con nombre y título de mujer, hombre con nombre y título de hombre; Don/Doña solo para gente mayor o de campo).

## Dónde está cada cosa en el código

| Qué | Archivo |
|---|---|
| Orden de ciudades, localidades, rutas y niveles | `src/data/route.ts` (`STOPS`, `badgeOf`, `stopBand`, `gymAce`) |
| Líderes, Alto Mando, Campeón, jefes y guiones | `src/data/story.ts` (`LEADERS`, `ELITES`, `CHAMPION`, `EVENTS`, `GATE_STORY`, `SCRIPTS`) |
| Misiones de edificios tomados por el PP | `src/data/story.ts` `EVENTS` + salas en `maps-act2.ts` (`eventRoom`) |
| Historias y personajes de rutas | `route-stories.ts`, `route-folk.ts`, `route-flavor.ts`, `maps-route.ts` |
| Favores entre pueblos | `favors.ts` |
| Mini historias (cadenas de eventos) y festivales de pueblo | `mini-stories.ts` (`festival: true` en los festivales) |
| Eventos opcionales (quiz, payada, concurso de bichos) | `events.ts` |
| Las cinco leyendas, Tabárez como mentor, ex miembros del PP | `leyendas.ts` (`LEYENDAS`, `tabarezTalk`, `addLeyendas`) |
| Amistad con Ramón | `amistad.ts` |
| Huevo | `egg.ts` |
| Represa de Salto Grande (exterior, sala de turbinas con grúa puente, sala de control) | `represa.ts` (3D en `gfx/represa-3d.ts`) |
| Medidor de Niebla (plantas del PP) | `toxicity.ts` (`PP_PLANTS`, total 85 puntos + 15 de máquinas sueltas) |
| Diario de viaje | `src/data/journal.ts` (`journalSections`) |
| Planos y árbol de creación | `src/data/blueprints.ts` (`BLUEPRINTS`, `resolveBlueprints`) |
| Habla regional | `regional-speech.ts`, `docs/habla-regional.md` |
| Nombres de entrenadores | `trainer-names.ts` |
| Diálogos de noche (NPC al aire libre) | `night-talk.ts` |

Notas de lectura: los campos `order` y `badge` dentro de `LEADERS` son heredados. **Manda el orden de `STOPS`** (la medalla N es la del N-ésimo gimnasio de la ruta).

## Premisa

- El **Maestro Tabárez** (ex director técnico, hoy estudia las criaturas del Uruguay) tiene su laboratorio en Carmelo. Su sobrino y tu rival es **Facu**.
- El **Cardenal Azul** (especie `pamperon`) trae el viento **pampero**: cuando cruza el país el cielo se limpia y la niebla se va.
- Tabárez y el **Dr. Díaz** estudiaron años ese ciclo en el Observatorio del Cerro (Piriápolis): el **Proyecto Pampero**. Díaz quiso vender el clima (si el Cardenal no vuela, la niebla se queda y se cobra), Tabárez se negó y Díaz se fue. De ahí nace el **Equipo PP**.
- El PP vende niebla artificial, controla máquinas de niebla y plantas (frigorífico, represa, torres, fábricas) y se apoderó de edificios clave.
- El compañero inicial del jugador nació en el laboratorio durante el proyecto: guarda un eco del ciclo del viento, por eso el PP lo persigue (Tabárez lo confiesa en Fray Bentos).
- La historia es lineal, con decisiones reales de niebla (`fog1` a `fog3` en Anglo, Represa y Minas: el jugador elige si apaga por completo la máquina o deja un relevo local bajo control del pueblo) que definen una línea del epílogo. Facu nunca se une al PP.
- Reglas de redacción: español rioplatense neutro, tono serio, sin diminutivos; los líderes son jefes de organismos del Estado o figuras históricas de la ciudad; nunca el nombre real de una persona viva en su cargo actual (solo el cargo con nombre de pila).

## Intro (cinemática de apertura)

`src/game/scenes.ts` (`SHOTS`). Se ve al abrir el juego, antes de la pantalla de título; en una partida nueva no se repite si ya se vio en esa sesión. Dura unos 14 segundos, no tiene narración y se corta con cualquier tecla o con el botón «Saltar intro». Las criaturas son los sprites del juego animados cuadro por cuadro con PixelLab y los fondos son pixel art de PixelLab (`src/gfx/intro-vfx-data.ts`: hojas `anim_*` y `INTRO_BG`).

1. **Amanecer en las cuchillas**: el ñandú cruza corriendo mientras la cámara hace un paneo.
2. **Costa al atardecer**: la Ballenaplata nada y sale a la superficie con una salpicadura.
3. **Tormenta**: caen dos rayos, el Cardenal Azul baja aleteando y el cielo se despeja (con arcoíris).
4. **Los tres**: de noche, junto a la casa de Tabárez en Carmelo, Ceibo, Tejuchispa y Carpincho aparecen uno por uno en un haz de luz.
5. **Título**: sale el Sol de Mayo, hay estallidos dorados y cruza el Cardenal Azul. «Poke Uruguay / La tierra de los charrúas».

Después de elegir Nueva partida sigue la presentación de Tabárez en el laboratorio (sin cambios).

## Equipo PP

| Personaje | Rol | Dónde | Notas |
|---|---|---|---|
| **Bruma** | Administradora | Frigorífico Anglo (Fray Bentos), Torre de Niebla (Artigas), Cabo Polonio, Torre del puerto (Montevideo) | Cuatro combates en la historia principal + duelo final en Cabo Polonio durante «El regreso del pampero» |
| **Garúa** | Comandante | Represa (Salto), Fábrica de Minas, Torre del puerto (Montevideo) | Tres combates |
| **Brumario** | Jefe del este | Quebrada de los Cuervos (Treinta y Tres), Torre del puerto (Montevideo) | Tiene al Cardenal Azul entre dos máquinas de niebla en la Quebrada; vuelve después de la Liga en «El regreso del pampero» |
| **Almada** | Investigador, ex alumno de Tabárez | Observatorio del Cerro (Piriápolis) | Deja el PP al perder y lleva el registro a Tabárez |
| **Dr. Díaz** | Fundador | Radio de Salto (transmisión al aire), Observatorio del Cerro (confrontación cara a cara), Montevideo (Torre del puerto) | Jefe final del PP; requiere las 12 medallas |
| Capataces (Ferreira, Rondeau, Bianchi, Cáceres, Vidal) | Jefes de edificio | Refinería, Parrilla, Aduana, Radio, Muelle | Ver misiones |
| **Capitán Salinas** | Jefe de la flota | Isla Gorriti (Maldonado) | Quiere atrapar a Ballenaplata; ver «El canto de Gorriti» |
| **Recluta Olivera** | Recluta | San José (alambre), Artigas (geodas), Rocha (laguna) | El mismo recluta en las tres ciudades: reconoce al jugador, duda cada vez más y deja el PP en Rocha |

**Después del PP (`anglo_clear`):** Olivera cuenta flamencos en la Laguna de Rocha, Bruma ayuda al farero en Cabo Polonio y Garúa desarma la fábrica de Minas con una orden del juzgado. Almada trabaja en el laboratorio de Carmelo desde que deja el PP (`obs_clear`). Brumario no vuelve hasta después de la Liga: aparece solo en el nido de la Quebrada, en el capítulo final (ver «El regreso del pampero»), y al terminarlo se va a trabajar a un vivero de Treinta y Tres.

## Recorrido por ciudades (orden de `STOPS`)

Cada pareja de ciudades tiene una localidad en medio. Las ciudades sin gimnasio cierran el camino con una persona (`GATE_STORY`) que se va cuando se cumple su condición.

1. **Carmelo.** Inicio. Tu madre te manda con Tabárez. Hablás con él antes de elegir (si después intentás irte sin elegir, el ayudante Gonzalo camina hasta la puerta y te frena: `lab_no_exit`); elegís inicial entre tres Pokeballs y el rival elige la que le gana a la tuya (Fuego → Agua, Agua → Planta, Planta → Fuego): rodea la mesa caminando, la toma del lado del frente (el mismo que el tuyo) y se da vuelta para mirarte.
2. **Colonia del Sacramento.** Hay que traerle a Tabárez la carta del almacén (se la da el vendedor; todas las tiendas del país las atiende el mismo vendedor, de camisa blanca y delantal verde). A cambio: PokeDex y 5 Pokeballs. Una vecina cierra la Ruta 1 hasta tener la PokeDex.
3. **Rosario** (localidad). Caña de pescar. En Bosque Grande hay una revancha corta con el rival.
4. **San José de Mayo.** El recluta **Olivera** se lleva el alambre de la intendencia; se lo vence y se abre el camino. Festival: **Fiesta del Mate**.
5. **Ecilda Paullier** (localidad).
6. **Trinidad. Gimnasio 1.** Elena, Instituto de Colonización, **Tierra**. Tras la medalla, el ayudante **Gonzalo** entrega el **Huevo**, que eclosiona a los 1000 pasos en Gato Pajero Nv8.
7. **Palmitas** (localidad). Cueva donde Marta, del Correo, está retenida por dos reclutas.
8. **Mercedes. Gimnasio 2.** Marta, Correo Uruguayo, **Normal**. Cerrado hasta liberarla. En la costanera aparece **Obdulio** mirando el río Negro (`ev_obdulio_mer`, antes de la 6.ª medalla), sin revelar todavía que es el Campeón.
9. **Villa Soriano** (localidad). **Ruta 2** (a Fray Bentos): ya no la cierran animales y nadadores; una balsa trabada con tres amarras, con tres cabrestantes en cada orilla que se sueltan en el orden justo (lo sabe un balsero de la orilla; si se erra, se reinician). En la orilla espera gente distinta (pescador, camionero, campesina, estudiante, etc.), cada una con su comentario; cuando se suelta la última amarra se van caminando.
10. **Fray Bentos. Gimnasio 3.** Zoraida, Centro de Información Toxicológica, **Veneno** (líder y entrenadores son todos de Veneno; las cajas de reactivos son el recorrido; la fachada y la sala conservan el arte original; el id interno sigue siendo `anglo`). Antes, el **Frigorífico Anglo** tiene cuatro pisos: **depósito** (estantes en serpentina, tres reclutas), **cámara de frío** (piso de hielo: el jugador patina en la dirección en que camina hasta que un cajón, una pared o una persona lo frena; hay que averiguar la secuencia de paradas hasta la escalera, la Credencial del operario está al otro lado), **oficinas** (despachos, el operario encerrado, un contador PP y la escalera) y la **oficina de Bruma junto a la sala de máquinas de niebla** (se llega por la sala de máquinas y se cruza hasta la oficina). Bruma defiende las máquinas; Tabárez llega, confiesa el origen del compañero y entrega el **Medidor de Niebla** (flag `anglo_pp`). Un obrero neutral del Anglo da el Ticket del Buquebus.
11. **Young** (localidad) y **Paysandú.** Misión del **Muelle** (Vidal, MT Bomba Lodo; al liberarlo, el Intendente de Paysandú agradece y entrega la MT: el muelle es de la comunidad, no tiene dueño). Caña Vieja en el muelle, Súper Caña en una casa.
12. **Termas de Guaviyú** (localidad) y **Salto. Gimnasio 4.** Horacio Quiroga, **Psíquico**. Misión de la **Radio** (Cáceres, MT Psíquico) y la **Represa** (Garúa, flag `represa_clear`). La Represa de Salto Grande es un mapa propio (`represa_ext`): es una **zona**, no un edificio: desde el borde oeste de Salto (la avenida) se pasa a la represa, como de una ciudad a una ruta, y se vuelve por el borde este. Se llega a la orilla este del muro, sobre el río Uruguay (vertedero, estación transformadora, torres de alta tensión; dos reclutas en la orilla, uno guarda el puente peatonal). La boca de la galería, al pie del muro en la orilla oeste, lleva a la **sala de turbinas** (`represa_1`), cruzada por el canal de fuga y dos fosos de turbina: se pasa con la **grúa puente** (la botonera llama la plataforma y la grúa cruza al jugador). Arriba, la galería de inspección y la **sala de control** (`represa_2`), donde espera Garúa. Mini historia El cuaderno de Quiroga.
13. **Belén** (localidad) y **Artigas.** Un minero pide echar a un recluta que se lleva geodas (otra vez Olivera). En el barrio de las canteras está la **Torre de Niebla** del PP (puerta `torre_1`, cartel al lado): el minero de la cooperativa no deja salir hacia Rivera hasta que se apague (`torre_clear`). Son tres pisos (`torre.ts`, tema `torre`); se entra por el piso 1 y se sube hasta el 3. Entre pisos no hay puertas: **escaleras de dos tramos con descanso** que se suben caminando (solo por el pie del primer tramo) hasta la boca de arriba, y en el piso siguiente se aparece junto al hueco de la bajada, por donde siempre se puede volver. Cada piso tiene su propio recorrido y la escalera en otro lugar: **compresores** (una barrera de compresores y tanques que solo deja pasar por la derecha, junto a la recepción; la escalera sube arriba a la izquierda; tanques, cajones de geodas, tres reclutas y un minero retenido), **sala de difusores** (se llega arriba a la izquierda; tres naves separadas por hileras de tanques, la del medio se cruza por abajo y la de la derecha por arriba; niebla densa que achica la vista del jugador y de los reclutas; un difusor por nave, cada uno con su **válvula**, que se cierra una vez y queda cerrada; con cada válvula la niebla se abre, y con las tres se corre la cortina de niebla que tapa el pie de la escalera, abajo a la derecha; está el **Dr. Salazar**), y la **cima** (se llega abajo a la derecha; sala de control del transmisor, con racks, escritorios y un recluta sobre la alfombra), donde Bruma espera delante del núcleo del transmisor. Con la torre liberada la cortina queda abierta para siempre (antes volvía a cerrarse y dejaba encerrado al que bajaba). Al vencerla el núcleo se apaga, los reclutas se van y vuelven los mineros de la cooperativa. Festival: **el carnaval de Artigas**. Mini historia **La canoa del Cuareim** (Surf, 4 piezas en el árbol de Planos: **Tablas de ceibo** del aserrador en la ruta Belén–Artigas, **Clavos de bronce** del herrero en Rivera, **Tarro de brea** del carpintero en Tranqueras y **Remos** en la costa de Belén).
   - **Diario de viaje — pestaña Planos (`blueprints.ts`).** Descubre recetas de herramientas y cadenas multipieza de forma híbrida: al hablar con el dueño/artesano se registra el plano completo con su árbol de piezas y pistas; si el jugador encuentra una pieza antes, se anota un plano incompleto (`???`) con la pieza hallada visible.
14. **Tranqueras** (localidad) y **Rivera. Gimnasio 5.** En la ruta, antes de la ciudad, Facu mide el viento para «el estudio» y no cree que sea del PP; tras el combate cuenta que vio la Torre de Artigas con sus propios ojos (`rival7`). Mariela, Ministra de Defensa, **Lucha**. Rivera tiene tres lugares: el gimnasio, la **Aduana** (misión de Bianchi, MT Puño Gaucho) y Mi Zoo (safari); donde estaba la Torre ahora hay una plaza. **Mi Zoo** tiene entrada de zoológico (quincho de paja, cartel «MI ZOO», ventanillas): adentro, el Boletero vende la entrada por tiempo y la Guardaparque controla los molinetes; mapa del parque, afiches y folletos se leen. El parque tiene cuatro sectores con sus criaturas: Monte nativo, Serranía, Pampa y Bañado (las de agua solo en sus lagunas). Durante la visita la mochila solo muestra Safari Balls y Galletas de Campaña.
15. **Paso del Río Tacuarembó** (localidad) y **Tacuarembó. Gimnasio 6.** Ramón, Ministro de Ganadería, **Planta**; lo conociste antes sin saber quién era (`amistad.ts`). Bicicleta y ciclovía. Misión de la **Parrilla** (Rondeau, MT Parrillada). Mini historia El potro del domador (Fuerza). **Fiesta de la Patria Gaucha** (`fiesta.ts`): empieza la primera vez que entrás al pueblo y dura dos días del reloj; el campo al noreste se vuelve predio con sortija, jineteada y taba (premios sin MT ni equipables) y regalo de un Criollo; al terminar el segundo día se desarma para siempre.
16. **Tupambaé** (localidad) y **Melo.** En la **Torre de las Ánimas** el Ánima del Sereno (`anima_clear`, MT Triturar) abre el camino.
17. **Arbolito** (localidad) y **Treinta y Tres. Gimnasio 7.** Juan A. Lavalleja, **Roca**. Al este está la **Quebrada de los Cuervos** (mapa propio, pide la medalla): el ayudante **Martín** sube detrás del jugador; **Brumario** custodia al Cardenal Azul; al vencerlo el Cardenal se va, Tabárez llega, cuenta la historia completa y entrega la **Pluma Azul** (`quebrada_clear`). El Cardenal se captura después de la Liga, en el capítulo final «El regreso del pampero». Festival: **Festival del Olimar**.
18. **Lascano** (localidad) y **Rocha.** La laguna está cubierta de niebla; Olivera vigila el camino a La Paloma y, al perder por tercera vez, apaga el aparato y deja el PP.
19. **La Paloma** (localidad, Guardería) y **Cabo Polonio.** Bruma robó la lámpara del faro; al vencerla se devuelve y el farero da el **Farol** (Destello).
20. **Maldonado. Gimnasio 8.** Lucía, OSE, **Agua**. Casino Peninsula (las fichas nunca vuelven a dinero; las tragamonedas son un minijuego sin texto dentro de la máquina, con 1, 3 o 5 líneas: filas y diagonales; música de salón suave).
    - Identidad de la ciudad (rehecha en v304 con la geografía real, mapa de 72x56): al oeste, Punta Ballena con pinos y **Casapueblo** sobre el acantilado; arriba, el centro de **Maldonado** con la **Catedral de San Fernando** (dos campanarios y cúpula) frente a la **Plaza San Fernando**, la Policlínica y la planta de OSE (gimnasio) junto al arroyo Maldonado; al este, el **Puente de La Barra** cruza el arroyo hacia La Barra y La Paloma. Al sur baja la **península de Punta del Este**: la **Rambla Mansa** (playa del lado de la bahía), la **Avenida Gorlero** al medio, la **Rambla Brava** con sus torres y **La Mano** en la arena (Parada 1), el **Casino Peninsula** en la primera manzana, el almacén sobre Gorlero, la feria artesanal de la **Plaza Artigas**, el **puerto de yates** con muelles, veleros y lobos marinos, y en la punta el **faro** con su plaza y la Playa de los Ingleses. Desde la costa se ven **Isla Gorriti** en la bahía e **Isla de Lobos** con su faro. Los vecinos comentan Casapueblo, el faro, la Mano y los lobos marinos.
    - **Canal de Gorriti (opcional, solo con la Canoa).** El mar de Maldonado está cerrado con rocas y agua profunda: la única ruta navegable es un hueco en el muro sur de la ciudad (entre boyas rojas), que abre un canal marcado de más de 240 casillas (en v304 el canal sale de la boca del puerto de yates, entre boyas rojas), con mar profundo y arrecifes a los lados, tres bancos de arena con objetos y nueve nadadores que suben de nivel hacia la isla. Un cartel en la playa y dos vecinos lo anuncian. Termina en **Isla Gorriti**: ruinas del Fortín de San Fernando, lobos marinos, dos entrenadores (Arqueólogo y Guardaparque), un guardaparque que cuenta del canto en el agua, tres objetos, turistas, el campamento de la bióloga, la Piedra Alta y la lancha del PP con sus reclutas. La isla es el lugar de **Ballenaplata**, que se atrapa durante el viaje con la mini historia «El canto de Gorriti» (ver Las cinco leyendas); ya no flota frente al puerto.
21. **Piriápolis** (localidad). **Observatorio del Cerro**: el **Dr. Díaz** en persona retira las tablas de calibración y confronta al jugador antes de retirarse; luego combate **Almada** (`obs_clear`, MT Terremoto). Facu y Tabárez escriben por celular.
22. **Minas.** Policlínica propia (`poli_min`) y **Fábrica**: Garúa (`pp_clear`, MT Vendaval, cinemática `fabrica_off`). Decisión de niebla `fog3`. En las sierras del pueblo, la mini historia **«Las huellas de la sierra»** lleva al **Yaguareté** (ver Las cinco leyendas).
23. **Casupá** (localidad) y **Florida. Gimnasio 9.** Juan M. Boiso Lanza, **Volador**. Tras la medalla Boiso regala el **Silbato del Hornero** (MO Vuelo, flag `got_vuelo`). Mini historia de leyenda **El sol de Piedra Alta** (Soldemayo sobre la Piedra Alta).
24. **Sarandí Grande** (localidad) y **Durazno. Gimnasio 10.** Candelaria, ANCAP, **Fuego**: el gimnasio, los entrenadores y los salvajes de la zona volcánica son todos de Fuego. Cerrado hasta liberar el **Depósito de la refinería** (Ferreira, MT Descarga). Los edificios tomados por el PP tienen fachada propia.
25. **San Ramón** (localidad) y **Canelones. Gimnasio 11.** Tomás, INAVI, **Bicho**. Concurso de Bichos; mini historia La vendimia (Tomás está en San Ramón, espantando tres enjambres, hasta que se despejan las parras). El gimnasio es un viñedo laberinto y hábitat de insectos (setos con uvas, flores y telarañas, colmenas, hongos gigantes, árboles); sus entrenadores usan solo criaturas de tipo Bicho.
26. **Las Piedras** (localidad; la ruta hacia Montevideo es el Camino Maldonado, cueva de tres veteranos y guardia de la Liga) y **Montevideo. Gimnasio 12.** Sofía, UTE, **Eléctrico**, en el Palacio de la Luz. El puerto queda cerrado por la Torre del puerto del PP (ver Final). Montevideo es la ciudad más grande del juego (64x42): se entra por el oeste, desde el Camino Maldonado, a través del Parque Batlle (Estadio Centenario con la Torre de los Homenajes); la Avenida Italia y el Bulevar Artigas bajan a 18 de Julio (Shopping, Policlínica, Palacio de la Luz) y a la Rambla con la playa Pocitos y su muelle. En el centro, la Plaza Independencia (monumento y mausoleo de Artigas, Palacio Salvo, Teatro Solís) y la Puerta de la Ciudadela, que lleva a la Ciudad Vieja: Mercado del Puerto, Plaza Matriz, el muelle con el Buquebus amarrado y la Torre del puerto. Del otro lado de la bahía se ve el Cerro con su fortaleza.

### Buquebus China Zorrilla

El Ticket del Buquebus llega de la mano del obrero del Anglo. En el barco (amarrado en el muelle de Fray Bentos) se pelea con Facu en cubierta; el capitán, mareado, pide un **Mate** y a cambio entrega el **Machete** y solo explica para qué sirve (abrir camino entre chircas y zarzales; no dice adónde ir ni qué medalla hace falta: eso lo cuenta el zarzal al intentar cortarlo). Después el barco zarpa para no volver (`ferry_done`, cinemática `ship_leaves`).

### Final

1. En la Rambla de Montevideo aparece **Obdulio** (`ev_obdulio_mvd`, antes de ser Campeón), entrega un Chivito y señala el cielo pesado sobre el puerto.
2. Con las 12 medallas y la Fábrica de Minas liberada (`pp_clear`), en Montevideo se abre la **Torre del puerto** (sede del PP, 3 pisos diseñados a medida de 16×10: `sede_1`, `sede_2`, `sede_3` en `maps-act2.ts`; sus reclutas escalan al nivel de Montevideo y las escaleras exigen haber vencido a los jefes de cada piso). Piso 1: **Bruma** (flag `ev_sede_1`); los reclutas confirman los cortes de UTE, frontera y combustible hechos por los Líderes. Piso 2: **Brumario** y **Garúa** en dos tandas (`ev_sede_2a`, `ev_sede_2`, premio Pan casero ×2); al vencerla llega **Facu**, frena a los refuerzos y cura al equipo antes de subir. Cúpula: **Dr. Díaz**; aparecen caminando Facu, Tabárez y el Cardenal Azul, y se apaga la niebla (flag `anglo_clear`, el Medidor baja a 0 %). Hasta entonces el Estadio Centenario está cerrado y la gente de Montevideo lo explica.
3. **Liga en el Estadio Centenario:** Estela (aire), Teófilo (roca y tierra), Dolores (veneno y bicho), Federico (lucha y normal), duelo final con **Facu** (Nv 66–68, a la altura del Alto Mando y Obdulio) y el Campeón **Obdulio** (reconoce al jugador de los encuentros previos, con revancha).
4. Epílogo: semanas después, en Carmelo (accesible también con el Silbato del Hornero aterrizando frente al laboratorio), se habla de legendarias (viento helado en la Quebrada, un canto en Maldonado) y Tabárez deja dicho que el jugador pase por el laboratorio. Ahí empieza el capítulo final, **El regreso del pampero** (ver Las cinco leyendas).

## Mecanismos de los gimnasios (`gym-puzzles.ts`, `gym-layouts.ts`)

Cada gimnasio tiene su propio camino hasta el líder. El estado del mecanismo vive solo mientras se está adentro: al salir y volver a entrar todo se reinicia (un carro atascado nunca encierra a nadie). El guía de la entrada cuenta de qué se trata el mecanismo, nunca la solución. Las pruebas (`tests/unit.test.mjs`) simulan cada gimnasio y exigen que se resuelva, que no sea trivial y que no deje atrapado.

| Gimnasio | Mecanismo |
|---|---|
| Trinidad, Colonización (Tierra) | Un galpón con tres parcelas cercadas con alambre, una por tramo. La tranquera de cada parcela se abre cuando está arada entera; la tierra arada no se vuelve a pisar (pisar un surco deja la parcela sin arar). Los tacurús obligan a pensar el recorrido; la última parcela está frente a la oficina de Elena. |
| Mercedes, Correo | Cintas transportadoras (única vez que se usan). |
| Fray Bentos, Centro Toxicológico | Cajas de teletransporte de reactivos. |
| Salto, Quiroga (Psíquico) | Carros de libros que se empujan (nunca se tiran) y tapan cada hueco entre pasillos. |
| Rivera, Defensa (Lucha) | Cuartel dividido en patio central, dos alas de entrenamiento (capoeira al oeste y karate al este) y dos garitas al norte; cuatro puestos de control mueven las barreras en pares y encienden las dos balizas que destraban la barrera del despacho de Mariela. |
| Tacuarembó, MGAP (Planta) | Una pared de enredaderas secas se abre con el riego: tres llaves de paso lejanas entre sí. |
| Treinta y Tres, Lavalleja (Roca) | Bloques de granito que se empujan al río: hacen falta tres seguidos para cruzar. |
| Maldonado, OSE (Agua) | Tres compuertas en la pasarela del tanque; cuatro válvulas mueven las compuertas de a pares (los costados están cerrados por canales). |
| Florida, Boiso (Volador) | Tres paredes de hangar cruzadas por la pista a través de hélices que giran por turnos (cada 6 pasos). |
| Durazno, ANCAP (Fuego) | Tres chorros de fuego sobre la pasarela; cada válvula cierra uno y abre otro. |
| Canelones, INAVI (Bicho) | Enjambres que tapan pasillos de la ruta del laberinto y se turnan cada 10 pasos. |
| Montevideo, UTE (Eléctrico) | Puerta blindada de la oficina: se abre con cuatro luces prendidas; cuatro tableros cambian las luces de a pares. |

## Las cinco leyendas

El viento, el mar, el sol, el monte y el árbol. Durante el viaje, un **cuentero** por leyenda cuenta lo que dicen los viejos (flags `ev_ley_<especie>`). Cuatro se atrapan en su lugar durante el viaje, cada una con su mini historia. Solo el **Cardenal Azul** queda para después de la Liga, con el capítulo final «El regreso del pampero». Tabárez escucha cada leyenda que el jugador le trae, en cualquier orden y también antes de la Liga, y la premia una vez con objetos comunes (`ev_ley_ok_<especie>`). El registro del Proyecto Pampero se cierra con el Cardenal (`ev_ley_fin`); si además están las cinco, Tabárez lo dice y regala 3 Ultraesferas (`ev_ley_cinco`). Las otras cuatro **no** son requisito del Cardenal: cada una es independiente, y el viento fue la primera leyenda que Tabárez y Díaz estudiaron, así que cierra la historia sin esperar a las demás.

| Orden | Leyenda | Dónde aparece | Condición | Cuentero | Pista de Tabárez |
|---|---|---|---|---|---|
| 1 | **Cardenal Azul** (viento) | Quebrada de los Cuervos, donde estaba el nido | Campeón, Pluma Azul y el capítulo «El regreso del pampero» hasta vencer a Brumario | Abuela, Ecilda Paullier | Todo pájaro vuelve a su nido |
| 2 | **Ballenaplata** (mar) | Agua al pie de la Piedra Alta, al sur de Isla Gorriti (en canoa) | Mini historia «El canto de Gorriti» (vencer al Capitán Salinas del PP); se puede atrapar antes de la Liga | Pescador viejo, La Paloma | Una bióloga de Isla Gorriti grabó un canto que este año no volvió |
| 3 | **Soldemayo** (sol) | Sobre la Piedra Alta, en la plaza de Florida | Mini historia «El sol de Piedra Alta»; se puede atrapar antes de la Liga | Profesor jubilado, Treinta y Tres | Una maestra de Florida quiere jurar la bandera sobre la Piedra Alta |
| 4 | **Yaguareté** (monte) | Minas, entre los cerros del norte | Mini historia «Las huellas de la sierra»; se puede atrapar antes de la Liga | Tropero, Casupá | Almada midió noches sin un grillo; un investigador puso cámaras en esos cerros |
| 5 | **Ombú** (árbol) | Sarandí Grande, en el potrero donde termina el pueblo | Mini historia «La sombra del ombú»; se puede atrapar antes de la Liga | Paisano, Sarandí Grande | La maestra de Sarandí Grande escribió que sus alumnos vieron un ombú que al otro día no estaba |

### El canto de Gorriti (mini historia de Ballenaplata, durante el viaje)

`mini-stories.ts`, id `ballena`, flags `ev_ms_ballena_1`…`ev_ms_ballena_4`, partes `ev_ms_ballena_p_hidrofono`, `ev_ms_ballena_p_red` y `ev_ms_ballena_pp` (los reclutas del campamento echados). La escena grande está en `gorriti-scene.ts`. Se puede hacer apenas se llega a la isla en canoa (Medalla Rivera); los niveles siguen al gimnasio de Maldonado. La validación de guardado acepta a Ballenaplata sin ser Campeón.

**La isla (rehecha en v312).** Isla Gorriti tiene vida: turistas del paseo en canoa que pasean y charlan entre ellos, una madre con su hijo en la playa, un guía de canoas, el guardaparque, y el **campamento de la bióloga** en la playa sur (fogón, leña y su bote) con sus dos ayudantes, **Joaquín** y **Valeria**. El **Equipo PP** amarró una **lancha** en el desembarcadero norte: cuatro **reclutas rondan la isla** (entrenadores que patrullan) y dos más **acosan al campamento** («la doctora sabe llamar a la ballena, nosotros sabemos atraparla»). Las charlas (script `gor_charla`) cambian con cada etapa. En la playa sur se levanta la **Piedra Alta**, un bloque de roca gris un nivel más alto con escalones al norte. Todos los del PP y la lancha se van cuando sube la ballena.

1. **Inicio.** La **Bióloga Inés** cuenta que hace tres inviernos graba un canto que entra a la bahía por el sur y aquieta el mar. Este año no se oye: su **hidrófono** quedó en el taller del puerto de yates, y el PP tendió una **red** en las rocas de la costa este (se ve en el agua). Si se arreglan las dos cosas, la llama desde la piedra alta.
2. **Misión (en cualquier orden).**
   - **Hidrófono:** en el muelle del puerto de Punta del Este, el **Técnico del puerto** lo tiene reparado, pero un **Lobo Fino** duerme sobre la caja. Se lo despierta con un combate (nivel del as de Maldonado − 2); se tira al agua y el técnico entrega el **Hidrófono** (objeto de misión).
   - **Red:** el **Pescador Rubén** sabe desenganchar la red del PP sin romperla, pero pide un combate primero (tres criaturas de Agua/Normal, nivel del as de Maldonado). Después se mete al agua y la saca; la red desaparece del mapa.
3. **El llamado (escena).** Con las dos cosas, los dos reclutas se plantan frente a Inés; Joaquín y Valeria se ponen delante. El jugador vence a un recluta y el Lobo Fino de Valeria espanta al otro; se van caminando (`ev_ms_ballena_pp`). Inés sube a la Piedra Alta, el jugador sube con ella y los ayudantes esperan al pie. Baja el hidrófono y le hace oír su propio canto: desde el fondo llega la respuesta, el cielo se cierra, **el mar se pone turbio y cae una tormenta** (lluvia, rayos, agua oscura con espuma, en 2D y 3D). **Ballenaplata emerge** al pie de la piedra: sube desde abajo del agua con salpicaduras y queda con medio cuerpo afuera; lo que está bajo la superficie se ve como sombra azul a través del agua, con espuma en la línea de agua, ondas y, cada tanto, el chorro del espiráculo (`gfx/sea-legend.ts`).
4. **El capitán.** Bajan caminando desde la lancha el **Capitán Salinas** (jefe de la flota del PP, aspecto de capataz) y dos reclutas: Díaz ya tiene en la mira al que manda el viento y quiere a la que manda el mar, para empujar la niebla sobre la costa. Combate (5 criaturas de Agua/Siniestro, hasta el as de Maldonado + 1). Al perder entrega el **Poncho de Lluvia** (equipable) y el PP se retira a la lancha (`ev_ms_ballena_3`). Si el jugador pierde un combate, la escena se corta y se repite hablando con Inés (sin los reclutas si ya se fueron).
5. **Desenlace.** **Ballenaplata** (Lv 50) espera al pie de la piedra, en el agua; solo se llega en canoa. La tormenta y el mar turbio siguen hasta atraparla. Después la bióloga cuenta que grabó todo (el canto, la tormenta, el capitán y la canoa) y los ayudantes y turistas lo comentan.

Partidas viejas que ya atraparon a Ballenaplata frente al puerto cuentan la historia como terminada.

### El sol de Piedra Alta (mini historia de Soldemayo, durante el viaje)

`mini-stories.ts`, id `sol`, flags `ev_ms_sol_1`…`ev_ms_sol_4` y partes `ev_ms_sol_p_bandera`, `ev_ms_sol_p_clarin`. Se puede hacer apenas se llega a Florida; los niveles siguen al gimnasio de Florida. La validación de guardado acepta a Soldemayo sin ser Campeón. La pista llega antes: en Treinta y Tres, un **Profesor jubilado** (cuentero de la leyenda) cuenta que el sol de la bandera baja a mirar cuando un pueblo entero iza su bandera, y que la última vez fue sobre la Piedra Alta.

1. **Inicio.** Junto a la Piedra Alta, en la plaza de Florida, la **Maestra Graciela** y dos alumnos esperan para jurar la bandera, como se hizo en 1825. Los viejos dicen que aquella mañana el sol bajó a mirar, y por eso el sol de la bandera tiene cara. Este año no pueden: la **bandera de la escuela** se rasgó y está en lo de la costurera, y el **clarín** de la escuela quedó prestado en el aeroclub.
2. **Misión (en cualquier orden).**
   - **Bandera:** frente a su casa, **Doña Elvira**, la costurera, ya la remendó, pero un **Hornero** se llevó la driza para su nido (se lo ve en la vereda con el cordón). Se lo espanta con un combate (nivel del as de Florida − 2); el Hornero se va volando y ella cose la driza y entrega la **Bandera de la escuela** (objeto de misión).
   - **Clarín:** en el campo del aeroclub, el **Mecánico Sosa** lo usa para avisar los despegues desde que se rompió la sirena; si se le gana (tres criaturas de Volador/Normal, hasta el nivel del as de Florida), entrega el **Clarín** (objeto de misión).
3. **Desenlace.** Con las dos cosas, los alumnos forman frente a la piedra, una alumna toca el clarín y la maestra iza la bandera. El sol se queda quieto sobre la piedra, más grande y con cara: **Soldemayo** (Lv 50) aparece justo encima de la Piedra Alta. Al atraparlo, la maestra dice que sus alumnos lo van a contar toda la vida y que la escuela va a seguir izando la bandera cada mañana.

Soldemayo ya no aparece en el Estadio Centenario. Partidas viejas que lo atraparon allí después de la Liga cuentan la historia como terminada.

### Las huellas de la sierra (mini historia del Yaguareté, durante el viaje)

`mini-stories.ts`, id `yaguarete`, flags `ev_ms_yaguarete_1`…`ev_ms_yaguarete_5`. Se hace al llegar a Minas; los combates siguen al as del gimnasio de Minas. Ya no depende de la Liga ni de las otras leyendas. La validación de guardado acepta al Yaguareté sin ser Campeón. Objetos de misión: **Tarjeta de la cámara** y **Fotos de la sierra**.

1. **Inicio.** Junto al río del este de Minas, el **Investigador Matías** (look `biologo`, con cámara al hombro) cuenta que hace un mes hay noches sin un grillo y huellas del tamaño de una mano en el barro del arroyo. Ató una **cámara trampa** a un eucalipto de los cerros del sureste, pero un **Gatomontés** usa el árbol de rascadero y no deja acercarse. Además, unos **cazadores de Casupá** acamparon en la sierra del suroeste (se ven el fogón y la leña) para matar al «tigre» que creen que les mató un ternero.
2. **Misión.**
   - **La cámara:** el Gatomontés está bajo el eucalipto, entre los cerros del sureste. Se lo espanta con un combate (nivel del as de Minas − 2); se va saltando entre las piedras y se saca la **Tarjeta de la cámara**.
   - **Las fotos:** Matías revisa la tarjeta: un felino manchado tomando agua en el arroyo (un yaguareté, que se daba por extinto) y, la misma noche, tres perros cimarrones con el ternero. Entrega las **Fotos de la sierra**.
   - **Los cazadores:** en el campamento, **Ramírez** (Cazador) no quiere escuchar; hay que ganarle (tres criaturas de Siniestro/Tierra, hasta el nivel del as de Minas). Mira las fotos, el **Peón** apaga el fogón y se van los dos caminando hacia Casupá. El campamento desaparece del mapa.
3. **Desenlace.** La sierra vuelve a callarse y el **Yaguareté** (Lv 50) baja de los cerros del norte. Al atraparlo, Matías dice que con el jugador está más seguro que solo y deja la cámara para registrar la vuelta de los grillos.

Partidas viejas que ya atraparon al Yaguareté cuentan la historia como terminada.

### La sombra del ombú (mini historia del Ombú, durante el viaje)

`mini-stories.ts`, id `ombu`, flags `ev_ms_ombu_1`…`ev_ms_ombu_4` y partes `ev_ms_ombu_p_carancho`, `ev_ms_ombu_p_tropa`. Se hace al pasar por Sarandí Grande, entre la medalla de Florida y Durazno; los combates siguen al gimnasio de Florida. La validación de guardado acepta al Ombú sin ser Campeón. El Paisano de la plaza (cuentero) dice que el ombú solo se queda quieto donde las criaturas del campo vuelven a su sombra.

1. **Inicio.** En la plaza de Sarandí Grande, la **Maestra Rosa** cuenta que sacó a sus alumnos al potrero del este y volvieron diciendo que vieron un ombú enorme; a la tarde solo había un círculo de pasto aplastado. Desde entonces el campo está callado: teros, horneros y mulitas se fueron. Dos vecinos completan la pista: una **Alumna** vio al Carancho en el alambrado de la Ruta 5 apenas se sale del pueblo, y una **Vecina** sabe de una tropa acampada en la cañada, pasando el primer puente.
2. **Misión (en cualquier orden).**
   - **Carancho:** en la Ruta 5, al salir de Sarandí, un **Peón de estancia** cuida el alambrado donde un **Carancho** (se ve parado en el poste) caza a los pájaros chicos. Se lo enfrenta (nivel del as de Florida − 2); da dos vueltas y se va volando hacia el norte.
   - **Tropa:** pasando el primer puente de la Ruta 5, el **Tropero Ciriaco** tiene la tropa (un novillo se ve en la orilla) pisoteando la cañada donde toman agua los bichos. Si se le gana (tres criaturas Normal/Lucha, hasta el nivel de la ruta), silba, la tropa arranca hacia Durazno y él se va caminando detrás.
3. **Desenlace.** De vuelta en Sarandí, la maestra oye a los teros y ve una copa enorme al este del pueblo. El **Ombú** (Lv 50) aparece en el potrero y se queda. Al atraparlo, la maestra cuenta que los alumnos lo vieron irse con el jugador y que va a contar la historia en cada clase.

Partidas viejas que ya atraparon al Ombú cuentan la historia como terminada.

### El regreso del pampero (capítulo final del Cardenal Azul, después de la Liga)

`mini-stories.ts`, id `cardenal`, flags `ev_ms_cardenal_1`…`ev_ms_cardenal_4` y partes `ev_ms_cardenal_p_faro`, `ev_ms_cardenal_p_fabrica`. La historia se abre con la charla de Tabárez (`ev_ley_pampero`, solo siendo Campeón; también la oyen las partidas que ya habían escuchado la charla vieja de las cinco leyendas). Niveles de posliga (63 a 70). Sin acertijos; todos los que llegan o se van, caminando.

1. **Inicio (laboratorio de Carmelo).** Tabárez: Díaz entregó los planos de la Máquina Pampero, y la última hoja dice que el PP instaló dos **repetidoras** en lugares altos (Cabo Polonio y Minas) para que la llamada llegara a todo el país. Siguen prendidas y repiten el eco del viento del compañero del jugador: el Cardenal oye la llamada, da vueltas y no baja a descansar, y el pampero llega cada vez más débil. La Pluma Azul ya no chispea. Las antenas las armaron dos personas «que hoy están del otro lado».
2. **Misión (en cualquier orden).** Las repetidoras se ven desde que el PP se disuelve (antena de chapa con mástil, plato y luz azul que parpadea; en 3D, caja con mástil y luz).
   - **Cabo Polonio:** **Bruma**, que limpia la lámpara del faro, reconoce la antena de las rocas. Antes de apagarla pide un combate «sin máquinas ni niebla» (5 criaturas, Lv 63-66). Al perder sube a las rocas, corta los cables y la antena se apaga.
   - **Minas:** **Garúa** tiene la llave del tablero, pero un **Cuervo** hizo nido sobre la antena. Se lo espanta con un combate (Lv 65), se va hacia las sierras y Garúa baja la palanca: «la última máquina del PP que apago».
3. **Quebrada de los Cuervos.** Con las dos calladas, **Martín** espera al pie del sendero: el Cardenal bajó, dio una vuelta y volvió a subir porque hay alguien junto al nido. Cura al equipo y se vuelve caminando al laboratorio.
4. **El nido.** **Brumario**, solo, sentado donde estaban las máquinas. No quiere llevarse al pájaro: quiere ver a quién elige. Combate (yarará, zorro de monte, cuervo, lobo marino y caudillo, Lv 64-68). Al perder se corre del nido y baja el viento.
5. **Desenlace.** El **Cardenal Azul** (Lv 70) se posa en el nido; la Pluma se pone tibia y vuelve a chispear. Después de atraparlo, Brumario cuenta que se va a trabajar a un vivero de Treinta y Tres y se va caminando. En el laboratorio, Tabárez escucha la historia, cuenta qué hace cada ex PP y **cierra el registro del Proyecto Pampero** con el nombre del jugador en la última página (Garrapiñada ×3, Dulce de leche ×3, Ultraesfera ×5 por el Cardenal).

Partidas viejas que ya atraparon al Cardenal después de la Liga cuentan el capítulo como terminado y reciben el cierre de Tabárez en la próxima visita.

**Plan del usuario (2026-12-04):** cada leyenda va a tener su mini historia y se va a atrapar en su lugar durante el viaje; solo el **Cardenal Azul** queda para después de la Liga, con un capítulo final que se desbloquea al ganarla. Hechas así: Ballenaplata, Soldemayo, Yaguareté y Ombú; el capítulo del Cardenal, después de la Liga, también (v309).

**Niveles de las leyendas:** todas aparecen en nivel 50 (Ballenaplata, Soldemayo, Yaguareté, Ombú); el Cardenal Azul, en nivel 70.

## Maestro Tabárez como mentor

Cada vez que el jugador vuelve al laboratorio, Tabárez comenta lo último que pasó en el camino y que todavía no comentó (`NEWS` en `leyendas.ts`, flags `ev_tab_<n>`): la medalla de Trinidad y el huevo, los planos de Marta, la confesión del Anglo, la Represa (Garúa es ingeniera), la Torre de Artigas (Bruma cree que cuida el clima), el vuelo del Cardenal, el faro, la vuelta de Almada, la fábrica de Minas y la caída de Díaz. Después ofrece revisar la PokeDex.

## Misiones de edificios tomados por el PP

| Edificio | Ciudad | Jefe | MT | Flag |
|---|---|---|---|---|
| Depósito de la refinería | Durazno | Capataz Ferreira | Descarga | `refineria_clear` |
| Parrilla de la Patria Gaucha | Tacuarembó | Capataz Rondeau | Parrillada | `parrilla_clear` |
| Aduana | Rivera | Inspector Bianchi (al vencerlo vuelve el Administrador Núñez) | Puño Gaucho | `aduana_clear` |
| Radio | Salto | Locutora Cáceres (en la dirección; vuelve el Director Etchebarne) | Psíquico | `radio_clear` |
| Muelle | Paysandú | Contramaestre Vidal | Bomba Lodo | `muelle_clear` (abre `open_paysandu`) |

Los reclutas desaparecen al ser vencidos y entonces aparece el jefe. Cada jefe suelta además un objeto equipable.

**Radio de Salto** (`radio.ts`, cuatro plantas con tema `radio`): recepción y discoteca; los estudios, donde cada puerta acolchada queda cerrada mientras su luz de «al aire» está prendida y las consolas de los dos controles pasan el aire de un estudio a otro (la del control 1 cambia los estudios B y C, la del control 2, detrás del estudio B, libera el estudio A con la escalera); la redacción con el rack del transmisor, donde el último recluta cuida la puerta de la dirección y al perder entrega la **Llave de la dirección** (`llave_radio`); y la dirección, donde la Locutora Cáceres espera desde el principio sentada en el escritorio. Al vencerla vuelve el **Director Etchebarne** (director de la radio, personaje ficticio, look `director_radio`), recibe su llave y entrega la MT; desde entonces los reclutas ya no están y vuelven los trabajadores (recepcionista, programador, operador, locutora, productor, periodista y técnico) y las puertas de los estudios quedan abiertas.

**Aduana de Rivera** (`aduana.ts`, dos plantas con tema `aduana`): es un paso de frontera, no una oficina. En el hall esperan la fila con sus postes y cinta, un camionero y una pasajera. Tres carriles con casillas cruzan hacia el área de inspección; cada carril tiene un **escáner**: si está encendido (rojo) y el jugador lo cruza hacia adentro, suena la alarma y los reclutas lo devuelven al hall; hacia afuera siempre se puede salir. Al principio solo el carril 1 está libre y lleva a la sala de **monitoreo**, donde dos **paneles** cambian los escáneres (uno alterna los carriles 1 y 2, el otro los carriles 1 y 3). Detrás de los carriles están la sala de **equipaje** (máquina de rayos X) y el **depósito de decomisos** (estanterías y pallets), con la escalera a la **jefatura**: archivo y despacho del administrador, donde espera Bianchi. Al vencerlo vuelve el **Administrador Núñez** (personaje ficticio), entrega la MT y la aduana se llena de aduaneros: los escáneres quedan abiertos.

## Medidor de Niebla (PP_PLANTS)

Anglo 6, Muelle 4, Represa 10, Radio 3, Torre 8, Aduana 3, Parrilla 3, Ánimas 5, Quebrada 8, Laguna de Rocha 3, Cabo Polonio 6, Observatorio 4, Fábrica de Minas 10, Refinería 5, Dr. Díaz 7 (suman 85), más 15 de máquinas sueltas. Una planta nueva del PP agrega aquí su flag y su peso, manteniendo el total en 85.

## Sistemas de apoyo a la historia

- **Atracciones opcionales y su pista:** Mi Zoo (Safari, Rivera), Vuelo (Boiso, Florida), Concurso de Bichos (Canelones), Torre de las Ánimas (Melo), premios del Casino (Maldonado). Un vecino errante en cada ciudad lo comenta (`ATTRACTIONS` en `rumors.ts`).
- **Mates:** Té Marcela 20 PS, Mate 50, Mate dulce 200, Dulce de leche restaura todo.
- **Medallas:** doce, numeradas por orden de ruta (`badgeOf`). Habilitan MO: Corte/Machete, Surf/Canoa, Fuerza/Guantes, Destello/Farol, Vuelo/Silbato.
- **Nadadores del agua:** los nadadores de los mares y ríos solo aparecen cuando se puede navegar (con la Medalla Rivera y la Canoa); los de etapas anteriores suben a nivel de Rivera para que volver más tarde no sea un combate fácil. Los del Canal de Gorriti no cambian.
- **MT:** solo como recompensa de misiones, eventos y líderes (nunca sueltas ni regalos de NPC).
- **Equipables:** solo de jefes del PP, torres y grandes eventos; no se venden.
- **Tipos y naturalezas:** 14 tipos (incluye Acero) y 25 naturalezas (`types.ts`, `natures.ts`).
- **Rival Facu:** ocho combates de historia y una revancha libre. Laboratorio (elige después del jugador), Bosque Grande, Buquebus (cuenta que pasó datos del laboratorio a «un estudio del clima»), Ruta 3 (sigue midiendo para el estudio; su tío no le contó nada), ruta a Rivera (no cree que el estudio sea del PP y va a ver la Torre, `rival7`), Lascano (vio la Quebrada vacía: lo usaron), Sarandí Grande (habló con su tío, ya no trabaja para nadie) y Centenario. En la Torre del puerto frena a los refuerzos en el piso 2, cura al equipo y sube a la cúpula. Después de la Liga trabaja con Tabárez en el laboratorio y acepta revancha cuando el jugador quiera (`rival_lab_post`, equipo 12 niveles más alto). Nunca se une al PP.
- **Mochila, pestaña Misión:** los objetos de encargo (los que una persona te da para llevarle a otra: carta de Tabárez, lámpara del faro, credencial y ticket del Anglo, llaves del Buquebus, soga mojada, cabos, cuaderno, brea, remos, correa, cabestro, yerba, mate grande, traje y surdo) van a la pestaña **Misión** apenas los recibís y desaparecen al entregarlos. Herramientas y recuerdos (Mapa, PokeDex, Bicicleta, Canoa, Machete, Soga, Pluma Azul, Medidor) siguen en **Clave**. En `items.ts`, `pocket: 'quest'`; `isKeyItem()` cubre ambos. La primera vez, un aviso lo explica (`ev_quest_tab`).
- **Pistas:** quienes bloquean un camino solo describen la situación, nunca dicen qué hacer; las pistas son parciales y repartidas.
- **Favores entre pueblos:** 13 cadenas (faro, queso, radio, carta, cosecha, frontera, cuchilla, cerro, laguna, cerro_mina, sierra, costa, ciudad). No tocan la historia del PP.
- **Eventos de ciudad (opcionales, una vez):** examen del casco histórico (Colonia), payada (San José), torneo del Club de Remo (Mercedes: el remero Gustavo, la remera Paula y el comodoro Aldo), tesoro del marinero (Rocha), trueques, adivinos, carrera de la Ciclovía, concurso de bichos (Canelones) y **la llamada de candombe** (Montevideo): al director de la cuerda del Barrio Sur, junto a la Rambla, le faltan el repique (en la playa Pocitos) y el piano (en el Parque Batlle); avisados, cada tamborilero se va caminando y aparece junto a él; con los tres tambores la cuerda toca y regala 2 Chivitos y 3 Ultraballs (flags `ev_candombe_ok`, `ev_candombe_rep`, `ev_candombe_pia`, `ev_candombe`).
- **Mini historias:** cadenas de eventos en una ciudad y sus alrededores para conseguir un objeto o abrir un camino, sin acertijos (La soga del escalador, El cuaderno de Quiroga, La canoa del Cuareim, Las bicicletas que no llegan, El potro del domador, La vendimia; de las leyendas: El canto de Gorriti, El sol de Piedra Alta, Las huellas de la sierra, La sombra del ombú; después de la Liga, El regreso del pampero).
- **Festivales de pueblo (opcionales, una vez, mismo motor que las mini historias; premian con objetos comunes, nunca MT ni equipables; cada uno luce en 2D y 3D su propio objeto característico en la plaza — rueda de mate `'Ɣ'`, carroza de carnaval `'ƕ'` y escenario del Olimar `'Ɩ'` — y reúne vecinos a festejar al completarse):**
  - **Fiesta del Mate (San José).** Inicio: a la organizadora le faltan la yerba y el mate grande para la rueda de la plaza (`'Ɣ'`). Misión: la yerba la tiene el yerbatero de Rosario; el mate de calabaza, un artesano de Ecilda Paullier al que una comadreja le tomó el galpón (combate salvaje). Dos vecinos dan una pista cada uno. Desenlace: se arma la rueda; premio 3 Mates y 2 Superballs. Flags `ev_ms_mate_*`.
  - **El carnaval de Artigas.** Inicio: la escuela de samba sale última y no está lista junto a su carroza (`'ƕ'`). Misión: el traje de la portabandera (con amatistas de la cantera) lo tiene la costurera de Tranqueras; el surdo quedó en la costa de Belén con una mulita adentro (combate salvaje). Desenlace: la batería arranca y la escuela desfila por la avenida; premio 2 Ultraballs y 2 alfajores triples. Flags `ev_ms_carnaval_*`.
  - **Festival del Olimar (Treinta y Tres).** Inicio: la costumbre manda combatir antes de cantar junto al escenario ribereño (`'Ɩ'`) y nadie se animó con los tres guitarreros. Misión: vencer a los guitarreros Anselmo y Rufino y a la guitarrera Zulma (una paisana), repartidos por la ciudad (tres combates de entrenador, en cualquier orden). Desenlace: el organizador abre el festival; premio 3 Ultraballs, 2 Mates con carqueja y 1 garrapiñada. Flags `ev_ms_olimar_*`.
- **Post-Liga y actividades secundarias:**
  - **Revanchas de Campeón (`rmc_*`):** tras vencer en la Liga, los 12 Líderes de Gimnasio estrenan equipos completos de 6 criaturas (Nv 71–78) con combate repetible; la primera victoria contra cada uno otorga 2 garrapiñadas y al vencer a los 12 se recibe una Piedra Amatista.
  - **Copa Centenario (`estadio`):** torneo repetible de 3 rondas en la cancha del Estadio Centenario con dos llaves rotativas de retadores y Obdulio en la final; registra las copas ganadas (`copaWins`) en la Ficha de Entrenador y en el Diario de viaje. El encargado de `liga_1` permite pasar directo al campo tras coronarse.
  - **Seguimiento de Mi Zoo, Pesca, Ruedo y Rutas:** el naturalista en `safari_gate` premia a los 10, 20 y 30 registros de fauna del parque (`ev_zoo_*`); la pescadora veterana en Mercedes premia a los 3 y 6 registros acuáticos (`ev_pesca_col*`); tras terminar las 48 horas de la Patria Gaucha queda un capataz permanente en la Laguna (`fg_practica`) para practicar sortija y jineteada; y las rutas 21, 8, 30 y Casupá–Florida suman puntos de interés con diálogo día/noche y recompensas de Canoa y exploración.
- **Combate, niebla progresiva y calidad de vida:** la tabla de efectividad en batalla solo se muestra para especies ya capturadas en la PokeDex; los rasgos (`Instinto`), objeto equipado, tiras de equipo propio y rival y efectos climáticos se ven en combate en 2D y 3D; la niebla del Equipo PP se despeja de forma progresiva en 2D y 3D conforme baja el Medidor de Niebla; la velocidad de combate es configurable (`×1`/`×2`/`×3`) y la música de ruta retoma donde quedó tras cada encuentro; la Caja PC cuenta con vista dedicada con búsqueda, filtros y acciones en el lugar, la tienda suma selector táctil de cantidades y los obstáculos de MO (Canoa, Machete, Guantes, Farol) muestran pistas claras al examinarlos. La barra lateral / HUD suma atajos directos (`L` Diario, `B` Bicicleta, `H` Silbato/Vuelo, `C` Caña, `U` PokeDex, `E` Equipo, `I` Mochila), objetivo activo clicable y carteles de entrada con departamento y referencia del lugar.
- **Día y noche:** de noche (reloj del juego, de 20:00 a 5:30) la gente al aire libre (calles, rutas, localidades) dice otras líneas (`NIGHT_TALK` en `night-talk.ts`); las que dan una pista o un dato de historia lo conservan, así que nadie pierde información por andar de noche. Quien no tiene línea propia usa una frase nocturna genérica (`NIGHT_POOL`). Adentro de los edificios y en las cuevas cada persona tiene un solo diálogo. Ninguna línea nocturna habla de sol, calor de día o playas llenas; las frases sueltas de entrenadores, animales y eventos que solo tienen sentido de día se cambian de noche (`NIGHT_SWAP`, por ejemplo la llamada de candombe sale «esta noche» y el cuero se templa con fuego). Las cuevas son siempre de noche: se ven oscuras y sus criaturas salen con las probabilidades nocturnas, sin importar la hora.
- **Rutas:** cada ruta conserva una o dos piezas entre compuerta, acertijo, palanca y máquina de niebla; las máquinas de niebla deben bloquear de verdad el camino.
- **Manifestaciones contra la niebla:** donde una ruta tiene palancas, al costado del camino hay una planta de niebla del PP y una manifestación de vecinos corta el paso (estudiante, productora rural, maestra, camionero, murguista, etc.), cada uno con su cartel («Queremos ver el cielo», «El cielo no se vende»…) y su queja sobre la niebla. La zona queda velada mientras la planta funciona. Un ex operario de la planta, a cada lado, dice qué palanca va primero y cuál al final; al trabar el último cerrojo la planta se apaga y los manifestantes se retiran caminando. La balsa de la Ruta 2 no es una manifestación (no hay planta de niebla): la espera una fila de personas distintas, que se retiran al soltarse la balsa. Los peones que cuidan una compuerta de entrenadores ya no son copias: son personas distintas.

## Pendiente conocido

- Localidades dentro de ciudades.
