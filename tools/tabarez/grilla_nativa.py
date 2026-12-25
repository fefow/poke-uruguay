import sys; from PIL import Image; import numpy as np
src,p,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
a=np.array(Image.open(src).convert('RGB')).astype(int)
d=(np.abs(np.diff(a,axis=1)).sum(2)>60).sum(0)
ox=max(range(p),key=lambda o:d[o::p].sum()); ox=(ox+1)%p
d=(np.abs(np.diff(a,axis=0)).sum(2)>60).sum(1)
oy=max(range(p),key=lambda o:d[o::p].sum()); oy=(oy+1)%p
print('offset',ox,oy)
H=(a.shape[0]-oy)//p; W=(a.shape[1]-ox)//p
o=np.zeros((H,W,3),np.uint8)
for y in range(H):
  for x in range(W):
    b=a[oy+y*p+p//4:oy+y*p+3*p//4, ox+x*p+p//4:ox+x*p+3*p//4].reshape(-1,3)
    o[y,x]=np.median(b,0)
Image.fromarray(o).save(out); print(W,H)
