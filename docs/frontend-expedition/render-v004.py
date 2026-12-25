"""Offline visual QA render from the exact transformed Blender world + actual
frontend actor meshes, using the V004 orthographic camera and colour math.
Pillow/NumPy only. Not an actual browser/GPU gameplay capture."""
from pathlib import Path
import json,math,numpy as np
from PIL import Image,ImageDraw,ImageFont
p=Path(__file__).parent;data=json.loads((p/'render-v004-data.json').read_text())
W,H=1440,900
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def f(s,b=False):return ImageFont.truetype(bold if b else font,s)
def render(which):
 frame=data[which];camera=frame['camera'];a=camera['yaw'];b=camera['pitch'];t=np.array(camera['target']);scale=H/(camera['zoom']*2)
 right=np.array([math.cos(a),0,-math.sin(a)]);forward=np.array([math.sin(a)*math.cos(b),math.sin(b),math.cos(a)*math.cos(b)]);up=np.array([-math.sin(a)*math.sin(b),math.cos(b),-math.cos(a)*math.sin(b)])
 def project(points):
  q=points-t
  return np.column_stack(((q@right)*scale+W/2,-(q@up)*scale+H/2,q@forward))
 depth=np.full((H,W),-1e9);rgb=np.empty((H,W,3),np.float32);rgb[:]=[.009,.010,.009];Y,X=np.mgrid[:H,:W]
 for mesh in data['world']+frame['actors']:
  pts=np.array(mesh['position'],dtype=np.float32).reshape(-1,3);col=np.array(mesh['color'],dtype=np.float32).reshape(-1,4)[:,:3]/255;theta=mesh['yaw'];x=pts[:,0].copy();z=pts[:,2].copy();pts[:,0]=x*math.cos(theta)-z*math.sin(theta);pts[:,2]=x*math.sin(theta)+z*math.cos(theta);pts+=mesh['translate'];proj=project(pts)
  for tri in np.array(mesh['indices']).reshape(-1,3):
   aa,bb,cc=proj[tri];x0=max(0,int(np.floor(min(aa[0],bb[0],cc[0]))));x1=min(W,int(np.ceil(max(aa[0],bb[0],cc[0])))+1);y0=max(0,int(np.floor(min(aa[1],bb[1],cc[1]))));y1=min(H,int(np.ceil(max(aa[1],bb[1],cc[1])))+1)
   if x0>=x1 or y0>=y1:continue
   xx=X[y0:y1,x0:x1]+.5;yy=Y[y0:y1,x0:x1]+.5
   den=(bb[1]-cc[1])*(aa[0]-cc[0])+(cc[0]-bb[0])*(aa[1]-cc[1])
   if abs(den)<1e-8:continue
   u=((bb[1]-cc[1])*(xx-cc[0])+(cc[0]-bb[0])*(yy-cc[1]))/den
   v=((cc[1]-aa[1])*(xx-cc[0])+(aa[0]-cc[0])*(yy-cc[1]))/den;w=1-u-v
   zz=u*aa[2]+v*bb[2]+w*cc[2];d=depth[y0:y1,x0:x1];mask=(np.minimum(np.minimum(u,v),w)>=-1e-5)&(zz>d)
   if not np.any(mask):continue
   d[mask]=zz[mask];rgb[y0:y1,x0:x1][mask]=u[mask,None]*col[tri[0]]+v[mask,None]*col[tri[1]]+w[mask,None]*col[tri[2]]
 srgb=np.where(rgb<.0031308,rgb*12.92,1.055*np.maximum(rgb,0)**(1/2.4)-.055)
 dist=((X-W/2)/(W/2))**2+((Y-H/2)/(H/2))**2;shade=1-np.minimum(.35,np.maximum(0,dist-.40)*.27)
 im=Image.fromarray(np.rint(np.clip(srgb*shade[:,:,None]*255,0,255)).astype('uint8')).convert('RGBA');d=ImageDraw.Draw(im,'RGBA')
 def text(x,y,t,sz=14,col='#ededed',b=False,anchor=None):d.text((x,y),t,font=f(sz,b),fill=col,anchor=anchor)
 def card(x,y,w,h,color=(18,18,20,242),outline=(255,255,255,45),r=8):d.rounded_rectangle((x,y,x+w,y+h),r,fill=color,outline=outline,width=1)
 def bar(x,y,w,h,color,ratio=1):d.rounded_rectangle((x,y,x+w,y+h),3,fill='#0b0b0c');d.rounded_rectangle((x,y,x+w*ratio,y+h),3,fill=color)
 logo_path=p/'../../public/images/solyx-logo.png'
 if not logo_path.exists():logo_path=p/'original-solyx-logo.png'
 logo=Image.open(logo_path).convert('RGBA');logo.thumbnail((66,52));im.alpha_composite(logo,(25,22));d=ImageDraw.Draw(im,'RGBA')
 text(94,34,'SOLYX RPG',17,b=True);text(94,58,'EXPEDITION · LOCAL PREVIEW',11,'#b7b7b7')
 text(W//2,24,'WHISPERING MEADOWS · SAFE',12,'#ff8163',True,'mt');text(W//2,48,'Whispering Meadows',30,'#fff',True,'mt');card(W//2-104,90,208,27);text(W//2,103,'3D / APPROVED BLENDER MAP',11,'#d4d4d4',False,'mm')
 card(W-285,30,255,90);text(W-270,44,'FIRST EXPEDITION',12,'#ff8163',True);text(W-44,44,'0 / 5',12,'#ededed',True,'rt');text(W-270,69,'Clear the meadow trail',15);bar(W-270,98,225,5,'#e8482f',0)
 for kind,pos,dy,label,hp,color in [('hero',frame['hero'],2,'Warden · Lv 6','150 / 150','#4ade80')]+([('enemy',frame['enemy'],1.55,'Meadow Rat','32 / 32','#e8482f')] if 'enemy'in frame else []):
  point=np.array(pos);point[1]+=dy;sx,sy,_=project(np.array([point]))[0];card(sx-64,sy-59,128,53,r=5);text(sx,sy-48,label,12,'#ededed',True,'mt');bar(sx-51,sy-29,102,5,color);text(sx,sy-17,hp,10,'#ddd',False,'mt')
 if which=='bridge':
  pos=np.array(frame['crossing']);pos[1]+=1;sx,sy,_=project(np.array([pos]))[0]
  # Keep the bridge label separate from the hero nameplate.
  card(sx+42,sy-34,140,27,r=5);text(sx+112,sy-20,'Brook crossing',12,'#b7e1ff',True,'mm')
 card(25,H-250,270,91);text(39,H-236,'COMBAT',12,'#ff8163',True);text(39,H-212,'Ready.' if which=='play' else 'Bridge deck reached.',13);text(39,H-191,'Actual terrain heights sampled.',12,'#b9b9b9')
 card(W//2-243,H-174,486,36);text(W//2,H-156,'Click a validated trail point or choose a waypoint.' if which=='play' else 'Actual oak bridge deck · validated route.',14,'#ededed',False,'mm')
 card(W-298,H-287,273,175);text(W-284,H-273,'CAMERA',11,'#d4d4d4',True)
 for i,s in enumerate(['↶','↷','+','−','⌂','◎']):
  card(W-284+i*43,H-253,40,40);text(W-264+i*43,H-233,s,18,'#ededed',True,'mm')
 text(W-284,H-204,'TRAIL MOVEMENT',10,'#d4d4d4',True)
 for i,s in enumerate(['◀','▶']):
  card(W-284+i*44,H-188,40,34);text(W-264+i*44,H-170,s,17,'#ededed',True,'mm')
 for i,s in enumerate(['Spawn','Bridge','Gate']):
  card(W-284+i*83,H-149,77,31);text(W-245+i*83,H-133,s,12,'#ddd',True,'mm')
 card(25,H-121,218,77);d.ellipse((39,H-107,91,H-55),fill='#252529',outline='#e8482f',width=3);text(65,H-81,'06',21,'#fff',True,'mm');text(104,H-108,'WARDEN',13,'#fff',True);text(104,H-90,'DEMO CHARACTER',10,'#b5b5b5');bar(104,H-72,119,7,'#4ade80');text(104,H-62,'150 / 150 HP',10,'#b5b5b5')
 labels=['Attack','Heavy strike','Auto off','Camp'];icons=['⚔','ϟ','↻','△'];start=W//2-191;card(start,H-133,382,89)
 for i,(label,icon) in enumerate(zip(labels,icons)):
  x=start+8+i*92;card(x,H-126,85,75,color='#e8482f' if i==0 else '#151517',r=6);text(x+8,H-120,str(i+1),11,'#f0f0f0');text(x+42,H-101,icon,25,'#fff',True,'mm');text(x+42,H-66,label,12,'#fff',True,'mm')
 card(W-260,H-118,235,74)
 for x,v,l in [(W-226,'0','GOLD'),(W-164,'0','XP')]:text(x,H-99,v,20,'#ededed',True,'mt');text(x,H-67,l,10,'#b5b5b5',False,'mt')
 card(W-112,H-103,68,44,color='#251814',outline='#e8482f');text(W-78,H-82,'Map',14,'#ededed',True,'mm')
 text(W//2,H-17,'OFFLINE VISUAL CHECK · exact Blender meshes and reference HUD · not a browser screenshot',11,'#c1c1c4',False,'mb')
 return im.convert('RGB')
for which in ['play','bridge']:render(which).save(p/('solyx-meadow-v004-'+which+'.png'))
