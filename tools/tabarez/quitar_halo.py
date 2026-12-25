import sys; from PIL import Image; import numpy as np
im=np.array(Image.open(sys.argv[1]).convert('RGBA')).astype(int)
bg=np.array([140,135,130]); T=int(sys.argv[3])
for it in range(3):
  a=im[...,3]>0
  edge=np.zeros_like(a)
  p=np.pad(~a,1,constant_values=True)
  edge=a&(p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:])
  rgb=im[...,:3]; sat=rgb.max(2)-rgb.min(2)
  kill=edge&(np.abs(rgb-bg).sum(2)<T)&(sat<30)
  print(it,kill.sum()); im[kill,3]=0
Image.fromarray(im.astype(np.uint8)).save(sys.argv[2])
