// Long species names and nicknames must fit (whole, never clipped) in the battle name card, at desktop and phone widths.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { SPECIES } from '../src/data/species.ts';

test('nombre en la card de combate: ninguna especie ni apodo largo se corta', async () => {
  const js = (await build({ entryPoints: ['src/core/fit-text.ts'], bundle: true, write: false, format: 'iife', globalName: 'FT' })).outputFiles[0].text;
  const css = readFileSync('styles/main.css', 'utf8');
  const names = [...Object.values(SPECIES).map((s) => s.name), 'Mmmmmmmmmmmm', 'Flamenco Austral Grande', 'Superlongnicknameeee'];
  const browser = await chromium.launch();
  try {
    const bad = [];
    for (const width of [420, 960, 1920]) {
      const page = await browser.newPage({ viewport: { width, height: 600 } });
      await page.setContent(`<style>${css}</style><div class="ui" style="inset:0"><div class="battle-layer" style="position:absolute;inset:0"><div class="bhud bhud-ply" style="position:relative;right:auto;bottom:auto;top:auto"><div class="bhud-row"><span class="bhud-name"></span><span class="bhud-status" data-status="psn">ENV</span><span class="bhud-lv">Nv100</span></div></div></div></div><script>${js}</script>`);
      const res = await page.evaluate((list) => {
        const el = document.querySelector('.bhud-name');
        const out = [];
        for (const n of list) {
          el.textContent = n;
          FT.fitEl(el);
          const w = el.clientWidth;
          if (el.scrollWidth > w + 1) out.push(n);
        }
        return out;
      }, names);
      bad.push(...res.map((n) => `${n}@${width}`));
      await page.close();
    }
    assert.deepEqual(bad, []);
  } finally { await browser.close(); }
});
