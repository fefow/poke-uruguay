// Production build:
//   dist/            -> self-hostable static site (VPS / any static host)
//   dist/urumon.html -> single-file build (everything inlined)
// Usage: npx esbuild@0.24.0 must be installed (npm i -D esbuild), then `node build.mjs`
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';

await mkdir('dist/styles', { recursive: true });
await import('./tools/text-index.mjs'); // refreshes src/gen/text-index.js (every text line of the game)
const result = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['chrome120', 'firefox121', 'safari17'],
  write: false,
  legalComments: 'none',
  define: { __QA__: process.env.QA ? 'true' : 'false' }, // QA=1 node build.mjs exposes window.__qa for test scripts
});
const js = result.outputFiles[0].text;
const css = await readFile('styles/main.css', 'utf8');
const html = await readFile('index.html', 'utf8');

await writeFile('dist/game.js', js);
await copyFile('styles/main.css', 'dist/styles/main.css');
for (const f of ['manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'favicon-16.png', 'favicon-32.png']) await copyFile(f, `dist/${f}`);
// Every deploy gets its own version tag: the pages ask for game.js?v=<tag>, so a browser never keeps the previous bundle.
const BUILD = Date.now().toString(36);
const bust = (h) => h.replace(/(src|href)="((?:styles\/)?[\w.-]+\.(?:js|css))"/g, `$1="$2?v=${BUILD}"`);
const sw = (await readFile('sw.js', 'utf8')).replace("'./src/main.ts'", `'./game.js?v=${BUILD}'`).replace("'./styles/main.css'", `'./styles/main.css?v=${BUILD}'`).replace('__BUILD__', BUILD);
await writeFile('dist/sw.js', sw);
await writeFile('dist/index.html', bust(html.replace('src="src/main.ts"', 'src="game.js"')));

// Visual sprite editor (editor.html): its own bundle; it writes src/data/sprite-overrides.js.
const editor = await build({
  entryPoints: ['src/editor/main.ts'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['chrome120', 'firefox121', 'safari17'],
  write: false,
  legalComments: 'none',
});
const editorJs = editor.outputFiles[0].text;
await writeFile('dist/editor.js', editorJs);
await copyFile('styles/editor.css', 'dist/styles/editor.css');
const editorHtml = await readFile('editor.html', 'utf8');
await writeFile('dist/editor.html', bust(editorHtml.replace('src="src/editor/main.ts"', 'src="editor.js"')));
// Single-file editor (for an Artifact preview): CSS and JS inlined.
const editorBody = editorHtml.split('<!--APP-->')[1].split('<!--/APP-->')[0];
const editorCss = await readFile('styles/editor.css', 'utf8');
await writeFile('dist/editor-single.html', `<title>Editor de sprites</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Pixelify+Sans:wght@400;600&display=swap">
<style>
${editorCss}
</style>
${editorBody}
<script type="module">
${editorJs.replace(/<\/script/gi, '<\\/script')}
</script>
`);

// Visual map editor (map-editor.html): writes src/data/map-overrides.js.
const mapEditor = await build({
  entryPoints: ['src/map-editor/main.ts'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['chrome120', 'firefox121', 'safari17'],
  write: false,
  legalComments: 'none',
  define: { __QA__: process.env.QA ? 'true' : 'false' },
});
await writeFile('dist/map-editor.js', mapEditor.outputFiles[0].text);
await copyFile('styles/map-editor.css', 'dist/styles/map-editor.css');
await writeFile('dist/map-editor.html', bust((await readFile('map-editor.html', 'utf8')).replace('src="src/map-editor/main.ts"', 'src="map-editor.js"')));

// Text editor (texts.html): every dialogue line; writes src/data/text-overrides.js.
const textEditor = await build({
  entryPoints: ['src/text-editor/main.ts'], bundle: true, minify: true, format: 'esm', target: ['chrome120', 'firefox121', 'safari17'], write: false, legalComments: 'none',
  define: { __QA__: process.env.QA ? 'true' : 'false' },
});
await writeFile('dist/text-editor.js', textEditor.outputFiles[0].text);
await copyFile('styles/text-editor.css', 'dist/styles/text-editor.css');
await writeFile('dist/texts.html', bust((await readFile('texts.html', 'utf8')).replace('src="src/text-editor/main.ts"', 'src="text-editor.js"')));

// Wiki para jugadores (docs/wiki/*.md + tablas generadas desde los datos): dist/wiki/, enlazada desde el menú de pausa.
const { buildWiki } = await import('./tools/wiki.mjs');
const wiki = await buildWiki('dist/wiki');

// Single file: CSS + JS inlined, no external files except Google Fonts.
const body = html.split('<!--APP-->')[1].split('<!--/APP-->')[0];
const single = `<title>Poke Uruguay</title>
<meta name="description" content="Poke Uruguay: La Leyenda del Pampero. Un juego de criaturas 2D ambientado en el Uruguay.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Pixelify+Sans:wght@400;600&family=Outfit:wght@400;500;600;700;800&display=swap">
<style>
${css}
html, body { height: 100%; }
.app { height: 100%; }
</style>
${body}
<script type="module">
${js.replace(/<\/script/gi, '<\\/script')}
</script>
`;
await writeFile('dist/urumon.html', single);
console.log(`game.js ${(js.length / 1024).toFixed(1)} KB · urumon.html ${(single.length / 1024).toFixed(1)} KB · wiki ${Object.keys(wiki.pages).length} páginas`);
