import sys; from PIL import Image; import numpy as np
from collections import deque, Counter
a=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(int)
out=sys.argv[2]
C=512
TOL=int(sys.argv[4]) if len(sys.argv)>4 else 70
def mask_cell(c):
    h,w,_=c.shape
    bg=np.median(np.concatenate([c[:8].reshape(-1,3),c[-8:].reshape(-1,3),c[:,:8].reshape(-1,3),c[:,-8:].reshape(-1,3)]),0)
    dist=np.abs(c-bg).sum(2)
    m=np.zeros((h,w),bool)  # background
    q=deque([(0,0),(0,w-1),(h-1,0),(h-1,w-1)])
    for p in q: m[p]=True
    while q:
        y,x=q.popleft()
        for yy,xx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0<=yy<h and 0<=xx<w and not m[yy,xx] and dist[yy,xx]<TOL:
                m[yy,xx]=True; q.append((yy,xx))
    return ~m
cells=[];boxes=[]
for r in range(4):
    for k in range(4):
        c=a[r*C:(r+1)*C,k*C:(k+1)*C]
        fg=mask_cell(c)
        rows=fg.sum(1)>=4
        runs=[];st=None
        for y,v in enumerate(list(rows)+[False]):
            if v and st is None: st=y
            if not v and st is not None: runs.append((y-st,st,y)); st=None
        _,ra,rb=max(runs)
        fg[:ra]=False; fg[rb:]=False
        ys,xs=np.where(fg)
        boxes.append((xs.min(),ys.min(),xs.max()+1,ys.max()+1)); cells.append((c,fg))

H=max(b[3]-b[1] for b in boxes)
TH=int(sys.argv[3]) if len(sys.argv)>3 else 17
bs=H/TH
print('max h',H,'block',bs)
res=Image.new('RGBA',(16*4,17*4))
for i,((c,fg),(x0,y0,x1,y1)) in enumerate(zip(cells,boxes)):
    cx=(x0+x1)/2
    def sample(ox,oy):
        tile=Image.new('RGBA',(16,17)); pur=0
        for ty in range(17):
            for tx in range(16):
                py0=y1-(17-ty)*bs+oy; px0=cx+(tx-8)*bs+ox
                ya,yb=int(py0+bs*.2),int(py0+bs*.8); xa,xb=int(px0+bs*.2),int(px0+bs*.8)
                if yb<=0 or xb<=0 or ya>=C or xa>=C: continue
                ya,xa=max(ya,0),max(xa,0)
                f=fg[ya:yb,xa:xb]
                if f.size==0 or f.mean()<0.45: continue
                px=c[ya:yb,xa:xb][f]
                lum=px.mean(1)
                dark=lum<70
                if dark.mean()>0.3: px=px[dark]
                qz=[tuple((p//14)*14+7) for p in px]
                col,n=Counter(qz).most_common(1)[0]
                pur+=n/len(px)
                sel=np.array([p for p,qq in zip(px,qz) if qq==col]).mean(0)
                tile.putpixel((tx,ty),tuple(int(v) for v in sel)+(255,))
        return pur,tile
    best=max((sample(ox,oy) for ox in np.linspace(-bs/2,bs/2,5) for oy in np.linspace(-bs/2,0,3)),key=lambda t:t[0])
    tile=best[1]
    res.paste(tile,((i%4)*16,(i//4)*17))
res.save(out)
res.resize((res.width*10,res.height*10),Image.NEAREST).save(out.replace('.png','_x10.png'))
