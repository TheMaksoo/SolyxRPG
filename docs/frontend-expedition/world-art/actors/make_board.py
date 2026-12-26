"""Lay out unaltered actual Blender renders as art-review contact sheets.
Requires Pillow; font files may be overridden on other computers.
"""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import argparse, json, os
R=Path(__file__).parent
a=argparse.ArgumentParser();a.add_argument('--renders',type=Path,required=True);a.add_argument('--output',type=Path,required=True);opts=a.parse_args()
opts.output.mkdir(parents=True,exist_ok=True)
manifest=json.loads((R/'manifest.json').read_text())
bold=os.environ.get('SOLYX_BOLD_FONT','/usr/share/fonts/truetype/artifacts/space-grotesk/SpaceGrotesk_700Bold.ttf')
normal=os.environ.get('SOLYX_REGULAR_FONT','/usr/share/fonts/truetype/artifacts/space-grotesk/SpaceGrotesk_400Regular.ttf')
def font(s,b=False):return ImageFont.truetype(bold if b else normal,s)
def board(records,name,sub,out,columns=4):
    cardw,cardh=438,446;gap=18;pad=40;header=155
    rows=(len(records)+columns-1)//columns
    w=pad*2+columns*cardw+(columns-1)*gap;h=header+rows*cardh+(rows-1)*gap+56
    im=Image.new('RGB',(w,h),'#121416');d=ImageDraw.Draw(im)
    d.rectangle((pad,37,pad+7,107),fill='#e8482f')
    d.text((pad+25,31),'SOLYX RPG',font=font(23,True),fill='#f26245')
    d.text((pad+25,55),name,font=font(47,True),fill='#f4f2e9')
    d.text((pad+26,113),sub,font=font(21),fill='#aeb8b6')
    d.text((w-pad,43),'ACTOR WORKSHOP / 01',font=font(20,True),fill='#aeb8b6',anchor='ra')
    for i,m in enumerate(records):
        x=pad+(i%columns)*(cardw+gap);y=header+(i//columns)*(cardh+gap)
        d.rounded_rectangle((x,y,x+cardw,y+cardh),radius=11,fill='#1d2224',outline='#344042',width=2)
        pic=Image.open(opts.renders/(m['key']+'.png')).convert('RGB').resize((cardw-4,350),Image.Resampling.LANCZOS)
        im.paste(pic,(x+2,y+2))
        d.text((x+15,y+363),m['name'],font=font(25,True),fill='#f3eee6')
        role=('Hero • proposed class art' if m['basis']=='class' else 'Tutorial' if m['basis']=='tutorial' else m['zone_key'].replace('_',' ').title()+(' • Boss' if m['basis']=='boss' else ''))
        level='' if m['seeder_min_level'] is None else '  /  L'+str(m['seeder_min_level'])
        d.text((x+15,y+396),role+level,font=font(16),fill='#c0cbc7')
        d.text((x+cardw-15,y+421),str(m['triangles'])+' tris',font=font(15),fill='#95a29f',anchor='ra')
    d.text((pad,h-33),'Actual source-exact Blender renders  •  original low-poly models  •  visual proposals, not live game state',font=font(18),fill='#aeb8b6',anchor='ls')
    im.save(opts.output/out,quality=91,subsampling=0)
all=manifest['models']
board(all,'The early-game cast','12 editable meshes · true 3D geometry · seeded names and levels','Solyx-Actor-Workshop.jpg')
board(all[:8],'Whispering Meadows','Hero, tutorial and starter-region enemy asset review','Solyx-Meadows-Actors.jpg')
board(all[8:],'Dark Forest','Four canonical forest foes — first-pass visual models','Solyx-Dark-Forest-Actors.jpg')
