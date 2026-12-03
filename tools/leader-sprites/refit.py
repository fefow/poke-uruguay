#!/usr/bin/env python3
"""Refits, in place, every NPC sprite taller than 17 px in src/data/sprite-originals.js and
src/data/sprite-overrides.js into the 16x17 box of the game's NPCs (see npc_box.py).

For sprites that have no PixelLab sources in the 'rotations' layout of build.py (the 6-frame 'Idle' exports)
and for sprites retouched in the editor (overrides), which build.py does not touch.
Run: python3 tools/leader-sprites/refit.py
"""
import json, os, re, sys
from PIL import Image
sys.dont_write_bytecode = True
from npc_box import fit_set, TH

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = [os.path.join(HERE, '..', '..', 'src', 'data', f) for f in ('sprite-originals.js', 'sprite-overrides.js')]
ABC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
LINE = re.compile(r'^(\s*)("char:([^|"]+)\|(\w+)\|(\d)"):\s*(\{.*\})(,?)\s*$')


def decode(s):
    c = s.get('c', 1)
    im = Image.new('RGBA', (s['w'], s['h']), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(s['d']):
        for x in range(s['w']):
            k = row[x * c:x * c + c]
            if not k or k == '.' * c:
                continue
            i = ABC.index(k) if c == 1 else ABC.index(k[0]) * len(ABC) + ABC.index(k[1])
            col = s['p'][i]
            px[x, y] = tuple(int(col[j:j + 2], 16) for j in (1, 3, 5)) + (255,)
    return im


def encode(im):
    W, H = im.size
    pal, index, rows = [], {}, []
    px = im.load()
    for y in range(H):
        row = []
        for x in range(W):
            r, g, b, a = px[x, y]
            if a == 0:
                row.append(None)
                continue
            col = '#%02x%02x%02x' % (r, g, b)
            if col not in index:
                index[col] = len(pal)
                pal.append(col)
            row.append(index[col])
        rows.append(row)
    c = 1 if len(pal) <= len(ABC) else 2
    code = (lambda i: ABC[i]) if c == 1 else (lambda i: ABC[i // len(ABC)] + ABC[i % len(ABC)])
    return {'w': W, 'h': H, 'c': c, 'p': pal, 'd': [''.join('.' * c if i is None else code(i) for i in row) for row in rows]}


def main():
    for path in FILES:
        lines = open(path, encoding='utf-8').read().split('\n')
        groups = {}
        for i, l in enumerate(lines):
            m = LINE.match(l)
            if not m:
                continue
            s = json.loads(m.group(6))
            if s.get('w') == 16 and s.get('h', 0) > TH:
                groups.setdefault((m.group(3), m.group(4)), []).append((int(m.group(5)), i, m, s))
        for (look, d), items in sorted(groups.items()):
            items.sort()
            fitted = fit_set([decode(s) for _, _, _, s in items], d in ('down', 'up'))
            for (f, i, m, _), im in zip(items, fitted):
                lines[i] = f'{m.group(1)}{m.group(2)}: {json.dumps(encode(im), separators=(",", ":"))}{m.group(7)}'
            print(os.path.basename(path), look, d, len(items))
        open(path, 'w', encoding='utf-8').write('\n'.join(lines))


if __name__ == '__main__':
    main()
