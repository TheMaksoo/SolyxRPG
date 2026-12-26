"""Original rigid low-poly Solyx actors. GLB 2.0, Y-up, +Z forward.
No external assets, no gameplay data. Run with Python 3 (stdlib only).
"""
from pathlib import Path
import math, json, struct, hashlib, gzip, argparse

PALETTE = {
    'iron':'#8c9795','iron_light':'#c6c7b5','iron_dark':'#3e4b4d',
    'charcoal':'#272f36','cloth':'#542e32','ember':'#df4933','brass':'#c2a15d',
    'hide':'#5d4034','hide_light':'#a87956','bone':'#e6d9ac','skin':'#b78768',
    'black':'#24221f','eye':'#151d1d','glint':'#e8e4c9','tan':'#aa8669',
    'cream':'#d9c8a9','pink':'#c28783','rat':'#88725b','rat_dark':'#554638',
    'green':'#69a843','green_dark':'#38622f','green_light':'#b2d480',
    'water':'#479eac','water_dark':'#266472','water_light':'#aee8dd',
    'fox':'#a86131','fox_dark':'#6a402b','fox_cream':'#dfbc83',
    'wolf':'#48515a','wolf_light':'#78848b','wolf_dark':'#2e373e',
    'spider':'#3b3339','spider_light':'#685053','spider_venom':'#a67042',
    'spirit':'#456979','spirit_light':'#8bd3d9','spirit_dark':'#243840'
}
def linear(x):
    v=int(x,16)/255
    return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def color(key):
    h=PALETTE[key].lstrip('#')
    return [linear(h[i:i+2]) for i in (0,2,4)]+[1.]
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def mul(a,k):return tuple(x*k for x in a)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def norm(a):
    d=math.sqrt(dot(a,a))
    return mul(a,1/d) if d>1e-10 else (0,1,0)
def mean(v):return tuple(sum(p[i] for p in v)/len(v) for i in range(3))

class Model:
    def __init__(self,key):
        self.key=key;self.groups={};self.pivot('body',(0,0,0))
    def pivot(self,name,at):
        if name not in self.groups:self.groups[name]={'pivot':at,'triangles':{}}
        return name
    def shape(self,verts,faces,mat,group='body',center=None):
        center=center or mean(verts)
        for f in faces:
            for i in range(1,len(f)-1):
                a,b,c=(verts[j] for j in (f[0],f[i],f[i+1]))
                n=cross(sub(b,a),sub(c,a))
                if dot(n,n)<1e-12:continue
                if dot(n,sub(mean((a,b,c)),center))<0:b,c=c,b;n=mul(n,-1)
                self.groups[group]['triangles'].setdefault(mat,[]).append((a,b,c,norm(n)))
    def poly(self,c,s,mat,g='body',n=8,rings=3,tilt=0):
        """Faceted ellipsoid, fan poles, polygon rings. tilt rotates local x/y."""
        cx,cy,cz=c; rx,ry,rz=s; v=[(0,-ry,0)]
        for j in range(1,rings+1):
            t=-math.pi/2+j*math.pi/(rings+1)
            for i in range(n):
                a=math.tau*i/n+(j%2)*math.pi/n
                v.append((rx*math.cos(t)*math.cos(a),ry*math.sin(t),rz*math.cos(t)*math.sin(a)))
        v.append((0,ry,0));top=len(v)-1
        fs=[]
        for i in range(n):
            ni=(i+1)%n;fs.append((0,1+i,1+ni));fs.append((top,1+(rings-1)*n+i,1+(rings-1)*n+ni))
        for j in range(rings-1):
            lo=1+j*n;hi=lo+n
            for i in range(n):
                ni=(i+1)%n;fs.extend([(lo+i,hi+i,hi+ni),(lo+i,hi+ni,lo+ni)])
        ct,st=math.cos(tilt),math.sin(tilt)
        verts=[(cx+x*ct-y*st,cy+x*st+y*ct,cz+z) for x,y,z in v]
        self.shape(verts,fs,mat,g,c)
    def rod(self,a,b,r1,r2,mat,g='body',n=6,flatten=1):
        """Oriented tapered polygon tube, closed ends."""
        axis=norm(sub(b,a));ref=(0,1,0) if abs(axis[1])<.9 else (0,0,1)
        u=norm(cross(axis,ref));v=cross(axis,u)
        verts=[]
        for p,r in ((a,r1),(b,r2)):
            for i in range(n):
                th=math.tau*i/n
                verts.append(add(p,add(mul(u,r*math.cos(th)),mul(v,r*math.sin(th)*flatten))))
        faces=[tuple(range(n)),tuple(range(n,2*n))]
        for i in range(n):
            j=(i+1)%n;faces.append((i,j,n+j,n+i))
        self.shape(verts,faces,mat,g,mean((a,b)))
    def box(self,c,s,mat,g='body',yaw=0):
        """Beveled silhouette box via 8-corner polygon footprint."""
        x,y,z=c;w,h,d=(t/2 for t in s);b=min(w,d)*.22
        footprint=[(-w+b,-d),(w-b,-d),(w,-d+b),(w,d-b),(w-b,d),(-w+b,d),(-w,d-b),(-w,-d+b)]
        co,si=math.cos(yaw),math.sin(yaw)
        vs=[(x+u*co+v*si,y+yy,z-u*si+v*co) for yy in (-h,h) for u,v in footprint]
        fs=[tuple(range(8)),tuple(range(8,16))]
        fs += [(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)]
        self.shape(vs,fs,mat,g,c)
    def plate(self,coords,z,thick,mat,g='body'):
        """Extruded convex XY profile (shield, blade, ears)."""
        n=len(coords);verts=[(x,y,z+d) for d in (-thick/2,thick/2) for x,y in coords]
        fs=[tuple(range(n)),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        self.shape(verts,fs,mat,g)
    def eyes(self,x,y,z,mat='eye',g='head',size=.052):
        for s in (-1,1):
            self.poly((s*x,y,z),(size,size*.65,size*.55),mat,g,6,2)
            self.poly((s*x-.011,y+.013,z+size*.35),(size*.28,size*.25,size*.2),'glint',g,5,1)
    def export(self,out):
        bin=bytearray();views=[];accessors=[];materials=[];matids={};meshes=[];nodes=[{'name':self.key,'children':[]}]
        def acc(data,fmt,itemtype,ct,count,mins=None,maxs=None,target=None):
            while len(bin)%4:bin.append(0)
            off=len(bin);bin.extend(struct.pack('<'+fmt*len(data),*data));view={'buffer':0,'byteOffset':off,'byteLength':len(bin)-off}
            if target:view['target']=target
            views.append(view);a={'bufferView':len(views)-1,'componentType':ct,'count':count,'type':itemtype}
            if mins is not None:a['min']=mins;a['max']=maxs
            accessors.append(a);return len(accessors)-1
        def mid(k):
            if k not in matids:
                matids[k]=len(materials);materials.append({'name':k,'pbrMetallicRoughness':{'baseColorFactor':color(k),'roughnessFactor':.89,'metallicFactor':0}})
            return matids[k]
        ground=min(p[1] for g in self.groups.values() for tri in g['triangles'].values() for a,b,c,n in tri for p in (a,b,c))
        lift=-ground
        tri_count=0;primitive_count=0;bounds=[[float('inf')]*3,[float('-inf')]*3]
        for group,d in self.groups.items():
            primitives=[];pivot=d['pivot']
            for mat,ts in d['triangles'].items():
                pos=[];normal=[]
                for a,b,c,n in ts:
                    for p in (a,b,c):
                        for i,q in enumerate(p):
                            q+=lift if i==1 else 0
                            bounds[0][i]=min(bounds[0][i],q);bounds[1][i]=max(bounds[1][i],q)
                        pos.extend(sub(p,pivot));normal.extend(n)
                count=len(pos)//3
                if count>65535:raise ValueError('primitive budget')
                mins=[min(pos[i::3]) for i in range(3)];maxs=[max(pos[i::3]) for i in range(3)]
                pa=acc(pos,'f','VEC3',5126,count,mins,maxs,34962)
                na=acc(normal,'f','VEC3',5126,count,target=34962)
                ia=acc(list(range(count)),'H','SCALAR',5123,count,[0],[count-1],34963)
                primitives.append({'attributes':{'POSITION':pa,'NORMAL':na},'indices':ia,'material':mid(mat),'mode':4})
                tri_count+=len(ts);primitive_count+=1
            if primitives:
                meshes.append({'name':self.key+'/'+group,'primitives':primitives})
                nodes.append({'name':group,'translation':[pivot[0],pivot[1]+lift,pivot[2]],'mesh':len(meshes)-1})
                nodes[0]['children'].append(len(nodes)-1)
        while len(bin)%4:bin.append(0)
        js={'asset':{'version':'2.0','generator':'Solyx Actor Workshop 1.0'},'scene':0,'scenes':[{'nodes':[0]}],
            'nodes':nodes,'meshes':meshes,'materials':materials,'buffers':[{'byteLength':len(bin)}],'bufferViews':views,'accessors':accessors}
        raw=json.dumps(js,separators=(',',':'),allow_nan=False).encode()
        raw+=b' '*(-len(raw)%4)
        blob=struct.pack('<4sII',b'glTF',2,12+8+len(raw)+8+len(bin))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(bin),b'BIN\0')+bin
        (out/(self.key+'.glb.gz')).write_bytes(gzip.compress(blob,compresslevel=9,mtime=0))
        return {'key':self.key,'file':self.key+'.glb.gz','glb_bytes':len(blob),'gzip_bytes':(out/(self.key+'.glb.gz')).stat().st_size,
                'glb_sha256':hashlib.sha256(blob).hexdigest(),'gzip_sha256':hashlib.sha256((out/(self.key+'.glb.gz')).read_bytes()).hexdigest(),
                'triangles':tri_count,'primitives':primitive_count,'rigid_pivots':list(self.groups),
                'bounds':[[round(q,4) for q in p]for p in bounds]}

def humanoid(key,role):
    m=Model(key);knight=role in ('warrior','knight');bandit=role=='bandit'
    armor='iron' if role=='warrior' else 'iron_dark' if knight else 'hide'
    trim='brass' if knight else 'hide_light';accent='ember' if role=='warrior' else 'cloth'
    for s,k in ((-1,'left'),(1,'right')):
        g=m.pivot('leg_'+k,(s*.17,.8,0))
        m.box((s*.17,.13,.07),(.26,.26,.42),'charcoal',g)
        m.rod((s*.17,.23,0),(s*.18,.55,-.03),.12,.14,armor,g,6)
        m.rod((s*.18,.55,-.03),(s*.17,.83,0),.15,.16,'charcoal',g,6)
        m.box((s*.18,.54,.11),(.26,.18,.12),armor,g)
    m.poly((0,.93,0),(.39,.21,.23),'charcoal',n=8,rings=2)
    m.poly((0,1.21,0),(.40,.39,.255),armor,n=8,rings=3)
    m.box((0,.94,.18),(.66,.13,.14),trim)
    m.box((0,.94,.275),(.19,.15,.06),'brass')
    m.plate([(-.19,1.36),(.19,1.36),(.13,1.05),(-.13,1.05)],.25,.04,accent)
    # Back cloak hangs behind armor; visible split and ember silhouette.
    m.plate([(-.38,1.47),(.38,1.47),(.47,.37),(.03,.46),(-.44,.36)],-.23,.06,accent)
    for s,k in ((-1,'left'),(1,'right')):
        g=m.pivot('arm_'+k,(s*.39,1.41,0))
        m.poly((s*.43,1.43,0),(.27,.20,.25),armor,g,n=7,rings=2)
        m.rod((s*.43,1.38,0),(s*.52,1.08,.015),.15,.12,'charcoal',g)
        m.rod((s*.52,1.08,.015),(s*.54,.90,.10),.12,.145,armor,g)
        m.poly((s*.54,.86,.12),(.115,.12,.105),'hide',g,n=6,rings=2)
    g=m.pivot('head',(0,1.55,0))
    m.poly((0,1.75,0),(.29,.29,.26),armor if knight else 'charcoal',g,8,3)
    if knight:
        m.box((0,1.76,.216),(.44,.12,.11),'charcoal',g)
        m.box((0,1.73,.278),(.36,.035,.01),'eye',g)
        m.box((0,1.65,.23),(.22,.11,.08),armor,g)
        m.rod((0,1.96,0),(0,2.09,0),.08,.04,accent,g,5)
    else:
        m.poly((0,1.73,.195),(.19,.19,.085),'skin',g,7,2)
        m.box((0,1.66,.25),(.38,.15,.075),'cloth',g);m.eyes(.075,1.79,.261,'eye',g,.038)
    g=m.pivot('weapon',( .54,.86,.12))
    m.rod((.54,.73,.12),(.54,1.09,.12),.065,.065,'hide',g)
    m.box((.54,1.07,.12),(.37,.08,.105),trim,g)
    h=1.89 if knight else 1.49
    m.plate([(.46,1.11),(.62,1.11),(.62,h-.13),(.54,h),(.46,h-.13)],.12,.07,'iron_light',g)
    m.plate([(.52,1.13),(.56,1.13),(.56,h-.18),(.54,h-.07),(.52,h-.18)],.163,.015,'iron_dark',g)
    if knight:
        g=m.pivot('shield',(-.54,.94,.12))
        m.plate([(-.84,1.34),(-.27,1.34),(-.29,.87),(-.55,.62),(-.81,.87)],.24,.13,trim,g)
        m.plate([(-.77,1.26),(-.34,1.26),(-.36,.91),(-.55,.73),(-.74,.91)],.33,.06,accent,g)
        m.plate([(-.57,1.19),(-.46,1.08),(-.55,.93),(-.64,1.08)],.37,.04,'iron_light',g)
    return m

def quadruped(key,variant):
    m=Model(key)
    rabbit=variant=='hare';rat=variant=='rat';boar=variant=='boar';fox=variant=='fox';wolf=variant=='wolf'
    if rabbit:fur,bell,shade='tan','cream','hide_light'
    elif rat:fur,bell,shade='rat','cream','rat_dark'
    elif boar:fur,bell,shade='hide','hide_light','black'
    elif fox:fur,bell,shade='fox','fox_cream','fox_dark'
    else:fur,bell,shade='wolf','wolf_light','wolf_dark'
    large=fox or wolf or boar
    wh=.52 if boar else .48 if wolf else .38 if fox else .33
    hip=.96 if wolf else .83 if fox else .86 if large else .48;ln=.80 if wolf else .70 if fox else .74 if large else .53
    m.poly((0,hip,-.12),(wh,.48 if large else .36,ln),fur,n=10,rings=3)
    m.poly((0,hip-.16,-.02),(wh*.83,.24 if large else .2,ln*.78),bell,n=8,rings=2)
    m.poly((0,hip+.2,-.18),(wh*.83,.22,ln*.78),shade,n=8,rings=2)
    for s,k in ((-1,'left'),(1,'right')):
        for front,zt in (('front',ln*.56),('back',-ln*.78)):
            g=m.pivot(front+'_'+k,(s*wh*.66,hip-.22,zt))
            px=s*wh*.71
            if rabbit and front=='back':
                m.poly((px,.24,zt),(wh*.51,.25,.28),fur,g,n=7,rings=2)
            else:
                m.rod((px,hip-.2,zt),(px,.13,zt+.09),.13 if large else .09,.09 if large else .065,fur,g,n=6)
            m.box((px,.08 if large else .065,zt+.14),(.21 if large else .14,.16 if large else .13,.29 if large else .2),shade,g)
    g=m.pivot('head',(0,hip+.04,ln*.72))
    hz=ln*.82;hy=hip+.11
    m.poly((0,hy,hz),(wh*.78,.31 if large else .24,.35 if large else .26),fur,g,n=8,rings=3)
    nosez=hz+(.41 if large else .28)
    if boar:
        m.poly((0,hy-.1,nosez-.1),(.34,.20,.26),bell,g,n=8,rings=2)
        m.box((0,hy-.12,nosez+.13),(.4,.23,.10),'pink',g)
        for s in (-1,1):
            m.poly((s*.10,hy-.09,nosez+.193),(.042,.035,.015),'black',g,6,1)
            m.rod((s*.26,hy-.23,nosez+.04),(s*.32,hy-.02,nosez+.25),.095,.012,'bone',g,7)
            m.poly((s*.24,hy+.29,hz-.09),(.15,.23,.12),shade,g,n=6,rings=2,tilt=-s*.32)
        m.poly((0,hip+.42,-.19),(.17,.18,ln*.88),'black',n=7,rings=2)
    else:
        m.poly((0,hy-.095,nosez-.12),(wh*.61,.15 if large else .11,.25 if large else .17),bell,g,8,2)
        m.poly((0,hy-.02,nosez+.01),(.11 if large else .075,.073 if large else .049,.07),'black',g,7,2)
        for s in (-1,1):
            if rabbit:
                m.poly((s*.15,hy+.54,hz-.03),(.108,.48,.085),fur,g,7,3,tilt=-s*.12)
                m.poly((s*.15,hy+.54,hz+.045),(.061,.34,.025),'pink',g,6,2,tilt=-s*.12)
            elif rat:
                m.poly((s*.18,hy+.22,hz-.035),(.14,.155,.07),fur,g,8,2,tilt=-s*.16)
                m.poly((s*.18,hy+.22,hz+.025),(.097,.107,.026),'pink',g,8,2)
            else:
                m.rod((s*.18,hy+.15,hz-.07),(s*.27,hy+.56,hz-.05),.17,.012,shade,g,5,flatten=.70)
                m.poly((s*.22,hy+.30,hz+.008),(.09,.16,.03),bell,g,7,2,tilt=-s*.12)
    m.eyes(wh*.45,hy+.085,hz+(.28 if large else .22),'eye',g,.052 if large else .042)
    g=m.pivot('tail',(0,hip-.08,-ln*1.1))
    if rat:
        pts=[(0,.35,-ln),(.08,.27,-.94),(.26,.24,-1.2),(.46,.13,-1.36)]
        for i in range(len(pts)-1):m.rod(pts[i],pts[i+1],.065-i*.015,.05-i*.011,'pink',g,6)
    elif rabbit:m.poly((0,.42,-.73),(.18,.18,.19),'cream',g,8,2)
    elif boar:
        m.rod((0,.75,-.78),(.17,.81,-1.),.05,.035,'hide_light',g)
        m.rod((.17,.81,-1),(.24,.92,-.93),.035,.018,'hide_light',g)
    else:
        if fox:
            m.poly((0,.87,-1.),(.27,.29,.52),fur,g,8,3)
            m.poly((0,.83,-1.40),(.22,.23,.27),bell,g,7,2)
        else:
            m.rod((0,.92,-.75),(0,.48,-1.21),.16,.11,shade,g,7)
            m.poly((0,.41,-1.30),(.12,.19,.26),shade,g,7,2)
    return m

def elemental(key,kind):
    m=Model(key)
    primary,deep,light={'slime':('green','green_dark','green_light'),'brook':('water','water_dark','water_light'),'spirit':('spirit','spirit_dark','spirit_light')}[kind]
    if kind=='slime':
        m.poly((0,.48,0),(.65,.48,.57),primary,n=10,rings=3)
        m.poly((0,.13,0),(.61,.13,.53),deep,n=10,rings=2)
        m.poly((-.24,.73,.14),(.21,.10,.15),light,n=7,rings=2)
        h=m.pivot('face',(0,.55,.42));m.eyes(.22,.55,.52,'eye',h,.075)
        m.box((0,.31,.52),(.18,.036,.035),deep,h)
    else:
        m.poly((0,.61,0),(.39,.45,.37),primary,n=9,rings=3)
        m.rod((0,.02,0),(0,.50,0),.025,.34,deep,n=8)
        m.poly((0,.88,0),(.37,.25,.32),primary,n=9,rings=2)
        h=m.pivot('head',(0,1.12,0));m.poly((0,1.26,0),(.27,.26,.25),deep if kind=='spirit' else primary,h,n=9,rings=3)
        m.eyes(.11,1.28,.215,light,h,.057)
        if kind=='spirit':
            m.rod((0,1.35,-.06),(0,1.92,-.08),.27,.015,deep,h,5)
            m.plate([(-.46,1.14),(0,1.14),(-.12,.46),(-.38,.13)],-.19,.06,deep)
            m.plate([(0,1.14),(.46,1.14),(.38,.13),(.12,.46)],-.19,.06,deep)
        else:m.poly((0,1.47,-.025),(.12,.22,.11),light,h,6,2)
        for s,k in ((-1,'left'),(1,'right')):
            g=m.pivot('wisp_'+k,(s*.35,.87,0))
            m.poly((s*.49,.88,0),(.23,.25,.19),primary,g,n=7,rings=2,tilt=-s*.3)
            m.rod((s*.47,.69,0),(s*.65,.51,-.08),.09,.015,light,g,5)
        for s in (-1,1):
            m.poly((s*.30,.22,-.13),(.13,.16,.10),light,n=6,rings=2)
    return m

def spider():
    m=Model('giant_spider')
    m.poly((0,.79,-.43),(.57,.53,.73),'spider',n=10,rings=4)
    m.poly((0,.98,-.49),(.41,.19,.48),'spider_light',n=8,rings=3)
    m.poly((0,.65,.36),(.37,.32,.38),'spider',n=8,rings=3)
    h=m.pivot('head',(0,.6,.54));m.poly((0,.59,.65),(.31,.24,.25),'spider_light',h,8,2)
    for s in (-1,1):
        for i in range(2):
            m.poly((s*(.074+i*.12),.69-i*.07,.86),(.049,.046,.039),'spider_venom',h,6,2)
        m.rod((s*.14,.50,.78),(s*.16,.28,.96),.075,.012,'bone',h,5)
        for i,z in enumerate([.39,.06,-.31,-.67]):
            a=(s*.27,.66,z);b=(s*(.94+.14*(i in [1,2])),1.08,z+(1.5-i)*.30);c=(s*(1.17+.12*(i in [1,2])),.045,z+(1.5-i)*.70)
            g=m.pivot(f'leg_{s}_{i}',a)
            m.rod(a,b,.12,.097,'spider',g,6)
            m.poly(b,(.145,.145,.145),'spider_light',g,7,2)
            m.rod(b,c,.105,.032,'spider',g,6)
    return m

SPECS=[
 ('warrior','Warrior','class',None,None,lambda:humanoid('warrior','warrior')),
 ('startled_hare','Startled Hare','tutorial',None,1,lambda:quadruped('startled_hare','hare')),
 ('slime','Slime','tutorial',None,1,lambda:elemental('slime','slime')),
 ('meadow_rat','Meadow Rat','monster','whispering_meadows',1,lambda:quadruped('meadow_rat','rat')),
 ('brook_sprite','Brook Sprite','monster','whispering_meadows',1,lambda:elemental('brook_sprite','brook')),
 ('wild_boar','Wild Boar','monster','whispering_meadows',6,lambda:quadruped('wild_boar','boar')),
 ('bandit_scout','Bandit Scout','monster','whispering_meadows',11,lambda:humanoid('bandit_scout','bandit')),
 ('giant_spider','Giant Spider','boss','whispering_meadows',14,spider),
 ('forest_stalker','Forest Stalker','monster','dark_forest',15,lambda:quadruped('forest_stalker','fox')),
 ('shadow_wolf','Shadow Wolf','monster','dark_forest',18,lambda:quadruped('shadow_wolf','wolf')),
 ('dark_spirit','Dark Spirit','monster','dark_forest',21,lambda:elemental('dark_spirit','spirit')),
 ('rogue_knight','Rogue Knight','boss','dark_forest',23,lambda:humanoid('rogue_knight','knight')),
]

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,default=Path(__file__).parent);args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    records=[]
    for key,name,role,zone,level,f in SPECS:
        rec=f().export(args.out);records.append({'name':name,'basis':role,'zone_key':zone,'seeder_min_level':level,**rec})
    manifest={'title':'Solyx Actor Workshop / early game','schema_version':1,'canonical_source_commit':'b60382383cb9a6c9d061c05ff870b051022b2294',
              'canonical_sources':['database/seeders/MonsterSeeder.php','database/seeders/ClassSeeder.php'],
              'art_note':'Original proposed visual interpretations only. No gameplay stats, equipment claim, roster or spawn changes.',
              'coordinate_system':'glTF right-handed, Y up, +Z forward, root origin on ground; meters are illustrative scene units',
              'model_transport':'Deterministic gzip-compressed, embedded GLB 2.0; decompress before parsing; no textures or external buffers.',
              'animation_note':'Named rigid pivot nodes are authored for future part animation. No rig, skin weights or animation clips; current renderer may draw static geometry.',
              'models':records}
    (args.out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps({'models':len(records),'triangles':sum(m['triangles'] for m in records),'gzip_bytes':sum(m['gzip_bytes'] for m in records),'max_primitives':max(m['primitives'] for m in records)},indent=2))
if __name__=='__main__':main()
