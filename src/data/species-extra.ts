// Ampliación de la Dex hasta 151 criaturas. Original, inspirada en la fauna,
// la flora y la cultura del Uruguay. Las estadísticas y los movimientos se
// generan a partir de un rol y del tipo (ver species.js).
//
// Cada línea evolutiva:  { t: tipo principal, role, bst: [BST por etapa], evo: [niveles], mons: [...] }
// Cada criatura:  [clave, nombre, tipo secundario | null, plano, c1, c2, c3, rasgos, tamaño, descripción]
// Roles: a = físico, s = especial, t = resistente, f = veloz, b = equilibrado.

const TRIO = [305, 415, 525];
const PAIR = [320, 470];

export const LINES = [
  // ---------------------------------------------------------------- PLANTA
  { t: 'planta', role: 't', bst: TRIO, evo: [16, 34], mons: [
    ['tala', 'Tala', null, 'bloom', '#4a8a3a', '#7a5a30', '#e8d070', 'tree thorns', 0.9, 'Un arbusto espinoso del monte nativo. Sus frutos amarillos atraen a las aves.'],
    ['talar', 'Talar', null, 'bloom', '#3e7a34', '#6a4a2a', '#e8c040', 'tree thorns', 1.05, 'Forma pequeños bosques que frenan el viento. Sus espinas ahuyentan a los intrusos.'],
    ['talamonte', 'Talamonte', 'tierra', 'bloom', '#2e6a2e', '#5a3e22', '#e8b030', 'tree thorns', 1.25, 'Un árbol anciano de los montes ribereños. Sus raíces sostienen el suelo durante las crecidas.'],
  ] },
  { t: 'planta', role: 'a', bst: PAIR, evo: [24], mons: [
    ['cardo', 'Cardo', null, 'bloom', '#6a8a4a', '#4a6a3a', '#a04ac8', 'thorns', 0.9, 'Crece en los campos sin que nadie lo siembre. Su flor violeta esconde espinas finas.'],
    ['cardal', 'Cardal', 'siniestro', 'bloom', '#587a3c', '#3a5a2c', '#c040a0', 'thorns', 1.15, 'Un cardal entero se mueve como una sola criatura. El ganado lo evita.'],
  ] },
  { t: 'planta', role: 'b', bst: PAIR, evo: [26], mons: [
    ['camalote', 'Camalote', 'agua', 'bloom', '#4aa850', '#6a8a3a', '#b070e0', '', 0.95, 'Una isla flotante de los ríos del litoral. Lleva a otras criaturas aguas abajo.'],
    ['irupe', 'Irupé', 'agua', 'bloom', '#328c42', '#52702c', '#f2a0d0', 'flower', 1.28, 'Nenúfar gigante de los remansos del río Uruguay. Sus hojas redondas sostienen el peso de un niño.'],
  ] },

  // ---------------------------------------------------------------- FUEGO
  { t: 'fuego', role: 'f', bst: TRIO, evo: [17, 34], mons: [
    ['alazan', 'Alazán', null, 'quad', '#b8582a', '#7a3a1a', '#ff8a2a', 'ears_pointy snout_long legs_long tail_bushy', 0.95, 'Un potro color canela con la crin encendida. Galopa sin cansarse por los campos secos.'],
    ['corcel', 'Corcel', null, 'quad', '#c8441a', '#5a2410', '#ffa02a', 'ears_pointy snout_long legs_long tail_bushy mane', 1.1, 'Su crin arde cuando acelera. Deja huellas chamuscadas en el pasto.'],
    ['crinfuego', 'Crinfuego', 'lucha', 'quad', '#d83a10', '#3a1408', '#ffd040', 'ears_pointy snout_long legs_long tail_bushy mane', 1.3, 'Un corcel de leyenda. Los viejos jinetes decían verlo en las noches de tormenta.'],
  ] },
  { t: 'fuego', role: 's', bst: PAIR, evo: ['piedra_agata'], mons: [
    ['pavesa', 'Polilla', null, 'moth', '#d8a050', '#8a5a2a', '#ffe05c', '', 0.85, 'Gira alrededor de las brasas y las lámparas hasta quemarse las alas. Vuelve cada noche igual.'],
    ['fogata', 'Falena', 'psiquico', 'moth', '#e8742a', '#7a3a1a', '#fff08a', '', 1.1, 'Su vuelo errático hipnotiza a quien la mira. En las noches de invierno se acerca a los fogones.'],
  ] },
  { t: 'bicho', role: 'a', bst: PAIR, evo: [26], mons: [
    ['alacran', 'Alacrán', null, 'spider', '#c8441a', '#5a2410', '#ffb02a', 'tail_sting claws', 0.95, 'Vive bajo las piedras calientes. Su aguijón guarda un calor intenso.'],
    ['escorpio', 'Escorpio', 'veneno', 'spider', '#a8301a', '#2a1008', '#ffd040', 'tail_sting claws', 1.2, 'Su aguijón quema y envenena a la vez. Prefiere cazar al atardecer.'],
  ] },

  // ---------------------------------------------------------------- AGUA
  { t: 'agua', role: 'f', bst: PAIR, evo: [20], mons: [
    ['pejerrey', 'Pejerrey', null, 'fish', '#b8d0e0', '#7aa0c0', '#f2f2f2', 'stripe', 0.9, 'Un pez plateado de lagunas y costas. Se mueve en cardúmenes veloces.'],
    ['dorado', 'Dorado', null, 'fish', '#e0a02a', '#a86a1a', '#f8d870', 'stripe spikes', 1.2, 'El gran pez dorado del río Uruguay. Salta fuera del agua al ser capturado.'],
  ] },

  // ---------------------------------------------------------------- NORMAL
  { t: 'normal', role: 't', bst: TRIO, evo: [16, 32], mons: [
    ['ternero', 'Ternero', null, 'quad', '#a85a2a', '#f2f0e6', '#3a2a1a', 'ears_round snout tail_short', 0.9, 'Una cría de rodeo. Sigue a su manada y no se separa de ella.'],
    ['novillo', 'Novillo', null, 'quad', '#9a4a22', '#f2f0e6', '#3a2a1a', 'ears_round snout tail_short horns mask', 1.05, 'Criado a pasto, ya empuja con firmeza. Es la base de muchos asados.'],
    ['toro', 'Toro', 'lucha', 'quad', '#7a3a18', '#e8e0d0', '#3a2a1a', 'ears_round snout tail_short horns mask', 1.3, 'Un toro de estancia que no retrocede. Su embestida sacude el suelo.'],
  ] },
  { t: 'normal', role: 't', bst: PAIR, evo: [20], mons: [
    ['oveja', 'Oveja', null, 'quad', '#f2efe6', '#d8d4c8', '#3a3a3a', 'wool ears_round snout tail_short', 0.95, 'Su lana abriga a toda una familia. Se desplaza en grupo y evita quedarse sola.'],
    ['carnero', 'Carnero', 'lucha', 'quad', '#e8e0d0', '#cfc8b4', '#3a3a3a', 'wool horns ears_round snout tail_short', 1.15, 'Los machos chocan cabezas para decidir quién guía al rebaño.'],
  ] },
  { t: 'normal', role: 'f', bst: [340, 495], evo: [28], mons: [
    ['criollo', 'Criollo', null, 'quad', '#8a5a3a', '#2a1a10', '#f2f0e6', 'ears_pointy snout_long legs_long mane tail_bushy', 1.05, 'El caballo criollo, sobrio y resistente. Acompaña a los gauchos en jornadas de días enteros.'],
    ['bagual', 'Bagual', null, 'quad', '#6a3e22', '#1e120a', '#f2e8d8', 'ears_pointy snout_long legs_long mane tail_bushy', 1.32, 'Caballo cimarrón que nunca aceptó rienda. Galopa en tropillas libres por las cuchillas del norte.'],
  ] },

  // ---------------------------------------------------------------- VOLADOR
  { t: 'volador', role: 'f', bst: TRIO, evo: [18, 34], mons: [
    ['gaviota', 'Gaviota', null, 'bird', '#f2f2f2', '#8a9aa8', '#e8a030', 'small', 1.0, 'Recorre la costa en busca de restos de pesca. Es ruidosa y muy curiosa.'],
    ['fragata', 'Fragata', 'agua', 'bird', '#2a3a4a', '#1a2430', '#e0263a', 'big_wings long_beak', 1.1, 'Persigue a otras aves en pleno vuelo para quitarles la presa.'],
    ['albatros', 'Albatros', 'agua', 'bird', '#f2f2f2', '#2a3a5a', '#f0b0a0', 'big_wings long_beak', 1.3, 'Planea sobre el océano durante semanas sin posarse. Sus alas son enormes.'],
  ] },
  { t: 'volador', role: 'a', bst: PAIR, evo: [22], mons: [
    ['chimango', 'Chimango', null, 'bird', '#a8825a', '#6a4a2a', '#e8d8b0', 'crest', 0.95, 'Un ave carroñera de campo abierto. Sigue a los tractores para cazar lo que levantan.'],
    ['carancho', 'Carancho', 'siniestro', 'bird', '#2a2a30', '#f2f2f2', '#e8602a', 'crest red_head', 1.15, 'Una rapaz oportunista de cara roja. No duda en disputarle la presa a cualquiera.'],
  ] },
  { t: 'volador', role: 's', bst: PAIR, evo: [26], mons: [
    ['garza', 'Garza', null, 'bird', '#e8eaf0', '#8a98a8', '#f2d02a', 'long_neck long_beak', 1.0, 'Espera inmóvil en la orilla hasta que pasa un pez. Es paciente y precisa.'],
    ['garzon', 'Garzón', 'agua', 'bird', '#f2f2f2', '#2a2a30', '#e0263a', 'long_neck long_beak red_head', 1.3, 'El mayor de los zancudos de los bañados. Su silueta se ve a kilómetros.'],
  ] },
  { t: 'volador', role: 's', bst: [340, 490], evo: [28], mons: [
    ['flamenco', 'Flamenco', 'psiquico', 'bird', '#f4a0b8', '#e06a90', '#2a2a2a', 'long_neck long_beak', 1.0, 'Descansa en un solo pie en las lagunas costeras. Se dice que medita mientras lo hace.'],
    ['flamencoreal', 'Flamenco Austral', 'psiquico', 'bird', '#f2789a', '#c83e6a', '#1e1e24', 'long_neck long_beak big_wings crest', 1.28, 'Migra desde el sur hacia la Laguna de Rocha. Su plumaje rosado tiñe la orilla al atardecer.'],
  ] },

  // ---------------------------------------------------------------- ELÉCTRICO
  { t: 'electrico', role: 's', bst: TRIO, evo: [18, 36], mons: [
    ['nimbo', 'Golondrina', null, 'bird', '#2a3a5a', '#e8e8f0', '#f2e05c', 'big_wings', 0.85, 'Llega con las primeras tormentas de verano. Vuela bajo cuando el aire se carga de electricidad.'],
    ['cumulo', 'Cuervillo', 'volador', 'bird', '#4a4a5a', '#2a2a34', '#ffe44a', 'big_wings', 1.1, 'Pesca en los bañados antes de las lluvias. Los gauchos dicen que sus graznidos llaman al rayo.'],
    ['tormenton', 'Cisne de Cuello Negro', 'agua', 'bird', '#f0f0f4', '#222c48', '#fff27a', 'long_neck', 1.3, 'Domina las lagunas del este. Cuando bate las alas levanta olas que desbordan la orilla.'],
  ] },
  { t: 'electrico', role: 'a', bst: PAIR, evo: ['piedra_agata'], mons: [
    ['anguila', 'Anguila', null, 'snake', '#4a6a5a', '#8ad0c0', '#f2e05c', 'pattern', 0.95, 'Vive en los fondos barrosos y aturde a sus presas con descargas.'],
    ['temblador', 'Temblador', 'agua', 'snake', '#2a5a6a', '#9af0e8', '#ffe44a', 'pattern fangs', 1.15, 'Puede paralizar a un animal grande con una sola descarga.'],
  ] },
  { t: 'veneno', role: 'f', bst: PAIR, evo: ['piedra_agata'], mons: [
    ['murcielago', 'Murciélago', 'volador', 'moth', '#5a4a6a', '#8a7a9a', '#ffe44a', 'bat', 0.95, 'Se orienta con chasquidos agudos y su mordida es venenosa. Pasa el día colgado en galpones abandonados.'],
    ['vespertino', 'Vespertino', 'volador', 'moth', '#3a2a4a', '#6a5a7a', '#ffe44a', 'bat', 1.2, 'Sale al anochecer en grandes bandadas. Su mordida deja un veneno que adormece.'],
  ] },
  { t: 'electrico', role: 's', bst: PAIR, evo: [25], mons: [
    ['cocuyo', 'Cocuyo', 'psiquico', 'bug', '#4a4a34', '#d8b43a', '#fff9b8', 'antennae glow', 0.85, 'Escarabajo nocturno con dos puntos de luz junto a los ojos. Guía a los viajeros por el monte cerrado.'],
    ['fanal', 'Fanal', 'psiquico', 'bug', '#3a3a2a', '#c8a02a', '#fffbd0', 'antennae glow wings4', 1.12, 'Su luz titila con intensidad en los pastizales de noche. Se comunican entre ellas con destellos rítmicos.'],
  ] },
  { t: 'electrico', role: 't', bst: PAIR, evo: [24], mons: [
    ['martinchico', 'Martín Chico', 'roca', 'bird', '#4a7eb0', '#d88848', '#ffe866', 'long_beak small', 0.85, 'Vigila desde las ramas bajas sobre los arroyos. Aprende a zambullirse siguiendo a los adultos.'],
    ['pararrayo', 'Martín Pescador', 'roca', 'bird', '#3a6a9a', '#c8783a', '#ffe44a', 'long_beak crest', 1.1, 'Se lanza sobre el agua como un rayo azul. Anida en barrancas de roca que excava con el pico.'],
  ] },

  // ---------------------------------------------------------------- TIERRA
  { t: 'tierra', role: 'a', bst: TRIO, evo: [15, 32], mons: [
    ['tuco', 'Tuco', null, 'rodent', '#a8825a', '#6a4a2a', '#e8d0a0', 'claws', 0.9, 'Excava galerías bajo los médanos. Se oye su canto bajo la arena.'],
    ['tucotuco', 'Tucotuco', null, 'rodent', '#9a7248', '#5a3e22', '#e8d0a0', 'claws whiskers', 1.05, 'Sus túneles forman redes enormes. Siente las vibraciones a metros de distancia.'],
    ['tucoterra', 'Tucoterra', 'roca', 'rodent', '#8a6238', '#4a3018', '#d8c090', 'claws whiskers', 1.3, 'Remueve toneladas de tierra en una noche. El suelo se hunde donde hizo su madriguera.'],
  ] },
  { t: 'tierra', role: 't', bst: PAIR, evo: ['piedra_basalto'], mons: [
    ['tatu', 'Tatú', null, 'armadillo', '#7a6a58', '#5a4a3a', '#c8b898', '', 0.95, 'Un armadillo de escudo duro y paso lento. Cava en busca de raíces e insectos.'],
    ['tatucarreta', 'Tatú Carreta', 'roca', 'armadillo', '#6a5a48', '#4a3a2a', '#b8a888', 'spikes', 1.25, 'Un gigante blindado de la antigua fauna. Su caparazón resiste golpes enormes.'],
  ] },
  { t: 'tierra', role: 'a', bst: PAIR, evo: [24], mons: [
    ['cangrejo', 'Cangrejo', null, 'crab', '#a87a4a', '#d8602a', '#3a2a1a', '', 0.9, 'Vive en cuevas de barro de las costas del Plata. Sale con la marea baja.'],
    ['centollon', 'Centollón', 'agua', 'crab', '#8a5a30', '#e04a1a', '#3a2a1a', '', 1.2, 'Sus tenazas rompen la roca y la concha por igual.'],
  ] },
  { t: 'tierra', role: 't', bst: PAIR, evo: ['piedra_basalto'], mons: [
    ['hormiguero', 'Hormiguero', null, 'quad', '#7a7a6a', '#3a3a30', '#d8d0b0', 'snout_long tail_bushy ears_round', 0.95, 'Su lengua larga entra en los hormigueros sin esfuerzo.'],
    ['tamandua', 'Oso Hormiguero', 'lucha', 'quad', '#6a6a5a', '#2a2a22', '#d8d0b0', 'snout_long tail_bushy ears_round', 1.25, 'Se defiende con garras poderosas. Se alza ante pumas y jaguares.'],
  ] },

  // ---------------------------------------------------------------- SINIESTRO
  { t: 'siniestro', role: 's', bst: TRIO, evo: [17, 34], mons: [
    ['lechuza', 'Lechuza', null, 'owl', '#e8dcc0', '#8a6a4a', '#fffaf0', '', 0.9, 'Caza en silencio por los galpones. Su rostro blanco asusta a quien la ve de noche.'],
    ['carabo', 'Cárabo', 'psiquico', 'owl', '#8a7a62', '#4a3a2a', '#d8c8a0', '', 1.05, 'Ve perfectamente en la oscuridad. Su ulular anuncia cambios en el tiempo.'],
    ['buho', 'Búho', 'volador', 'owl', '#5a4a3a', '#2a1e14', '#e8c070', '', 1.3, 'Dueño de la noche rural. Pocos se atreven a mirarlo a los ojos.'],
  ] },
  { t: 'siniestro', role: 'b', bst: PAIR, evo: ['piedra_amatista'], mons: [
    ['comadreja', 'Comadreja', null, 'quad', '#8a8a82', '#4a4a44', '#f2f0e6', 'snout_long ears_round tail_bushy mask', 0.9, 'Se hace la muerta cuando la acorralan. Es más lista de lo que parece.'],
    ['zarigueya', 'Comadreja Overa', 'veneno', 'quad', '#6a6a62', '#3a3a34', '#e8e4d8', 'snout_long ears_round tail_bushy mask', 1.15, 'Su cola prensil le permite colgarse de las ramas. Sorprende con un mordisco certero.'],
  ] },
  { t: 'siniestro', role: 'f', bst: PAIR, evo: [25], mons: [
    ['huron', 'Hurón', null, 'cat', '#6a6a6a', '#2a2a2a', '#e8e8e8', '', 0.9, 'Esbelto y rápido, persigue presas por las madrigueras.'],
    ['grison', 'Hurón Mayor', 'lucha', 'cat', '#5a5a5e', '#1a1a1e', '#d8d8d8', '', 1.15, 'Ataca con una rapidez que sorprende a presas más grandes.'],
  ] },

  // ---------------------------------------------------------------- BICHO
  { t: 'bicho', role: 'b', bst: [290, 360, 500], evo: [12, 26], mons: [
    ['oruga', 'Oruga', null, 'bug', '#7ac048', '#4a8a2a', '#f2d02a', 'antennae', 0.85, 'Devora hojas sin descanso. Pronto empezará a envolverse en seda.'],
    ['crisalida', 'Crisálida', null, 'bug', '#8a9a58', '#5a6a38', '#c8d890', 'antennae', 0.95, 'Inmóvil, se transforma por dentro. Resiste cualquier golpe mientras tanto.'],
    ['monarca', 'Monarca', 'volador', 'moth', '#f08a1a', '#d86a10', '#2a1a10', '', 1.2, 'Migra miles de kilómetros siguiendo el calor. Sus alas parecen vitrales.'],
  ] },
  { t: 'bicho', role: 't', bst: PAIR, evo: [21], mons: [
    ['cascarudo', 'Cascarudo', null, 'bug', '#3a2a1a', '#5a3a2a', '#d8b050', '', 0.9, 'Un escarabajo de caparazón brillante que vuela con torpeza hacia las luces.'],
    ['escarabajon', 'Escarabajón', 'lucha', 'bug', '#2a2a3a', '#4a3a5a', '#d8b050', 'wings4 antennae', 1.2, 'Levanta varias veces su propio peso. Su cuerno es un arma eficaz.'],
  ] },
  { t: 'bicho', role: 'a', bst: PAIR, evo: [25], mons: [
    ['avispa', 'Avispa', null, 'bug', '#f2c02a', '#2a2a2a', '#f2e05c', 'wings4 antennae glow', 0.9, 'Defiende su nido con picaduras repetidas. Es agresiva si la molestan.'],
    ['camoati', 'Camoatí', 'veneno', 'bug', '#d8a020', '#2a2a2a', '#f2e05c', 'wings4 antennae glow', 1.15, 'Construye grandes nidos de papel en las ramas. Su colonia actúa como un solo ser.'],
  ] },
  { t: 'fuego', role: 'a', bst: PAIR, evo: [19], mons: [
    ['hormiga', 'Hormiga', null, 'spider', '#3a2018', '#5a3a28', '#c83a2a', 'claws', 0.85, 'Hormiga colorada de picadura ardiente. Marcha en hileras sin fin y quema lo que muerde.'],
    ['cortadora', 'Cortadora', 'bicho', 'spider', '#6a2a18', '#8a4a30', '#4aa83c', 'claws', 1.2, 'Sus mandíbulas cortan hojas como tijeras y su picadura arde. Una colonia puede dejar un campo pelado.'],
  ] },
  { t: 'bicho', role: 'a', bst: PAIR, evo: [24], mons: [
    ['pollitera', 'Araña Pollitera', 'veneno', 'spider', '#5c4a38', '#382c20', '#d8b878', '', 0.88, 'Excava cuevas redondas en barrancas y campos pedregosos. Sale tras las lluvias de verano.'],
    ['tarantula', 'Tarántula', 'veneno', 'spider', '#4a3a2a', '#2a2018', '#c8a860', 'claws', 1.18, 'Cazadora nocturna de gran tamaño. Espera inmóvil en su cueva a que pase una presa.'],
  ] },

  // ---------------------------------------------------------------- VENENO
  { t: 'veneno', role: 't', bst: TRIO, evo: [17, 33], mons: [
    ['sapo', 'Sapo', null, 'frog', '#7a8a52', '#4a5a32', '#d8d8a0', 'spots', 0.9, 'Segrega una sustancia irritante cuando se siente amenazado. Canta tras la lluvia.'],
    ['cururu', 'Cururú', 'agua', 'frog', '#5a7a3a', '#3a5a22', '#e8e0a0', 'spots sac', 1.1, 'Hincha el cuerpo para parecer más grande. Su veneno paraliza a depredadores pequeños.'],
    ['escuerzo', 'Escuerzo', 'tierra', 'frog', '#8a9a3a', '#5a3a1a', '#e8d870', 'spots horns sac', 1.3, 'El sapo cornudo de la pampa. Se entierra y espera con la boca abierta.'],
  ] },
  { t: 'electrico', role: 's', bst: PAIR, evo: [24], mons: [
    ['aguaviva', 'Aguaviva', 'agua', 'jelly', '#b8d8f8', '#8ab8e8', '#e8b0f8', '', 0.95, 'Arrastrada por la corriente hasta las playas, deja ronchas dolorosas con descargas eléctricas.'],
    ['carabela', 'Carabela', 'agua', 'jelly', '#4a8ae8', '#2a5ac0', '#c870e8', 'float', 1.2, 'Sus tentáculos miden metros. Un solo roce con su descarga saca a un nadador del agua.'],
  ] },
  { t: 'veneno', role: 'a', bst: PAIR, evo: [23], mons: [
    ['viuda', 'Viuda', null, 'spider', '#1a1a22', '#2a2a32', '#e0263a', 'hourglass', 0.95, 'Teje redes irregulares en rincones oscuros. Su picadura debe tomarse en serio.'],
    ['viudanegra', 'Viuda Negra', 'siniestro', 'spider', '#101018', '#24242c', '#e0263a', 'hourglass claws', 1.2, 'Una araña silenciosa que acecha desde las sombras. Su veneno actúa rápido.'],
  ] },
  { t: 'veneno', role: 'a', bst: PAIR, evo: [22], mons: [
    ['ciempies', 'Ciempiés', null, 'snake', '#a8582a', '#d8a040', '#e0c060', 'pattern', 0.95, 'Recorre la hojarasca con decenas de patas. Pica sin aviso si lo pisan.'],
    ['escolopendra', 'Escolopendra', 'bicho', 'snake', '#7a2a1a', '#d89030', '#e8c070', 'pattern fangs', 1.2, 'Un ciempiés enorme de picadura intensa. Caza ratones y lagartijas.'],
  ] },

  // ---------------------------------------------------------------- PSÍQUICO
  { t: 'psiquico', role: 's', bst: TRIO, evo: [18, 36], mons: [
    ['candil', 'Zorro Gris', null, 'quad', '#9a9a9a', '#5a5a62', '#f2fcff', 'ears_pointy snout_long tail_bushy', 0.85, 'Sale al atardecer a recorrer los pastizales. Sus ojos reflejan la luz como espejos.'],
    ['fatuo', 'Zorro de Monte', 'fuego', 'quad', '#b8742a', '#6a4a22', '#f2d8a0', 'ears_pointy snout_long tail_bushy', 1.1, 'Recorre los montes ribereños de noche. Despista a quien lo sigue y se pierde entre los matorrales.'],
    ['luzmala', 'Aguará Guazú', 'fuego', 'quad', '#c8541a', '#3a2a1a', '#f2e8d0', 'ears_pointy snout_long legs_long tail_bushy mane', 1.3, 'El mayor cánido de la región, de patas largas y pelaje rojizo. Casi nadie lo ha visto, y por eso lo rodean leyendas.'],
  ] },
  { t: 'psiquico', role: 's', bst: PAIR, evo: ['piedra_amatista'], mons: [
    ['franciscana', 'Franciscana', 'agua', 'whale', '#9aa8b8', '#e8eef4', '#c8e0f0', '', 0.62, 'El delfín más pequeño del Plata. Se comunica con sonidos que parecen un idioma.'],
    ['tonina', 'Tonina', 'agua', 'whale', '#6a7a90', '#dde4ec', '#9adcff', '', 0.9, 'Nada junto a los barcos y salta entre las olas. Su inteligencia sorprende a los pescadores.'],
  ] },
  { t: 'psiquico', role: 'a', bst: PAIR, evo: ['piedra_amatista'], mons: [
    ['tatadios', 'Tata Dios', 'bicho', 'bug', '#7ac048', '#5a9a30', '#e8f0a0', 'antennae wings4', 0.9, 'Una mantis que permanece en una postura casi de rezo. Percibe los movimientos antes de que ocurran.'],
    ['mantis', 'Mantis', 'bicho', 'bug', '#5a9a30', '#3a7a20', '#f0f8b0', 'antennae wings4', 1.2, 'Su sentido del tiempo es perfecto. Golpea en el instante exacto.'],
  ] },
  { t: 'psiquico', role: 't', bst: PAIR, evo: [30], mons: [
    ['tapir', 'Tapir', null, 'quad', '#6a6a72', '#3a3a42', '#d8d8e0', 'snout_long ears_round tail_short', 0.95, 'Duerme con el hocico apoyado en el suelo. Se dice que se alimenta de sueños.'],
    ['anta', 'Anta', 'tierra', 'quad', '#5a5a62', '#2a2a32', '#d0d0d8', 'snout_long ears_round tail_short', 1.25, 'Atraviesa la espesura sin que nadie lo vea. Su mirada distrae la mente.'],
  ] },
  { t: 'psiquico', role: 's', bst: PAIR, evo: [26], mons: [
    ['cabure', 'Caburé', 'volador', 'owl', '#a07c58', '#4a3420', '#f4cc52', '', 0.82, 'Ave nocturna pequeña pero temida por otros pájaros. Su canto atrae a los curiosos del monte.'],
    ['curupi', 'Ñacurutú', 'volador', 'owl', '#8a6a4a', '#3a2a1a', '#f0c040', 'crest', 1.15, 'Un búho grande de penachos, dueño del monte. Su mirada fija desorienta a quien lo cruza de noche.'],
  ] },
  { t: 'psiquico', role: 'f', bst: PAIR, evo: [26], mons: [
    ['dormilon', 'Dormilón', 'siniestro', 'bird', '#7e6e5c', '#4a3e34', '#c8b89a', 'small', 0.85, 'Se posa en los caminos rurales al caer la noche. Sus ojos reflejan la luz antes de levantar vuelo en silencio.'],
    ['pombero', 'Urutaú', 'siniestro', 'bird', '#6a5a4a', '#3a3028', '#b8a888', 'big_wings', 1.12, 'Ave nocturna que de día se queda inmóvil y se confunde con una rama seca. Su canto triste se oye al anochecer.'],
  ] },

  // ---------------------------------------------------------------- LUCHA
  { t: 'lucha', role: 'a', bst: TRIO, evo: [16, 34], mons: [
    ['pibe', 'Gato Pajero', null, 'cat', '#b89a68', '#6a4a28', '#f2e8d0', '', 0.9, 'Un gato silvestre de pajonales que caza con rapidez. Pelea con zarpazos veloces.'],
    ['volante', 'Gato Tigre', null, 'cat', '#d8a850', '#4a3018', '#f8f0d8', '', 1.05, 'Un felino manchado y ágil que trepa y salta entre los montes. Casi nunca se lo ve.'],
    ['capitan', 'Puma', 'normal', 'cat', '#c89a5a', '#6a4a28', '#f2e8d0', '', 1.28, 'El gran felino de las sierras. Silencioso y potente, domina a quien se le cruza.'],
  ] },
  { t: 'lucha', role: 'a', bst: PAIR, evo: [26], mons: [
    ['peon', 'Chancho Cimarrón', null, 'quad', '#6a5a4a', '#2a2218', '#d8d0c0', 'snout tail_short', 0.95, 'Un chancho asilvestrado que hoza el monte. Embiste con colmillos duros.'],
    ['capataz', 'Jabalí', 'normal', 'quad', '#4a3a2e', '#1e1610', '#d8d0c0', 'snout tail_short horns', 1.2, 'Un jabalí corpulento de cerdas duras. Nadie se anima a cruzarlo en el monte.'],
  ] },
  { t: 'lucha', role: 'a', bst: [340, 490], evo: [28], mons: [
    ['carpintero', 'Carpintero', 'volador', 'bird', '#2a2a2a', '#d8a040', '#e0263a', 'crest long_beak red_head', 0.98, 'Golpea los troncos con cadencia constante. Su pico no se desgasta y perfora la madera más dura.'],
    ['carpinteroreal', 'Carpintero Real', 'volador', 'bird', '#222624', '#e8b838', '#e62230', 'crest long_beak red_head big_wings', 1.25, 'Domina los montes de eucaliptos y talas. Su repiqueteo anuncia su territorio a cuadras de distancia.'],
  ] },
  { t: 'lucha', role: 'b', bst: PAIR, evo: [25], mons: [
    ['coati', 'Coatí', null, 'cat', '#9a6a3a', '#4a3018', '#f2e8d0', '', 0.9, 'Explora en grupo y no se asusta con facilidad. Su cola anillada es inconfundible.'],
    ['coatimundi', 'Coatí Mayor', 'normal', 'cat', '#8a5a2a', '#3a2410', '#f2e8d0', '', 1.2, 'El macho solitario es más fuerte y hábil de lo que aparenta.'],
  ] },
  { t: 'lucha', role: 'b', bst: [335, 485], evo: [28], mons: [
    ['tamborilero', 'Chajá', 'normal', 'bird', '#8a8e94', '#4a4e54', '#e8e4d8', 'crest', 0.98, 'Ave de bañados que grita avisando del peligro. Las espuelas de sus alas golpean fuerte.'],
    ['chajareal', 'Chajá Centinela', 'normal', 'bird', '#6e747c', '#32363c', '#f2ede0', 'crest big_wings spurs', 1.25, 'Guardián incansable de los esteros. Alza vuelo en círculos altos cuando alguien irrumpe en su laguna.'],
  ] },
  { t: 'lucha', role: 'a', bst: PAIR, evo: [24], mons: [
    ['pichi', 'Pichi', 'tierra', 'armadillo', '#a09076', '#6e5e4a', '#e4d8bc', '', 0.85, 'Armadillo ágil de placas firmes. Se entierra rápido cuando siente pasos en el campo.'],
    ['boleador', 'Peludo', 'tierra', 'armadillo', '#8a7a62', '#5a4a3a', '#d8c8a8', 'spikes', 1.15, 'Un armadillo robusto de caparazón peludo. Cava profundo y resiste los golpes.'],
  ] },
  { t: 'lucha', role: 'a', bst: [320, 490], evo: [28], mons: [
    ['guara', 'Guará', 'siniestro', 'quad', '#d88c3e', '#3c2a1c', '#f4e6cc', 'snout_long ears_pointy legs_long', 0.9, 'Cachorro de patas largas que aprende a cazar entre pastizales altos. Recorre kilómetros cada noche.'],
    ['caudillo', 'Lobo de Crin', 'siniestro', 'quad', '#c8782a', '#2a1e14', '#f2e0c0', 'snout_long ears_round legs_long mane', 1.25, 'Zancudo de pelaje rojizo y crin negra, el mayor cánido de la región. Recorre solo los pastizales.'],
  ] },

  // ---------------------------------------------------------------- ROCA
  { t: 'roca', role: 't', bst: TRIO, evo: [17, 35], mons: [
    ['guijarro', 'Mulita de Piedra', null, 'armadillo', '#a8a090', '#7a7266', '#e8e8e0', '', 0.85, 'Se enrosca para protegerse y rueda por las laderas. Cava madrigueras entre las piedras del arroyo.'],
    ['pedrusco', 'Tatú de Rabo Molle', null, 'armadillo', '#8c8478', '#6a6258', '#d8d8d0', 'spikes', 1.05, 'Tiene la coraza floja y las uñas enormes. Cuando se planta contra una roca es difícil moverlo.'],
    ['penasco', 'Tatú Gigante', 'tierra', 'armadillo', '#6a6258', '#4a443c', '#c8c8c0', 'spikes', 1.3, 'Su peso hace temblar el suelo. Abre cuevas enteras con sus garras para alimentarse de termitas.'],
  ] },
  { t: 'roca', role: 's', bst: PAIR, evo: ['piedra_basalto'], mons: [
    ['geoda', 'Ermitaño', null, 'crab', '#8c8478', '#6a6258', '#b070e8', '', 0.95, 'Carga a cuestas una concha rugosa. Por dentro está tapizada de cristales violeta.'],
    ['amatista', 'Cangrejo Violinista', 'psiquico', 'crab', '#7a6a8a', '#5a4a6a', '#c890f8', '', 1.2, 'Agita su pinza enorme para llamar a las hembras. Vive en las playas de arena y barro del Río de la Plata.'],
  ] },
  { t: 'roca', role: 't', bst: PAIR, evo: ['piedra_basalto'], mons: [
    ['fosil', 'Fósil', null, 'armadillo', '#b8a888', '#8a7a5a', '#6a5a40', '', 0.95, 'Un resto antiguo que cobra vida al contacto con la humedad. Conserva memoria de eras pasadas.'],
    ['gliptodonte', 'Gliptodonte', 'tierra', 'armadillo', '#9a8a68', '#6a5a3a', '#4a3a28', 'spikes', 1.3, 'Un animal blindado de la prehistoria. Su caparazón era una armadura completa.'],
  ] },
  { t: 'roca', role: 'a', bst: PAIR, evo: [26], mons: [
    ['arenisca', 'Lagarto Overo', null, 'quad', '#c8a070', '#7a5a3a', '#e8c890', 'snout tail_bushy', 0.95, 'Toma sol en los médanos y se entierra en la arena. Si lo molestan, huye a gran velocidad.'],
    ['cuarcita', 'Teyú', null, 'quad', '#6a5a4a', '#d8d0c0', '#ffffff', 'snout_long tail_bushy', 1.2, 'Robusto y de escamas duras, brilla al sol como un espejo. Muerde con fuerza a quien lo acorrala.'],
  ] },
  { t: 'roca', role: 'a', bst: [320, 475], evo: [25], mons: [
    ['charabon', 'Charabón', 'lucha', 'runner', '#9e988c', '#6a6458', '#d8e0cc', '', 0.85, 'Cría corredora de las cuchillas pedregosas. Sigue al bando entre las rocas sin perder el paso.'],
    ['cuchilla', 'Ñandú de Acero', 'lucha', 'bird', '#8a8478', '#5a5448', '#c8d8c0', 'long_neck', 1.18, 'Corre por la cuchilla a gran velocidad y patea con precisión. Sus plumas tienen brillo metálico.'],
  ] },
  { t: 'roca', role: 't', bst: [320, 475], evo: [25], mons: [
    ['lagartosierra', 'Lagarto de Sierra', 'planta', 'croc', '#5e7e56', '#3a5834', '#9ce072', '', 0.88, 'Se confunde con las piedras cubiertas de musgo junto a las cañadas serranas.'],
    ['cerro', 'Yacaré de Sierra', 'planta', 'quad', '#4a6a4a', '#2a4a2a', '#8ad060', 'snout_long tail_bushy', 1.22, 'Inmóvil en el bañado parece un tronco cubierto de plantas. Sobre su lomo descansan aves y crecen juncos.'],
  ] },
];

// Legendarias nuevas: el dúo genético (psíquico / planta), ver species.js.
export const LEGENDS = [
  { key: 'yaguarete', name: 'Yaguareté', types: ['psiquico', 'lucha'], base: [106, 110, 90, 154, 90, 130], plan: 'cat', c1: '#e8b040', c2: '#3a2a10', c3: '#f2e0a0', feats: ['spots'], size: 1.45,
    learn: [[1, 'confusion'], [1, 'aranazo'], [20, 'premonicion'], [30, 'patada_baja'], [40, 'psiquico'], [50, 'meditacion'], [60, 'garra_charrua']],
    desc: 'El gran felino que dominó los montes orientales. Se lo creía extinto, pero su mente aún recorre el país.' },
  { key: 'ombu', name: 'Ombú', types: ['planta', 'psiquico'], base: [100, 100, 100, 100, 100, 100], plan: 'bloom', c1: '#3a6a3a', c2: '#7a5a38', c3: '#f2e8b0', feats: ['tree'], size: 1.35, mythic: true,
    learn: [[1, 'absorber'], [1, 'confusion'], [30, 'megaagotar'], [40, 'tormenta_ceibo'], [50, 'psiquico'], [60, 'meditacion']],
    desc: 'Dicen que el ombú original aún crece solitario en la pampa y que toda criatura descendió de su sombra.' },
];
