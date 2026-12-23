// Bitácora / Diario de viaje: muestra progreso actual, encargos, favores, festivales y leyendas
// sin revelar soluciones de acertijos ni coordenadas exactas.
import { ITEMS } from './items.ts';
import { FAVORS } from './favors.ts';
import { MINI_STORIES, stageOf } from './mini-stories.ts';
import { LEYENDAS } from './leyendas.ts';
import { questSteps, placeName } from './quest-marks.ts';
import { STOPS, GYM_STOPS, badgeOf } from './route.ts';
import { fogReading } from './toxicity.ts';
import { FIESTA_NAME, fiestaDay } from './fiesta.ts';
import { resolveBlueprints, type ResolvedBlueprint } from './blueprints.ts';

export interface JournalItem {
  title: string;
  tag: string;
  tone?: 'ok' | 'active' | 'muted' | 'ready' | 'partial';
  icon?: string;
  blueprint?: ResolvedBlueprint;
  detail: string;
}

export interface JournalReport {
  summary: string;
  tabs: { id: string; label: string; rows: JournalItem[]; empty: string }[];
}

const FEST_CITY: Record<string, string> = {
  mate: 'sanjose',
  carnaval: 'artigas',
  olimar: 'quebrada',
};

const LEGEND_MAP: Record<string, string> = {
  ballenaplata: 'gorriti',
  soldemayo: 'florida',
  yaguarete: 'minas',
  ombu: 'sarandi',
  pamperon: 'quebrada_cuervos',
};

const LEGEND_PLACE: Record<string, string> = {
  ballenaplata: 'Isla Gorriti (Maldonado)',
  soldemayo: 'Piedra Alta (Florida)',
  yaguarete: 'Sierras de Minas',
  ombu: 'Sarandí Grande',
  pamperon: 'Quebrada de los Cuervos',
};

function currentHorizon(f: Record<string, any>, bag: Record<string, number>): JournalItem {
  const badges = GYM_STOPS.filter((st) => f[badgeOf(st.id)]).length;
  if (!f.has_starter) {
    return {
      title: 'Primer compañero',
      tag: 'En curso',
      tone: 'active',
      detail: 'El Maestro Tabárez te espera en el laboratorio de Carmelo para comenzar el viaje.',
    };
  }
  if (!f.dex && bag.carta_tabarez) {
    return {
      title: 'Encargo para el laboratorio',
      tag: 'En curso',
      tone: 'active',
      detail: 'Tenés la carta del almacenero de Colonia del Sacramento para entregar al Maestro Tabárez en Carmelo.',
    };
  }
  if (badges < GYM_STOPS.length) {
    const next = GYM_STOPS.find((st) => !f[badgeOf(st.id)])!;
    const idx = STOPS.findIndex((s) => s.id === next.id);
    const notes: string[] = [];
    if (f.badge3 && !f.anglo_pp) notes.push('En Fray Bentos siguen buscando qué ocurre dentro del Frigorífico Anglo.');
    if (f.anglo_pp && !f.muelle_clear && !f.v_salto) notes.push('El muelle del puerto de Paysandú permanece tomado.');
    if (f.badge4 && !f.represa_clear) notes.push('En Salto la Represa de Salto Grande sigue sin luz.');
    if (f.badge4 && !f.torre_clear) notes.push('En Artigas la Torre de Niebla sigue cubriendo la ciudad.');
    if (f.badge6 && !f.got_bici) notes.push('La ruta vieja de Tacuarembó a Tupambaé está cortada. El camino sigue por la Ciclovía, y ahí solo se entra en bicicleta.');
    if (f.badge6 && !f.anima_clear) notes.push('En Melo la Torre de las Ánimas guarda un misterio en lo alto.');
    if (f.badge7 && !f.quebrada_clear) notes.push('La niebla baja desde la Quebrada de los Cuervos en Treinta y Tres.');
    if (f.badge8 && !f.pp_clear) notes.push('Minas espera noticias de la sierra y su vieja fábrica.');
    if (!notes.length && idx > 0) notes.push(`Próximo gimnasio del recorrido: ${next.name} (Medalla ${badges + 1} de 12).`);
    return {
      title: `Rumbo a ${next.name}`,
      tag: `${badges}/12 medallas`,
      tone: 'active',
      detail: notes.join(' '),
    };
  }
  if (!f.anglo_clear) {
    return {
      title: 'Torre del puerto de Montevideo',
      tag: '12/12 medallas',
      tone: 'active',
      detail: 'Con las doce medallas ganadas, queda enfrentar al fundador del Equipo PP en el puerto de Montevideo.',
    };
  }
  if (!f.champion) {
    return {
      title: 'Estadio Centenario · Liga Oriental',
      tag: 'Final abierta',
      tone: 'active',
      detail: 'El Estadio Centenario está habilitado en Montevideo para desafiar al Alto Mando y al Campeón.',
    };
  }
  if (!f.ev_ms_cardenal_3 && !f.caught_pamperon) {
    return {
      title: 'Después de la Liga',
      tag: 'Post-Liga',
      tone: 'active',
      detail: 'Pasá por el laboratorio del Maestro Tabárez en Carmelo para seguir las noticias sobre el Cardenal Azul.',
    };
  }
  return {
    title: 'Campeón de la Liga Oriental',
    tag: 'Completado',
    tone: 'ok',
    detail: 'Podés volver al Estadio Centenario para la Copa Centenario, enfrentar revanchas de líderes o completar la PokeDex.',
  };
}

export function journalSections(S: any): JournalReport {
  const f = S?.flags ?? {};
  const bag = S?.bag ?? {};
  const caught: string[] = S?.dex?.caught ?? [];
  const has = (k: string) => !!f[k];
  const fog = fogReading(f);
  const badges = GYM_STOPS.filter((st) => f[badgeOf(st.id)]).length;

  // 1. Misión principal y encargos activos en mochila
  const missionRows: JournalItem[] = [currentHorizon(f, bag)];
  if (bag.medidor_niebla) {
    missionRows.push({
      title: 'Medidor de Niebla',
      tag: `${fog.pct}% niebla`,
      tone: fog.pct === 0 ? 'ok' : 'active',
      detail: fog.pct === 0
        ? 'El aire del país está limpio. Todas las plantas del Equipo PP fueron cerradas.'
        : `Plantas cerradas: ${fog.plantsDone.length}/${fog.plantsTotal} · Máquinas sueltas apagadas: ${fog.machinesDone}/${fog.machinesTotal}.`,
    });
  }
  const questKeys = Object.keys(bag).filter((k) => ITEMS[k]?.pocket === 'quest');
  for (const k of questKeys) {
    missionRows.push({
      title: `Encargo: ${ITEMS[k].name}`,
      tag: 'En mochila',
      tone: 'active',
      detail: ITEMS[k].desc,
    });
  }

  // Mini historias en curso (los festivales y las leyendas tienen su propia pestaña): a quién buscar y dónde
  const legendStories = new Set(LEYENDAS.map((L) => L.story?.match(/^ev_ms_([a-z]+)_/)?.[1]).filter(Boolean));
  for (const q of questSteps(has)) {
    if (q.kind !== 'story' || q.festival) continue;
    const ms = MINI_STORIES.find((m) => m.title === q.title);
    if (!ms || legendStories.has(ms.id)) continue;
    const st = stageOf(ms, has);
    const told = ms.people[0]?.lines?.slice().reverse().find(([from]) => from <= st)?.[1]?.[0];
    const next = q.who.filter((w) => w.name).map((w) => `${w.name} (${placeName(w.map)})`);
    missionRows.push({
      title: q.title,
      tag: 'En curso',
      tone: 'active',
      detail: [told, next.length ? `Próximo paso: ${next.join(' o ')}.` : ''].filter(Boolean).join(' '),
    });
  }

  // 2. Planos y árbol de creación
  const resolvedBps = resolveBlueprints(S);
  const ORDER: Record<string, number> = { ready: 0, known: 1, partial: 2, completed: 3 };
  const visibleBps = resolvedBps
    .filter((b) => b.status !== 'hidden')
    .sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9));
  const blueprintRows: JournalItem[] = visibleBps.map((b) => ({
    title: b.title,
    tag: b.status === 'completed'
      ? 'Armado'
      : b.status === 'ready'
        ? 'Listo para armar'
        : b.status === 'partial'
          ? `??? · ${b.haveCount}/${b.totalCount}`
          : `${b.haveCount}/${b.totalCount} piezas`,
    tone: b.status === 'completed' ? 'ok' : b.status === 'ready' ? 'ready' : b.status === 'partial' ? 'partial' : 'active',
    icon: b.status === 'partial' ? undefined : b.resultItem,
    blueprint: b,
    detail: b.summary,
  }));
  const hiddenCount = resolvedBps.length - visibleBps.length;
  if (hiddenCount > 0) {
    blueprintRows.push({
      title: `Otros ${hiddenCount} planos por descubrir`,
      tag: 'Por descubrir',
      tone: 'muted',
      detail: 'Conversá con los artesanos y vecinos del viaje o juntá piezas sueltas para descubrir nuevos planos.',
    });
  }

  // 3. Favores entre pueblos
  const favorRows: JournalItem[] = [];
  let favDone = 0;
  for (const c of FAVORS) {
    const started = !!f[`ev_fv_${c.id}_0`];
    const done = !!f[`ev_fv_${c.id}_z`];
    const placeName = STOPS.find((s) => s.id === c.giver.map)?.name ?? c.giver.map;
    if (done) {
      favDone++;
      favorRows.push({
        title: `${c.giver.name} · ${placeName}`,
        tag: 'Completado',
        tone: 'ok',
        detail: c.after[0] ?? 'Favor cumplido.',
      });
    } else if (started) {
      let step = 0;
      for (let i = 1; i <= c.mids.length; i++) if (f[`ev_fv_${c.id}_${i}`]) step = i;
      const hint = step >= c.mids.length
        ? `Encargo listo: resta volver con ${c.giver.name} en ${placeName}.`
        : c.ask[0];
      favorRows.push({
        title: `${c.giver.name} · ${placeName}`,
        tag: 'En curso',
        tone: 'active',
        detail: hint,
      });
    }
  }
  const favPending = FAVORS.length - favDone - favorRows.filter((r) => r.tag === 'En curso').length;
  if (favPending > 0) {
    favorRows.push({
      title: `Otros ${favPending} favores en los pueblos`,
      tag: 'Por descubrir',
      tone: 'muted',
      detail: 'Quedan vecinos esperando ayuda entre las distintas ciudades y localidades del país.',
    });
  }

  // 3. Festivales y eventos de pueblo
  const festRows: JournalItem[] = [];
  for (const s of MINI_STORIES.filter((m) => m.festival)) {
    const st = stageOf(s, has);
    const cityId = FEST_CITY[s.id];
    const cityName = STOPS.find((x) => x.id === cityId)?.name ?? cityId;
    const visited = !!(f[`v_${cityId}`] || st > 0);
    if (st >= s.done) {
      festRows.push({ title: `${s.title} · ${cityName}`, tag: 'Celebrado', tone: 'ok', detail: 'La fiesta local volvió a celebrarse y su gente lo recuerda.' });
    } else if (st > 0) {
      festRows.push({ title: `${s.title} · ${cityName}`, tag: 'En curso', tone: 'active', detail: s.people[0]?.lines.find(([from]) => from <= st)?.[1]?.[0] ?? 'Los preparativos están en marcha en la plaza.' });
    } else if (visited) {
      festRows.push({ title: `${s.title} · ${cityName}`, tag: 'Disponible', tone: 'active', detail: `En ${cityName} están organizando esta fiesta local. Conversá en la plaza para ayudar.` });
    } else {
      festRows.push({ title: `Fiesta de ${cityName}`, tag: 'Por visitar', tone: 'muted', detail: `Al llegar a ${cityName} vas a conocer sus festejos locales.` });
    }
  }
  const fDay = S?.fiesta ? fiestaDay() : 'antes';
  festRows.push({
    title: `${FIESTA_NAME} · Tacuarembó`,
    tag: fDay === 'fin' ? 'Finalizada' : fDay === 'antes' ? 'Por visitar' : `Día ${fDay}/2`,
    tone: fDay === 'fin' ? 'ok' : fDay === 'antes' ? 'muted' : 'active',
    detail: fDay === 'fin'
      ? 'Se vivió la Fiesta de la Patria Gaucha en Tacuarembó.'
      : fDay === 'antes'
        ? 'Se celebra durante dos días del reloj apenas llegás por primera vez a Tacuarembó.'
        : 'Predio abierto en el noreste de Tacuarembó con sortija, jineteada, taba y música criolla.',
  });

  // 4. Leyendas y desafíos Post-Liga
  const legRows: JournalItem[] = [];
  for (const L of LEYENDAS) {
    const msId = L.story?.match(/^ev_ms_([a-z]+)_/)?.[1];
    const ms = msId ? MINI_STORIES.find((m) => m.id === msId) : null;
    const st = ms ? stageOf(ms, has) : 0;
    const heard = !!f[`ev_ley_${L.key}`] || st > 0 || caught.includes(L.key) || (L.key === 'pamperon' && !!f.ev_ley_pampero);
    if (caught.includes(L.key)) {
      legRows.push({
        title: L.name,
        tag: 'Registrado',
        tone: 'ok',
        detail: `${LEGEND_PLACE[L.key] ?? 'Uruguay'}${f[`ev_ley_ok_${L.key}`] ? ' · Ya mostrado al Maestro Tabárez.' : ' · El Maestro Tabárez querrá verlo en Carmelo.'}`,
      });
    } else if (heard) {
      const doneChapter = L.story ? !!f[L.story] : false;
      const clue = ms && st > 0
        ? (ms.people[0]?.lines?.slice().reverse().find(([from]) => from <= st)?.[1]?.[0] ?? L.tale[0])
        : L.key === 'pamperon' && !f.champion
          ? 'Los mayores cuentan que detrás del Cardenal Azul llega el viento pampero que limpia el cielo.'
          : (f.ev_ley_pampero && L.key === 'pamperon' ? L.lead[0] : L.tale[0]);
      legRows.push({
        title: L.name,
        tag: doneChapter && f[`v_${LEGEND_MAP[L.key]}`] ? 'En su sitio' : 'Rumor oído',
        tone: 'active',
        detail: `${LEGEND_PLACE[L.key] ?? 'Uruguay'}: ${clue}`,
      });
    } else {
      legRows.push({
        title: 'Leyenda sin rastro',
        tag: 'Sin oír',
        tone: 'muted',
        detail: 'Escuchá a los vecinos y cuenteros de los pueblos para enterarte de las antiguas historias.',
      });
    }
  }
  if (f.champion) {
    const rmcDone = GYM_STOPS.filter((st) => f[`rmc_${st.gym}`]).length;
    const copaWins = Number(S?.copaWins ?? 0);
    legRows.push({
      title: 'Revanchas de Líderes',
      tag: `${rmcDone}/12`,
      tone: rmcDone >= 12 ? 'ok' : 'active',
      detail: 'Como Campeón, los doce líderes de gimnasio aceptan combates de revancha con sus mejores equipos.',
    });
    legRows.push({
      title: 'Copa Centenario · Estadio Centenario',
      tag: copaWins > 0 ? `${copaWins} título${copaWins === 1 ? '' : 's'}` : 'Disponible',
      tone: copaWins > 0 ? 'ok' : 'active',
      detail: 'Desafío de tres rondas seguidas en el Estadio Centenario de Montevideo.',
    });
  }

  return {
    summary: `Medallas: ${badges}/12 · PokeDex: ${caught.length} · Niebla del país: ${fog.pct}%`,
    tabs: [
      { id: 'mission', label: 'Misión', rows: missionRows, empty: 'Sin objetivos activos.' },
      { id: 'blueprints', label: 'Planos', rows: blueprintRows, empty: 'Todavía no registraste planos.' },
      { id: 'favors', label: 'Favores', rows: favorRows, empty: 'No hay favores registrados.' },
      { id: 'festivals', label: 'Festivales', rows: festRows, empty: 'Sin festivales registrados.' },
      { id: 'legends', label: 'Leyendas', rows: legRows, empty: 'Sin leyendas conocidas todavía.' },
    ],
  };
}
