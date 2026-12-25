import sys; from PIL import Image; import numpy as np
from collections import deque
a=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(int)
h,w,_=a.shape
bg=np.median(np.concatenate([a[:3].reshape(-1,3),a[-3:].reshape(-1,3),a[:,:3].reshape(-1,3),a[:,-3:].reshape(-1,3)]),0)
dist=np.abs(a-bg).sum(2)
m=np.zeros((h,w),bool); q=deque()
for y in range(h):
  for x in (0,w-1): q.append((y,x)); m[y,x]=True
for x in range(w):
  for y in (0,h-1): q.append((y,x)); m[y,x]=True
while q:
  y,x=q.popleft()
  for yy,xx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
    if 0<=yy<h and 0<=xx<w and not m[yy,xx] and dist[yy,xx]<int(sys.argv[3]):
      m[yy,xx]=True; q.append((yy,xx))
out=np.zeros((h,w,4),np.uint8); out[...,:3]=a; out[...,3]=np.where(m,0,255)
im=Image.fromarray(out); bb=im.getbbox(); print(bb); im=im.crop(bb); im.save(sys.argv[2])
