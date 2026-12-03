#!/usr/bin/env python3
"""Fits a tall, thin PixelLab NPC frame set into the 16x17 box of the game's NPCs.
Rows are dropped where they repeat their neighbour (same choice, counted from the top, for every frame of one
direction so the walk does not jitter); front/back views narrower than 12 px get their centre column repeated."""
from PIL import Image
TH, MINW = 17, 12
def _rows(im): px=im.load(); return [tuple(px[x,y] for x in range(im.width)) for y in range(im.height)]
def _diff(a,b): return sum(1 for p,q in zip(a,b) if p!=q)
def _from_rows(R, w):
    out=Image.new('RGBA',(w,len(R))); px=out.load()
    for y,r in enumerate(R):
        for x,p in enumerate(r): px[x,y]=p
    return out
def fit_set(frames, front):
    """frames: list of RGBA images (one direction, all frames, feet on the bottom). Returns 16x17 images."""
    crops=[f.crop(f.getbbox()) for f in frames]
    H=max(c.height for c in crops)
    # rank rows of the tallest frame (top-aligned) by how much they repeat a neighbour, summed over all frames
    order=[]
    if H>TH:
        R=[_rows(c) for c in crops]
        alive=list(range(H))
        need=H-TH
        while len(order)<need:
            best=None
            for i in range(2,len(alive)-2):
                y=alive[i]; c=0
                for r in R:
                    if y+1>=len(r): continue
                    # neighbour rows still alive
                    a=alive[i-1]; b=alive[i+1]
                    c+=min(_diff(r[y],r[a]), _diff(r[y],r[b]) if b<len(r) else 99)
                if best is None or c<best[0]: best=(c,i)
            order.append(alive.pop(best[1]))
    out=[]
    for c in crops:
        R=_rows(c); drop=set(order[:max(0,c.height-TH)] if c.height==H else [y for y in order if y<c.height-2][:max(0,c.height-TH)])
        im=_from_rows([r for y,r in enumerate(R) if y not in drop], c.width)
        if front and im.width<MINW:
            px=im.load(); n=MINW-im.width; mid=im.width//2
            cols=[[px[x,y] for y in range(im.height)] for x in range(im.width)]
            for _ in range(n): cols.insert(mid,cols[mid])
            im2=Image.new('RGBA',(len(cols),im.height)); p2=im2.load()
            for x,col in enumerate(cols):
                for y,p in enumerate(col): p2[x,y]=p
            im=im2
        box=Image.new('RGBA',(16,TH)); box.paste(im,((16-im.width)//2, TH-im.height)); out.append(box)
    return out
