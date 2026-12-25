#!/usr/bin/env python3
"""Packs the Maestro Tabárez map sprite (tools/tabarez/mapa.png) into src/data/sprite-originals.js.

mapa.png is a 4x4 grid of 16x17 frames, made from the user's sprite sheet (Gemini, 2048x2048, 4x4 cells of 512 px):
  python3 tools/tabarez/hoja_a_mapa.py <hoja.png> tools/tabarez/mapa.png 17 70
Then the front eyes of columns 0 and 2 (row 8) were touched up by hand, so do not regenerate it without redoing that.
Rows: down, left, right, up. Columns: standing, step, passing, other step.
The large portrait (tools/trainer-portraits/prof.png, used in the new-game intro and the dialog box) comes from the
user's full-body image (18 px per pixel):
  python3 tools/tabarez/grilla_nativa.py <imagen.png> 18 nativa.png
  python3 tools/tabarez/quitar_fondo.py nativa.png sin_fondo.png 45
  python3 tools/tabarez/quitar_halo.py sin_fondo.png tools/trainer-portraits/prof.png 90   (then crop to the figure)
  node tools/trainer-portraits/build.mjs

Each frame becomes a 'char:prof|<dir>|<frame>' entry ("original" art: the sprite editor can retouch it).
Run: python3 tools/tabarez/build.py
"""
import json, os, re, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'leader-sprites'))
from build import encode  # noqa: E402  (same 16x17 encoding as the leaders)

ORIG = os.path.join(HERE, '..', '..', 'src', 'data', 'sprite-originals.js')
ROWS = ['down', 'left', 'right', 'up']
GAME_FROM_SHEET = {0: 0, 1: 1, 2: 3, 3: 2}  # game frame (0 stand, 1 step, 2 other step, 3 passing) -> sheet column


def main():
    sheet = Image.open(os.path.join(HERE, 'mapa.png')).convert('RGBA')
    entries = {}
    for r, d in enumerate(ROWS):
        for gf, col in GAME_FROM_SHEET.items():
            im = sheet.crop((col * 16, r * 17, col * 16 + 16, r * 17 + 17))
            px = im.load()
            for y in range(17):
                for x in range(16):
                    p = px[x, y]
                    px[x, y] = (p[0], p[1], p[2], 255) if p[3] >= 128 else (0, 0, 0, 0)
            entries[f'char:prof|{d}|{gf}'] = encode(im)
    lines = open(ORIG, encoding='utf-8').read().split('\n')
    keep = [l for l in lines if not l.startswith('  "char:prof|')]
    end = max(i for i, l in enumerate(keep) if l.startswith('};'))
    if not keep[end - 1].rstrip().endswith(','):
        keep[end - 1] = keep[end - 1].rstrip() + ','
    keep[end:end] = [f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))},' for k, v in entries.items()]
    open(ORIG, 'w', encoding='utf-8').write('\n'.join(keep))
    print(f'{len(entries)} sprites de Tabárez')


if __name__ == '__main__':
    main()
