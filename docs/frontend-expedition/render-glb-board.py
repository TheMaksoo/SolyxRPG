"""Offline QA render of GLB scene data. Needs Pillow and Numpy only.
Not a browser screenshot or a live gameplay render."""
from pathlib import Path
import json,struct,math,numpy as np
from PIL import Image,ImageDraw,ImageFont
p=Path(__file__).parent;b=(p/'solyx-regions.glb').read_bytes();n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);base=28+n
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def f(s):return ImageFont.truetype(font,s)
def accessor(i,typ,shape):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];return np.frombuffer(b,dtype=typ,count=a['count']*(1 if a['type']=='SCALAR' else shape),offset=base+v['byteOffset']).reshape(-1,shape)
def render(scene,w,h,yaw,pitch):
 prim=g['meshes'][g['nodes'][scene['nodes'][0]]['mesh']]['primitives'][0]
 points=accessor(prim['attributes']['POSITION'],'<f4',3)
 col=accessor(prim['attributes']['COLOR_0'],'u1',4)[:,:3].astype(float)/255
 col=np.rint(255*np.where(col<=.0031308,12.92*col,1.055*np.maximum(col,0)**(1/2.4)-.055)).astype(np.uint8)
 tris=accessor(prim['indices'],'<u2',3)
 yaw=math.radians(yaw);pitch=math.radians(pitch)
 right=np.array([math.cos(yaw),0,-math.sin(yaw)])
 forward=np.array([math.sin(yaw)*math.cos(pitch),math.sin(pitch),math.cos(yaw)*math.cos(pitch)])
 up=np.cross(forward,right)
 proj=np.column_stack((points@right,points@up,points@forward))
 lo=proj[:,:2].min(axis=0);hi=proj[:,:2].max(axis=0);scale=min((w-30)/(hi[0]-lo[0]),(h-22)/(hi[1]-lo[1]));mid=(lo+hi)/2
 proj[:,0]=(proj[:,0]-mid[0])*scale+w/2;proj[:,1]=-(proj[:,1]-mid[1])*scale+h/2
 # z-buffer rendering of the actual GLB triangles
 yy,xx=np.mgrid[0:h,0:w];radius=((xx-w/2)/(w*.64))**2+((yy-h*.56)/(h*.85))**2
 blend=np.maximum(0,1-radius);bg=np.empty((h,w,3),np.uint8)
 for k,(a,c) in enumerate(zip([13,20,23],[36,54,50])):bg[:,:,k]=np.rint(a+blend*(c-a)).astype(np.uint8)
 depth=np.full((h,w),-1e9)
 for tri in tris:
  a,bb,c=proj[tri];x0=max(0,int(np.floor(min(a[0],bb[0],c[0]))));x1=min(w,int(np.ceil(max(a[0],bb[0],c[0])))+1)
  y0=max(0,int(np.floor(min(a[1],bb[1],c[1]))));y1=min(h,int(np.ceil(max(a[1],bb[1],c[1])))+1)
  if x0>=x1 or y0>=y1:continue
  X,Y=xx[y0:y1,x0:x1]+.5,yy[y0:y1,x0:x1]+.5
  den=(bb[1]-c[1])*(a[0]-c[0])+(c[0]-bb[0])*(a[1]-c[1])
  if abs(den)<1e-9:continue
  u=((bb[1]-c[1])*(X-c[0])+(c[0]-bb[0])*(Y-c[1]))/den
  v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/den;ww=1-u-v
  z=u*a[2]+v*bb[2]+ww*c[2]
  d=depth[y0:y1,x0:x1];mask=(np.minimum(np.minimum(u,v),ww)>=-1e-5)&(z>d);d[mask]=z[mask];bg[y0:y1,x0:x1][mask]=col[tri[0]]
 return Image.fromarray(bg)
W,H=1600,1280
im=Image.new('RGB',(W,H),'#0d1214');d=ImageDraw.Draw(im)
d.text((38,34),'SOLYX / EXPEDITION V002',font=f(18),fill='#d9bc83')
d.text((38,67),'World atlas · true 3D terrain studies',font=f(38),fill='#eef1ed')
d.text((38,119),'11 named glTF scenes • canonical zone catalog • original illustrative geometry',font=f(17),fill='#a2afb0')
for i,s in enumerate(g['scenes']):
 row,col=divmod(i,4);x=38+col*387;y=169+row*345;w=365;h=317
 d.rounded_rectangle((x,y,x+w,y+h),radius=13,fill='#141c1f',outline='#35454a',width=2)
 a=render(s,2*(w-20),448,45 if i%2==0 else 132,33).resize((w-20,224),Image.Resampling.LANCZOS);back=render(s,190,130,220,52).resize((95,65),Image.Resampling.LANCZOS)
 im.paste(a,(x+10,y+12));im.paste(back,(x+w-112,y+156))
 d=ImageDraw.Draw(im);d.text((x+17,y+248),s['name'],font=f(18),fill='#eef1ed')
 d.text((x+17,y+283),'LV '+str(s['extras']['minLevel'])+'  /  '+s['extras']['danger'].upper(),font=f(14),fill='#d9bc83')
d.text((38,1225),'Offline orthographic renders from the GLB mesh data, not the previous SVG and not a live game screenshot.',font=f(15),fill='#a2afb0')
im.save(p/'solyx-rpg-3d-board-v002.png')
