// Wiki del juego para jugadores: docs/wiki/*.md -> dist/wiki/*.html (sin dependencias).
//
// Las páginas se escriben a mano en Markdown (docs/wiki/) y algunas tablas se generan desde los datos del juego
// (criaturas, tipos, objetos, gimnasios) con marcadores {{auto:...}}, así no se desactualizan solas.
// Bloques propios para no spoilear de entrada:
//   :::pista        se muestra cerrado como «Pista 1», «Pista 2»… (la numeración vuelve a 1 en cada título)
//   :::solucion     cerrado, «Solución»
//   :::spoiler Texto del botón   cerrado, con el texto que se elija
//   :::nota         recuadro visible
//   :::             cierra el bloque
// Uso: `node tools/wiki.mjs [carpeta]` (por defecto dist/wiki). build.mjs lo llama en cada build.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'docs/wiki');

/** Orden del menú. Cada página es docs/wiki/<id>.md y se publica como <id>.html. */
export const PAGES = [
  { id: 'index', title: 'Inicio' },
  { id: 'como-jugar', title: 'Cómo jugar' },
  { id: 'recorrido', title: 'Recorrido paso a paso' },
  { id: 'gimnasios', title: 'Gimnasios' },
  { id: 'herramientas', title: 'Herramientas y caminos' },
  { id: 'equipo-pp', title: 'Equipo PP y edificios' },
  { id: 'mini-historias', title: 'Mini historias' },
  { id: 'leyendas', title: 'Las cinco leyendas' },
  { id: 'opcionales', title: 'Festivales y opcionales' },
  { id: 'post-liga', title: 'Liga y después' },
  { id: 'criaturas', title: 'Criaturas' },
  { id: 'tipos', title: 'Tipos' },
  { id: 'objetos', title: 'Objetos' },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/<[^>]+>/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'seccion';

/** Negrita, cursiva, código y enlaces. Los enlaces a otra página .md pasan a .html. */
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => {
    const h = href.replace(/^([\w-]+)\.md(#|$)/, '$1.html$2');
    const ext = /^https?:/.test(h);
    return `<a href="${h}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(«])_([^_]+)_(?=[\s.,;:)»]|$)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
}

/**
 * Markdown chico: títulos, párrafos, listas (con un nivel de sangría), tablas, separadores y los bloques :::.
 * Devuelve el HTML, los títulos (para el índice de la página) y el texto visible de cada sección (para el buscador).
 */
export function render(md, auto = {}) {
  md = md.replace(/\{\{auto:([\w-]+)\}\}/g, (_, k) => {
    if (!(k in auto)) throw new Error(`wiki: falta la tabla automática ${k}`);
    return auto[k];
  });
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  const heads = [];
  const sections = [];
  let sec = null;
  let hint = 0;
  let inBlock = null;       // tipo del bloque ::: abierto
  const ids = new Set();
  let i = 0;
  const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/[*_`]/g, '');
  const addText = (t) => { if (sec && !inBlock?.hidden) sec.text += ' ' + plain(t); };
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { i++; continue; }
    if (line.startsWith('<')) { out.push(line); i++; continue; } // HTML ya armado (tablas automáticas)
    let m;
    if ((m = line.match(/^:::\s*(pista|solucion|spoiler|nota)?\s*(.*)$/))) {
      if (!m[1]) {
        if (inBlock) out.push(inBlock.close);
        inBlock = null; i++; continue;
      }
      if (inBlock) throw new Error(`wiki: bloque ::: sin cerrar antes de la línea ${i + 1}`);
      const kind = m[1];
      if (kind === 'nota') inBlock = { close: '</div>', hidden: false }, out.push('<div class="nota">');
      else {
        const label = kind === 'pista' ? `Pista ${++hint}` : kind === 'solucion' ? 'Solución' : (m[2] || 'Mostrar');
        inBlock = { close: '</div></details>', hidden: true };
        out.push(`<details class="${kind}"><summary>${esc(label)}</summary><div>`);
      }
      i++; continue;
    }
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      const lvl = m[1].length;
      let id = slug(m[2]);
      while (ids.has(id)) id += '-';
      ids.add(id);
      hint = 0;
      out.push(`<h${lvl} id="${id}">${inline(m[2])}</h${lvl}>`);
      if (lvl >= 2 && lvl <= 3) heads.push({ lvl, id, text: plain(m[2]) });
      sec = { id, title: plain(m[2]), text: '' };
      sections.push(sec);
      i++; continue;
    }
    if (/^---+\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      const head = cells(rows[0]);
      const body = rows.slice(/^\|[\s:|-]+\|?\s*$/.test(rows[1] ?? '') ? 2 : 1);
      out.push(`<div class="tabla"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>`
        + body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>');
      rows.forEach(addText);
      continue;
    }
    if ((m = line.match(/^(\s*)([-*]|\d+\.)\s+/))) {
      const ordered = /\d/.test(m[2]);
      const items = [];
      while (i < lines.length && (m = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/))) {
        const depth = m[1].length >= 2 ? 1 : 0;
        let text = m[3];
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) text += ' ' + lines[i++].trim();
        if (depth && items.length) (items[items.length - 1].sub ??= []).push(text);
        else items.push({ text });
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>` + items.map((it) => `<li>${inline(it.text)}${it.sub ? `<ul>${it.sub.map((s) => `<li>${inline(s)}</li>`).join('')}</ul>` : ''}</li>`).join('') + `</${tag}>`);
      items.forEach((it) => { addText(it.text); (it.sub ?? []).forEach(addText); });
      continue;
    }
    let para = line;
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#|\||:::|<|\s*([-*]|\d+\.)\s|---)/.test(lines[i])) para += ' ' + lines[i++].trim();
    if (para.startsWith('> ')) out.push(`<blockquote>${inline(para.replace(/^>\s?/, '').replace(/\s>\s/g, ' '))}</blockquote>`);
    else out.push(`<p>${inline(para)}</p>`);
    addText(para);
  }
  if (inBlock) throw new Error('wiki: bloque ::: sin cerrar al final de la página');
  return { html: out.join('\n'), heads, sections };
}

// ------------------------------------------------------------------ tablas generadas desde los datos del juego
const pct = (x) => (x === 2 ? '2' : x === 0.5 ? '½' : x === 0 ? '0' : x === 4 ? '4' : x === 0.25 ? '¼' : '');

async function autoTables() {
  const [{ SPECIES, DEX_ORDER }, { TYPES, effectiveness }, { ITEMS }, { MAPS }, { waterTable }, { LEADERS, ELITES }, { GYM_STOPS, badgeOf }, { MOVES }] = await Promise.all([
    import('../src/data/species.ts'), import('../src/data/types.ts'), import('../src/data/items.ts'), import('../src/data/maps.ts'),
    import('../src/data/encounters.ts'), import('../src/data/story.ts'), import('../src/data/route.ts'), import('../src/data/moves.ts'),
  ]);
  const typeTag = (t) => `<span class="tipo" style="--c:${TYPES[t].color}">${esc(TYPES[t].name)}</span>`;

  // Mapas a los que se llega jugando (desde Carmelo por salidas, puertas y escaleras) más los parques con entrada propia.
  const seen = new Set(['carmelo', 'safari', 'parque_concurso']);
  const queue = ['carmelo'];
  while (queue.length) {
    const m = MAPS[queue.shift()];
    if (!m) continue;
    const next = [...Object.values(m.exits ?? {}).map((e) => e?.to), ...(m.doors ?? []).map((d) => (typeof d === 'string' ? d : d?.to)), ...(m.warps ?? []).map((w) => w.to), m.exitTo?.map];
    for (const t of next) if (t && !seen.has(t)) { seen.add(t); queue.push(t); }
  }
  const where = {};
  const add = (sp, place) => { (where[sp] ??= new Set()).add(place); };
  for (const id of seen) {
    const m = MAPS[id];
    if (!m) continue;
    for (const [sp] of m.enc?.list ?? []) add(sp, m.name);
    const water = !m.indoor && Array.isArray(m.tiles) && m.tiles.join('').includes('~');
    for (const [sp] of m.fish ?? []) add(sp, `${m.name} (pesca)`);
    if (water && !m.parkZones) for (const rod of [1, 2, 3]) for (const [sp] of waterTable({ ...m, id }, rod)) add(sp, `${m.name} (agua)`);
  }
  const from = {};
  for (const k of DEX_ORDER) { const e = SPECIES[k].evo; if (e?.to) from[e.to] = { k, ...e }; }
  const legend = new Set(['pamperon', 'ballenaplata', 'soldemayo', 'yaguarete', 'ombu']);
  const criaturas = `<div class="tabla"><table class="dex"><thead><tr><th>N.º</th><th>Criatura</th><th>Tipo</th><th>Evolución</th><th>Dónde aparece</th></tr></thead><tbody>`
    + DEX_ORDER.map((k, n) => {
      const s = SPECIES[k];
      const evo = [from[k] ? `Viene de ${SPECIES[from[k].k].name}${from[k].lvl ? ` (Nv ${from[k].lvl})` : from[k].stone ? ` (${ITEMS[from[k].stone]?.name ?? from[k].stone})` : ''}` : '',
        s.evo?.to ? `Evoluciona a ${SPECIES[s.evo.to].name}${s.evo.lvl ? ` (Nv ${s.evo.lvl})` : s.evo.stone ? ` (${ITEMS[s.evo.stone]?.name ?? s.evo.stone})` : ''}` : ''].filter(Boolean).join('. ');
      const places = legend.has(k) ? '<a href="leyendas.html">Leyenda: ver Las cinco leyendas</a>'
        : where[k] ? esc([...where[k]].sort().join(', ')) : (from[k] ? 'Solo por evolución' : '<span class="apagado">No aparece salvaje: regalo, huevo o evento</span>');
      return `<tr id="${k}"><td>${String(n + 1).padStart(3, '0')}</td><td><strong>${esc(s.name)}</strong><br><span class="apagado">${esc(s.desc)}</span></td><td>${s.types.map(typeTag).join(' ')}</td><td>${esc(evo || '—')}</td><td>${places}</td></tr>`;
    }).join('') + '</tbody></table></div>';

  const tk = Object.keys(TYPES);
  const tipos = `<div class="tabla"><table class="tipos"><thead><tr><th>Ataque ↓ / Defensa →</th>${tk.map((t) => `<th>${typeTag(t)}</th>`).join('')}</tr></thead><tbody>`
    + tk.map((a) => `<tr><th>${typeTag(a)}</th>${tk.map((d) => { const x = effectiveness(a, [d]); return `<td class="x${String(x).replace('.', '')}">${pct(x)}</td>`; }).join('')}</tr>`).join('') + '</tbody></table></div>';

  const pocketTable = (pocket, extra) => `<div class="tabla"><table><thead><tr><th>Objeto</th><th>Qué hace</th>${extra ? `<th>${extra[0]}</th>` : ''}</tr></thead><tbody>`
    + Object.entries(ITEMS).filter(([, it]) => it.pocket === pocket).map(([k, it]) => `<tr><td><strong>${esc(it.name)}</strong></td><td>${esc(it.desc ?? '')}</td>${extra ? `<td>${extra[1](k, it)}</td>` : ''}</tr>`).join('') + '</tbody></table></div>';
  const price = (_, it) => (it.price ? `$${it.price}` : '—');

  const gimnasios = `<div class="tabla"><table><thead><tr><th>#</th><th>Ciudad</th><th>Líder</th><th>Tipos de sus criaturas</th><th>Criaturas</th><th>Nivel más alto</th><th>Premio</th></tr></thead><tbody>`
    + GYM_STOPS.map((st, n) => {
      const L = LEADERS[st.gym];
      const types = [...new Set(L.team.flatMap(([sp]) => SPECIES[sp].types))];
      const top = Math.max(...L.team.map(([, lv]) => lv));
      return `<tr><td>${n + 1}</td><td>${esc(st.name)}</td><td><strong>${esc(L.name)}</strong><br><span class="apagado">${esc(L.cls ?? '')}</span></td><td>${types.map(typeTag).join(' ')}</td><td>${L.team.length}</td><td>${top}</td><td>${esc(L.badgeName ?? badgeOf(st.id))}${L.tm ? `, ${esc(ITEMS[L.tm]?.name ?? L.tm)}` : ''}</td></tr>`;
    }).join('') + '</tbody></table></div>';

  const elites = `<div class="tabla"><table><thead><tr><th>Rival</th><th>Criaturas</th><th>Niveles</th></tr></thead><tbody>`
    + ELITES.map((e) => `<tr><td><strong>${esc(e.name)}</strong></td><td>${[...new Set(e.team.flatMap(([sp]) => SPECIES[sp].types))].map(typeTag).join(' ')}</td><td>${Math.min(...e.team.map((t) => t[1]))}–${Math.max(...e.team.map((t) => t[1]))}</td></tr>`).join('')
    + '</tbody></table></div>';

  const { FAVORS } = await import('../src/data/favors.ts');
  const town = (id) => MAPS[id]?.name ?? id;
  const prize = (r) => (r ?? []).map(([k, n]) => `${ITEMS[k]?.name ?? k} ×${n}`).join(', ');
  const favores = `<div class="tabla"><table><thead><tr><th>Quién pide</th><th>A quién hay que ver</th><th>Premio</th></tr></thead><tbody>`
    + FAVORS.map((c) => `<tr><td><strong>${esc(c.giver.name)}</strong>, ${esc(town(c.giver.map))}</td><td>${c.mids.map((x) => `${esc(x.name)}, ${esc(town(x.map))}`).join(' → ')}</td><td>${esc(prize(c.reward))}</td></tr>`).join('')
    + '</tbody></table></div>';

  const mts = pocketTable('tm', ['Movimiento', (k) => { const mv = MOVES[k.replace(/^mt_/, '')]; return mv ? `${typeTag(mv.type)} ${esc(mv.name)}` : '—'; }]);
  return {
    criaturas, tipos, gimnasios, elites, mts, favores,
    'objetos-curar': pocketTable('items', ['Precio', price]),
    'objetos-balls': pocketTable('balls', ['Precio', price]),
    'objetos-equipables': pocketTable('held'),
    'objetos-clave': pocketTable('key'),
    'total-criaturas': String(DEX_ORDER.length),
  };
}

// ------------------------------------------------------------------ página
const CSS = `
:root{--bg:#0f1a24;--panel:#16263a;--panel2:#1d3250;--tx:#e8eef5;--mut:#9fb2c6;--ac:#ffd23f;--ac2:#5ec2ff;--ok:#7bd88f;--bd:#2b4566}
*{box-sizing:border-box}html{scroll-padding-top:16px}
body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.6 Outfit,system-ui,sans-serif}
a{color:var(--ac2)}a:hover{color:var(--ac)}
.wrap{display:grid;grid-template-columns:270px 1fr;min-height:100vh}
nav.lado{background:var(--panel);border-right:2px solid var(--bd);padding:18px 14px;position:sticky;top:0;height:100vh;overflow:auto}
nav.lado .marca{font-family:'Pixelify Sans',sans-serif;font-size:24px;color:var(--ac);text-decoration:none;display:block;line-height:1.1}
nav.lado .sub{color:var(--mut);font-size:13px;margin:2px 0 14px}
nav.lado ul{list-style:none;margin:0;padding:0}nav.lado li a{display:block;padding:6px 10px;border-radius:8px;color:var(--tx);text-decoration:none}
nav.lado li a:hover{background:var(--panel2)}nav.lado li a.act{background:var(--ac);color:#1a1a1a;font-weight:600}
nav.lado .jugar{display:block;margin-top:16px;text-align:center;padding:10px;border-radius:10px;background:var(--ok);color:#10261a;font-weight:700;text-decoration:none}
#q{width:100%;padding:9px 11px;border-radius:9px;border:2px solid var(--bd);background:var(--bg);color:var(--tx);font:inherit;margin-bottom:10px}
#res{margin:0 0 12px;padding:0;list-style:none;font-size:14px}#res li a{padding:5px 8px}#res .pg{color:var(--mut);font-size:12px;display:block}
main{padding:28px clamp(16px,4vw,56px) 80px;max-width:1100px}
h1{font-family:'Pixelify Sans',sans-serif;font-size:38px;color:var(--ac);margin:0 0 6px}
h2{font-family:'Pixelify Sans',sans-serif;font-size:27px;margin:38px 0 10px;border-bottom:2px solid var(--bd);padding-bottom:4px}
h3{font-size:20px;margin:26px 0 8px;color:#ffe792}h4{margin:18px 0 6px}
.toc{background:var(--panel);border:2px solid var(--bd);border-radius:12px;padding:10px 16px;margin:14px 0 20px;font-size:15px}
.toc summary{cursor:pointer;font-weight:600}.toc ul{margin:6px 0;padding-left:18px}.toc .l3{margin-left:16px;font-size:14px}
details.pista,details.solucion,details.spoiler{border-radius:10px;margin:8px 0;border:2px solid var(--bd);background:var(--panel)}
details>summary{cursor:pointer;padding:8px 14px;font-weight:600;list-style:none}details>summary::-webkit-details-marker{display:none}
details>summary::before{content:'▸ ';color:var(--ac)}details[open]>summary::before{content:'▾ '}
details.pista>summary{color:var(--ac2)}details.solucion{border-color:#6a4a2a}details.solucion>summary{color:#ffb36b}
details>div{padding:0 16px 10px}
.nota{background:#1f3a2c;border-left:4px solid var(--ok);padding:10px 14px;border-radius:8px;margin:12px 0}
blockquote{margin:12px 0;padding:8px 14px;border-left:4px solid var(--ac);background:var(--panel);border-radius:6px}
.tabla{overflow:auto;margin:12px 0}table{border-collapse:collapse;width:100%;font-size:15px}
th,td{border:1px solid var(--bd);padding:6px 9px;text-align:left;vertical-align:top}thead th{background:var(--panel2);position:sticky;top:0}
tbody tr:nth-child(even){background:#132233}
.tipo{display:inline-block;padding:1px 8px;border-radius:999px;background:var(--c);color:#fff;font-size:12px;font-weight:700;text-shadow:0 1px 1px #0008;white-space:nowrap}
table.tipos td,table.tipos th{text-align:center;padding:4px}table.tipos td{font-weight:700}
.x2{background:#2e6b3a}.x05{background:#6b3a2e}.x0{background:#111;color:#888}
.apagado{color:var(--mut);font-size:13px}code{background:#0a131c;padding:1px 5px;border-radius:5px;font-size:.9em}
.pie{margin-top:48px;color:var(--mut);font-size:13px;border-top:1px solid var(--bd);padding-top:10px}
.menu-btn{display:none}
@media (max-width:820px){.wrap{grid-template-columns:1fr}nav.lado{position:static;height:auto;display:none}nav.lado.abierto{display:block}
.menu-btn{display:block;position:sticky;top:0;z-index:5;width:100%;padding:12px;background:var(--panel);color:var(--ac);border:0;border-bottom:2px solid var(--bd);font:600 17px Outfit,sans-serif;text-align:left}
h1{font-size:30px}}
`;

const SEARCH_JS = `
const q=document.getElementById('q'),res=document.getElementById('res');let idx=null;
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');
q.addEventListener('input',async()=>{const v=norm(q.value.trim());res.innerHTML='';if(v.length<3)return;
idx??=await (await fetch('buscar.json')).json();const words=v.split(/\\s+/);
const hits=idx.filter(s=>{const t=norm(s.t+' '+s.x);return words.every(w=>t.includes(w));}).sort((a,b)=>(norm(b.t).includes(v)?1:0)-(norm(a.t).includes(v)?1:0)).slice(0,12);
res.innerHTML=hits.length?hits.map(h=>'<li><a href="'+h.p+'.html#'+h.a+'">'+h.t+'<span class="pg">'+h.n+'</span></a></li>').join(''):'<li class="apagado">Sin resultados</li>';});
document.querySelector('.menu-btn')?.addEventListener('click',()=>document.querySelector('nav.lado').classList.toggle('abierto'));
if(window.parent!==window){const cerrar=e=>{e?.preventDefault();parent.postMessage('wiki-cerrar',location.origin);};
document.querySelector('.jugar')?.addEventListener('click',cerrar);
addEventListener('keydown',e=>{if(e.key==='Escape')cerrar(e);});}
`;

function page(p, body, heads, updated) {
  const nav = PAGES.map((x) => `<li><a href="${x.id}.html"${x.id === p.id ? ' class="act"' : ''}>${esc(x.title)}</a></li>`).join('');
  const toc = heads.length > 2 ? `<details class="toc" open><summary>En esta página</summary><ul>${heads.map((h) => `<li class="l${h.lvl}"><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ul></details>` : '';
  const [first, ...rest] = body.split('\n');
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)} · Wiki de Poke Uruguay</title>
<meta name="description" content="Wiki de Poke Uruguay: guía, pistas graduales y datos del juego.">
<link rel="icon" type="image/png" sizes="32x32" href="../favicon-32.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600&family=Outfit:wght@400;500;600;700&display=swap">
<style>${CSS}</style>
</head>
<body>
<button class="menu-btn" type="button">☰ Wiki de Poke Uruguay</button>
<div class="wrap">
<nav class="lado">
<a class="marca" href="index.html">Poke Uruguay</a><div class="sub">Wiki para jugadores</div>
<input id="q" type="search" placeholder="Buscar (ej.: canoa, Marta, Rocha)" autocomplete="off">
<ul id="res"></ul>
<ul>${nav}</ul>
<a class="jugar" href="../">▶ Volver al juego</a>
</nav>
<main>
${first}
${toc}
${rest.join('\n')}
<div class="pie">Wiki de Poke Uruguay · actualizada con el juego (${esc(updated)}). Sin capturas: todo se describe con palabras para no arruinar la sorpresa.</div>
</main>
</div>
<script>${SEARCH_JS}</script>
</body>
</html>
`;
}

/** Construye la wiki. Devuelve { pages: {id: html}, index } y, si se pasa `outDir`, escribe los archivos. */
export async function buildWiki(outDir) {
  const auto = await autoTables();
  const { VERSION } = await import('../src/version.ts');
  const pages = {};
  const index = [];
  for (const p of PAGES) {
    const md = await readFile(path.join(SRC, `${p.id}.md`), 'utf8');
    const { html, heads, sections } = render(md, auto);
    if (!html.startsWith('<h1')) throw new Error(`wiki: ${p.id}.md tiene que empezar con un título "# ..."`);
    pages[p.id] = page(p, html, heads, VERSION);
    for (const s of sections) index.push({ p: p.id, n: p.title, a: s.id, t: s.title, x: s.text.replace(/\s+/g, ' ').trim().slice(0, 600) });
  }
  if (outDir) {
    await mkdir(outDir, { recursive: true });
    for (const [id, html] of Object.entries(pages)) await writeFile(path.join(outDir, `${id}.html`), html);
    await writeFile(path.join(outDir, 'buscar.json'), JSON.stringify(index));
  }
  return { pages, index };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist/wiki'));
  const { pages } = await buildWiki(out);
  console.log(`wiki: ${Object.keys(pages).length} páginas en ${path.relative(ROOT, out)}`);
}
