// Bug bot: in-page explorer agent. Injected into a QA build (QA=1 node build.mjs) by tools/bug-bot/explore.mjs.
// It plays with the real input layer (window.__qa.input) and reads the game's own state (window.__qa.worldState),
// never the pixels. Curiosity: it prefers tiles and maps it has seen the least, talks to people now and then, and
// mashes A/B through dialogs, menus and battles. What it reports:
//   error      uncaught error / "Ups, algo salió mal" (the node side adds console errors)
//   softlock   a dialog, menu, scene or battle that does not end while A/B are pressed
//   atrapado   the player can not move in any direction and there is no script running
//   pared      a tile the map data says is walkable, free of people, that the engine refuses to enter
//   solido     the player stands on a tile the map data says is solid
//   guardado   the save stops passing validateSave (e.g. a new story flag the validation does not know)
//   fuera      the player position leaves the map or the game leaves the 'game' mode
/* eslint-disable */
(() => {
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const SIDE = { up: 'n', down: 's', left: 'w', right: 'e' };
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // Battle policy, read from the menus on screen: always «Luchar», then any move with PP (clicked like a tap, the menus
  // take clicks), and through texts, switches after a faint and "learn this move?" with A and a few arrows.
  function battleKey(R) {
    const fight = document.querySelector('.menu-battle li');
    if (fight) { fight.click(); return null; }
    const moves = [...document.querySelectorAll('.menu-moves li:not(.is-disabled)')];
    if (moves.length) { moves[Math.floor(R() * moves.length)].click(); return null; }
    const r = R();
    // a bag or party panel (opened by a stray key, or the forced switch after a faint): mostly back out, else pick around
    if (document.querySelector('.panel')) return r < 0.6 ? 'b' : r < 0.8 ? ['up', 'down'][Math.floor(R() * 2)] : 'a';
    return 'a';
  }
  const press = (input, k) => { if (k) input.press(k); };
  const uiText = () => (document.querySelector('#ui')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 220);

  /** Walkable by the map data alone (tile + collision layer), the oracle the engine is compared with. */
  function dataWalk(W, B, x, y) {
    const ch = W.tiles[y]?.[x];
    if (ch == null) return false;
    const c = B.collAt(W.map, x, y);
    if (c === true) return false;
    if (c === false) return true;
    return !B.TILE_INFO[ch]?.solid;
  }
  function occupied(W, x, y) {
    return W.npcs.some((n) => n.visible && (n.x === x && n.y === y || n.moving && n.from && n.from.x === x && n.from.y === y))
      || W.items.some((it) => it.x === x && it.y === y)
      || (W.legend && W.legend.x === x && W.legend.y === y);
  }

  /** Where to drop the player on a map: the mat of an interior, else a walkable tile on an exit edge, else in front of a door. */
  function startPoint(W, B, m) {
    const ok = (x, y) => { const ch = m.tiles[y]?.[x]; if (ch == null) return false; const c = B.collAt(m, x, y); return c === false || (c !== true && !B.TILE_INFO[ch]?.solid); };
    const free = (x, y) => ok(x, y) && !(m.npcs ?? []).some((n) => n.x === x && n.y === y) && !(m.items ?? []).some((i) => i.x === x && i.y === y);
    if (m.start && free(m.start.x, m.start.y)) return m.start;
    const h = m.tiles.length, w = m.tiles[0].length;
    if (m.indoor) {
      for (let y = h - 1; y >= 0; y--) { const x = m.tiles[y].indexOf('m'); if (x >= 0) { if (free(x, y - 1)) return { x, y: y - 1 }; if (free(x, y)) return { x, y }; } }
    }
    const inward = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] };
    for (const side of Object.keys(m.exits ?? {})) {
      const cells = side === 'n' ? [...Array(w)].map((_, x) => [x, 0]) : side === 's' ? [...Array(w)].map((_, x) => [x, h - 1]) : side === 'w' ? [...Array(h)].map((_, y) => [0, y]) : [...Array(h)].map((_, y) => [w - 1, y]);
      for (const [x, y] of cells) if (free(x, y) && free(x + inward[side][0], y + inward[side][1])) return { x: x + inward[side][0], y: y + inward[side][1] };
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m.tiles[y][x] === 'D' && free(x, y + 1)) return { x, y: y + 1 };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (free(x, y)) return { x, y };
    return null;
  }

  async function episode({ map, ms = 20000, seed = 1, softlockMs = 25000, battleMs = 150000, trace = false }) {
    const qa = window.__qa, W = qa.worldState, B = qa.bot, input = qa.input;
    const R = rng(seed);
    const t0 = performance.now();
    const events = [];
    const seenKey = new Set();
    const ev = (kind, msg, extra = {}) => {
      const where = W.map ? `${W.map.id} (${W.player.x},${W.player.y})` : '?';
      const key = `${kind}|${extra.key ?? where}|${msg}`;
      if (seenKey.has(key)) return;
      seenKey.add(key);
      events.push({ kind, msg, where, t: Math.round(performance.now() - t0), ...extra });
    };
    const visits = new Map(); // map -> Map(tile -> count)
    const bumps = new Map(); // `${map},${x},${y},${dir}` -> count
    const vis = (id) => { if (!visits.has(id)) visits.set(id, new Map()); return visits.get(id); };
    const baseErrors = new Set(qa.validateSave(qa.state()).errors ?? []);
    const checkSave = () => {
      const r = qa.validateSave(qa.state());
      for (const e of r.errors ?? []) if (!baseErrors.has(e)) { baseErrors.add(e); ev('guardado', e, { key: e }); }
    };
    const onErr = (e) => ev('error', String(e.message ?? e.reason?.message ?? e.reason ?? e), { key: String(e.message ?? e.reason) });
    addEventListener('error', onErr);
    addEventListener('unhandledrejection', onErr);

    // drop the player on the map
    const m0 = qa.MAPS[map];
    const sp = startPoint(W, B, m0);
    if (!sp) return { events: [{ kind: 'sinentrada', msg: `el bot no encontró dónde pararse en ${map} (se llega por escena)`, where: map }], visits: {}, steps: 0, maps: [] };
    input.resetForTests();
    qa.loadMap(map, sp.x, sp.y, 'down');
    input.clear();
    input.hold('run');

    const tr = [];
    let busySince = 0, textSince = 0, busyText = null, battleSince = 0, lastPress = 0;
    let pending = null; // { d, x, y, map, at }
    let steps = 0, lastMap = map, broken = false;
    while (performance.now() - t0 < ms) {
      await frame();
      const now = performance.now();
      if (B.mode() !== 'game') { ev('fuera', `el juego salió al modo "${B.mode()}"`); broken = true; break; }
      const p = W.player, m = W.map;
      if (trace && now - (episode.tr ?? 0) > 1000) { episode.tr = now; tr.push(`${Math.round(now - t0)} ${m?.id}(${p.x},${p.y}) ${B.inBattle() ? 'batalla' : W.scriptRunning ? 'escena' : input.busy ? 'menú' : 'libre'} «${uiText().slice(0, 90)}»`); }
      if (!m || !Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 0 || p.y < 0 || p.x >= m.w || p.y >= m.h) { ev('fuera', `posición inválida ${p.x},${p.y}`); broken = true; break; }
      if (m.id !== lastMap) { lastMap = m.id; checkSave(); }

      // battles: fight with the first option, sometimes back out
      if (B.inBattle()) {
        if (pending) { input.release(pending.d); pending = null; }
        battleSince ||= now;
        if (now - battleSince > battleMs) { ev('softlock', `batalla sin terminar tras ${Math.round(battleMs / 1000)} s`, { text: uiText() }); broken = true; break; }
        if (now - lastPress > 110) { lastPress = now; press(input, battleKey(R)); }
        continue;
      }
      battleSince = 0;
      // dialogs, menus and scenes: mash A, sometimes B (a choice with no B, or a menu left open, must still end)
      if (W.scriptRunning || input.busy) {
        if (pending) { input.release(pending.d); pending = null; }
        const txt = uiText();
        busySince ||= now;
        if (txt !== busyText) { busyText = txt; textSince = now; }
        // the same text for softlockMs, or the scene/menu never giving control back for 3x that, with A and B pressed all along
        if (now - textSince > softlockMs || now - busySince > 3 * softlockMs) { ev('softlock', now - textSince > softlockMs ? `escena o menú trabado ${Math.round(softlockMs / 1000)} s con el mismo texto` : `escena o menú que no devuelve el control en ${Math.round(3 * softlockMs / 1000)} s`, { text: txt, key: txt }); broken = true; break; }
        if (now - lastPress > 140) { lastPress = now; input.press(R() < 0.75 ? 'a' : 'b'); }
        continue;
      }
      busySince = 0; busyText = null;
      if (p.moving) { if (pending) { input.release(pending.d); } continue; }

      // the step we asked for: did it happen?
      if (pending) {
        const moved = W.map.id !== pending.map || p.x !== pending.x || p.y !== pending.y;
        if (moved) { pending = null; steps++; continue; }
        if (now - pending.at < 300) continue;
        input.release(pending.d);
        const { d, x, y } = pending; pending = null;
        const k = `${m.id},${x},${y},${d}`;
        bumps.set(k, (bumps.get(k) ?? 0) + 1);
        const [dx, dy] = DIRS[d]; const nx = x + dx, ny = y + dy;
        const inside = nx >= 0 && ny >= 0 && nx < m.w && ny < m.h;
        if (inside && bumps.get(k) >= 2 && dataWalk(W, B, nx, ny) && !occupied(W, nx, ny) && !(m.stairs ?? []).some((c) => (c.x === nx && c.y === ny) || (c.x === x && c.y === y)) && W.tiles[y]?.[x] !== '~') {
          ev('pared', `no se puede pasar a ${nx},${ny} ('${W.tiles[ny][nx]}') yendo ${d}, aunque el mapa dice que se camina`, { key: `${m.id},${nx},${ny}` });
        }
        // trapped: every way out bumped twice
        const all = Object.keys(DIRS).every((dd) => (bumps.get(`${m.id},${x},${y},${dd}`) ?? 0) >= 2);
        if (all) {
          ev('atrapado', 'no se puede mover en ninguna dirección', { npcs: W.npcs.filter((n) => n.visible && Math.abs(n.x - x) + Math.abs(n.y - y) === 1).map((n) => n.def.name ?? n.def.look) });
          broken = true; break;
        }
        continue;
      }

      const here = `${p.x},${p.y}`;
      const vm = vis(m.id);
      vm.set(here, (vm.get(here) ?? 0) + 1);
      if (!dataWalk(W, B, p.x, p.y) && W.tiles[p.y]?.[p.x] !== '~' && !(m.warps ?? []).some((w) => w.x === p.x && w.y === p.y)) ev('solido', `parado sobre '${W.tiles[p.y][p.x]}', que el mapa marca sólido`, { key: `${m.id},${here}` });

      // curiosity: least visited neighbour, a new map beyond an exit counts as very new, bumps count against
      let best = null, bestScore = -Infinity;
      for (const d of Object.keys(DIRS)) {
        const [dx, dy] = DIRS[d]; const nx = p.x + dx, ny = p.y + dy;
        const inside = nx >= 0 && ny >= 0 && nx < m.w && ny < m.h;
        let score;
        if (!inside) {
          const ex = m.exits?.[SIDE[d]];
          score = ex ? (visits.has(ex.to) ? -2 : 3) : -50;
        } else {
          score = -(vm.get(`${nx},${ny}`) ?? 0) + (dataWalk(W, B, nx, ny) ? 0 : -3);
          if (m.doorWarps?.[`${nx},${ny}`]) score += visits.has(m.doorWarps[`${nx},${ny}`].to) ? -2 : 2;
        }
        score -= 6 * (bumps.get(`${m.id},${p.x},${p.y},${d}`) ?? 0);
        score += R() * 1.5;
        if (score > bestScore) { bestScore = score; best = d; }
      }
      // talk: facing someone or something, now and then
      const [fx, fy] = DIRS[p.dir];
      const facing = occupied(W, p.x + fx, p.y + fy) || ['S', 'D'].includes(W.tiles[p.y + fy]?.[p.x + fx]);
      if (R() < (facing ? 0.35 : 0.04)) { input.press('a'); await sleep(30); continue; }
      pending = { d: best, x: p.x, y: p.y, map: m.id, at: now };
      input.hold(best);
    }
    if (pending) input.release(pending.d);
    // let a battle or scene that is still going end before the next map (a boss fight can outlast the episode)
    const drainUntil = performance.now() + battleMs;
    while (!broken && (B.inBattle() || W.scriptRunning || input.busy)) {
      if (performance.now() > drainUntil) { ev('softlock', 'batalla o escena sin terminar al cerrar el episodio', { text: uiText() }); broken = true; break; }
      if (B.mode() !== 'game') { broken = true; break; }
      press(input, B.inBattle() ? battleKey(R) : R() < 0.75 ? 'a' : 'b');
      if (trace && performance.now() - (episode.tr ?? 0) > 1000) { episode.tr = performance.now(); tr.push(`${Math.round(performance.now() - t0)} cierre ${B.inBattle() ? 'batalla' : 'escena'} ${document.querySelector('.menu-battle') ? '[menu-battle]' : ''}${document.querySelector('.menu-moves') ? '[menu-moves]' : ''} «${uiText().slice(0, 120)}»`); }
      await sleep(110);
    }
    input.release('run');
    removeEventListener('error', onErr);
    removeEventListener('unhandledrejection', onErr);
    checkSave();
    const out = {};
    for (const [id, vm] of visits) out[id] = vm.size;
    return { events, visits: out, steps, maps: [...visits.keys()], broken, party: qa.state().party.map((c) => `${c.species} nv${c.level} ${c.hp}PS`), saveErrors: qa.validateSave(qa.state()).errors, ...(trace ? { trace: tr } : {}) };
  }

  window.__bot = { episode, startPoint };
})();
