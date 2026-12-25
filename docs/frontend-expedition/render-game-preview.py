"""Reproducible offline render from actual scene meshes + reference HUD.
Requires NumPy/Pillow; does not claim a browser screenshot."""
import json,math,numpy as np
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
p=Path(__file__).parent; data=json.loads((p/'render-v003-data.json').read_text())
W,H=1440,900
c=data['camera'];yaw=c['yaw'];pitch=c['pitch'];target=np.array(c['target'])
right=np.array([math.cos(yaw),0,-math.sin(yaw)]);front=np.array([math.sin(yaw)*math.cos(pitch),math.sin(pitch),math.cos(yaw)*math.cos(pitch)]);up=np.cross(front,right)
scale=H/(2*c['zoom'])
def project(points):
 q=points-target
 return np.column_stack(((q@right)*scale+W/2,-(q@up)*scale+H/2,q@front))
depth=np.full((H,W),-1e9);rgb=np.empty((H,W,3),dtype=np.uint8);rgb[:]=[11,11,12];Y,X=np.mgrid[:H,:W]
for mesh in data['meshes']:
 pts=np.array(mesh['position']).reshape(-1,3);co=np.array(mesh['color']).reshape(-1,4)[:,:3]/255
 # Match WebGL's gamma approximation.
 co=np.rint(255*co**(1/2.2)).astype('uint8')
 a=mesh['yaw'];x=pts[:,0].copy();z=pts[:,2].copy();pts[:,0]=x*math.cos(a)-z*math.sin(a);pts[:,2]=x*math.sin(a)+z*math.cos(a);pts+=mesh['translate']
 proj=project(pts)
 for tri in np.array(mesh['indices']).reshape(-1,3):
  aa,bb,cc=proj[tri];x0=max(0,int(np.floor(min(aa[0],bb[0],cc[0]))));x1=min(W,int(np.ceil(max(aa[0],bb[0],cc[0])))+1);y0=max(0,int(np.floor(min(aa[1],bb[1],cc[1]))));y1=min(H,int(np.ceil(max(aa[1],bb[1],cc[1])))+1)
  if x0>=x1 or y0>=y1:continue
  xx=X[y0:y1,x0:x1]+.5;yy=Y[y0:y1,x0:x1]+.5
  den=(bb[1]-cc[1])*(aa[0]-cc[0])+(cc[0]-bb[0])*(aa[1]-cc[1])
  if abs(den)<.00001:continue
  u=((bb[1]-cc[1])*(xx-cc[0])+(cc[0]-bb[0])*(yy-cc[1]))/den;v=((cc[1]-aa[1])*(xx-cc[0])+(aa[0]-cc[0])*(yy-cc[1]))/den;w=1-u-v
  zz=u*aa[2]+v*bb[2]+w*cc[2];d=depth[y0:y1,x0:x1];mask=(np.minimum(np.minimum(u,v),w)>=-1e-5)&(zz>d);d[mask]=zz[mask];rgb[y0:y1,x0:x1][mask]=co[tri[0]]
# Subtle edge shading approximates the CSS HUD vignette.
dist=((X-W/2)/(W/2))**2+((Y-H/2)/(H/2))**2
shade=1-np.minimum(.32,np.maximum(0,dist-.42)*.23)
rgb=np.rint(rgb*shade[:,:,None]).astype('uint8')
im=Image.fromarray(rgb).convert('RGBA');d=ImageDraw.Draw(im,'RGBA')
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def f(s,b=False):return ImageFont.truetype(bold if b else font,s)
def text(x,y,t,sz=14,col='#ededed',b=False,anchor=None):d.text((x,y),t,font=f(sz,b),fill=col,anchor=anchor)
def card(x,y,w,h,color=(18,18,20,241),outline=(255,255,255,42),r=8):d.rounded_rectangle((x,y,x+w,y+h),r,fill=color,outline=outline,width=1)
def bar(x,y,w,h,color,ratio=1):d.rounded_rectangle((x,y,x+w,y+h),3,fill='#0b0b0c');d.rounded_rectangle((x,y,x+w*ratio,y+h),3,fill=color)
logo_path=p/'../../public/images/solyx-logo.png'
if not logo_path.exists():logo_path=p/'original-solyx-logo.png'
logo=Image.open(logo_path).convert('RGBA');logo.thumbnail((66,52));im.alpha_composite(logo,(25,22));d=ImageDraw.Draw(im,'RGBA')
text(95,35,'SOLYX RPG',17,b=True);text(95,58,'EXPEDITION · LOCAL PREVIEW',11,'#b7b7b7');text(W//2,24,'WHISPERING MEADOWS · SAFE',12,'#ff8163',True,'mt');text(W//2,48,'Whispering Meadows',30,'#fff',True,'mt');card(W//2-65,90,130,27);text(W//2,102,'3D / ISOMETRIC',11,'#d4d4d4',False,'mm')
card(W-285,30,255,90);text(W-270,44,'FIRST EXPEDITION',12,'#ff8163',True);text(W-44,44,'0 / 5',12,'#ededed',True,'rt');text(W-270,69,'Clear the meadow trail',15);bar(W-270,98,225,5,'#e8482f',0.0)
for kind,position,dy,label,hp,color in [('hero',data['actors']['hero'],1.9,'Warden · Lv 6','150 / 150','#4ade80'),('enemy',data['actors']['enemy'],1.4,'Meadow Rat','32 / 32','#e8482f')]:
 point=np.array(position);point[1]+=dy;sx,sy,_=project(np.array([point]))[0];card(sx-64,sy-59,128,53,r=5);text(sx,sy-48,label,12,'#ededed',True,'mt');bar(sx-51,sy-29,102,5,color);text(sx,sy-17,hp,10,'#ddd',False,'mt')
gate=project(np.array([[4.05,.9,-4.05]]))[0];card(gate[0]-74,gate[1]-31,148,26,r=4);text(gate[0],gate[1]-19,'Dark Forest · Lv 15',11,'#ffdb72',True,'mm')
card(25,H-250,270,91);text(39,H-236,'COMBAT',12,'#ff8163',True);text(39,H-212,'Ready.',13);text(39,H-191,'Walk the trail to enter range.',12,'#b9b9b9')
card(W//2-243,H-174,486,36);text(W//2,H-156,'Walk the trail. Select an action to resolve one combat turn.',14,'#ededed',False,'mm')
text(W-270,H-252,'CAMERA',11,'#d4d4d4',True)
for i,s in enumerate(['↶','↷','+','−','⌂']):
 card(W-270+i*48,H-231,43,43);text(W-249+i*48,H-210,s,20,'#ededed',True,'mm')
text(W-270,H-175,'TRAIL MOVEMENT',11,'#d4d4d4',True)
for i,s in enumerate(['◀','▶']):
 card(W-270+i*48,H-154,43,43);text(W-249+i*48,H-133,s,20,'#ededed',True,'mm')
card(25,H-121,218,77);d.ellipse((39,H-107,91,H-55),fill='#252529',outline='#e8482f',width=3);text(65,H-81,'06',21,'#fff',True,'mm');text(104,H-108,'WARDEN',13,'#fff',True);text(104,H-90,'DEMO CHARACTER',10,'#b5b5b5');bar(104,H-72,119,7,'#4ade80');text(104,H-62,'150 / 150 HP',10,'#b5b5b5')
labels=['Attack','Heavy strike','Auto off','Camp'];icons=['⚔','ϟ','↻','△'];start=W//2-191;card(start,H-133,382,89)
for i,(label,icon) in enumerate(zip(labels,icons)):
 x=start+8+i*92;card(x,H-126,85,75,color='#e8482f' if i==0 else '#151517',r=6);text(x+8,H-120,str(i+1),11,'#f0f0f0');text(x+42,H-101,icon,25,'#fff',True,'mm');text(x+42,H-66,label,12,'#fff',True,'mm')
card(W-260,H-118,235,74)
for x,v,l in [(W-226,'0','GOLD'),(W-164,'0','XP')]:text(x,H-99,v,20,'#ededed',True,'mt');text(x,H-67,l,10,'#b5b5b5',False,'mt')
card(W-112,H-103,68,44,color='#251814',outline='#e8482f');text(W-78,H-82,'Map',14,'#ededed',True,'mm')
text(W//2,H-17,'OFFLINE VISUAL CHECK · actual 3D mesh projection and reference HUD · not a browser screenshot',11,'#c1c1c4',False,'mb')
im.convert('RGB').save(p/'solyx-rpg-game-v003.png',quality=95)
