# Run: blender -b --factory-startup -t 4 --python build_world.py
import bpy, math, random, json
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent
random.seed(113)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for m in list(bpy.data.materials):
 if m.users==0: bpy.data.materials.remove(m)
# Original stylized materials. Ground deliberately matte, no AI textures.
def mat(name,c,rough=.84,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;return m
M={
 'grass1':mat('Meadow | moss',(.22,.36,.15)), 'grass2':mat('Meadow | olive',(.30,.43,.19)), 'grass3':mat('Meadow | sage',(.17,.30,.13)), 'grass4':mat('Meadow | straw',(.36,.44,.20)),
 'forest':mat('Forest ground',(.10,.19,.09)), 'path1':mat('Packed dirt',(.45,.32,.18)), 'path2':mat('Packed dirt | edge',(.34,.26,.15)),
 'stone1':mat('Weathered slate',(.29,.32,.29)), 'stone2':mat('Weathered slate | light',(.43,.45,.39)), 'stone3':mat('Weathered slate | shade',(.19,.22,.20)),
 'bark':mat('Oak | bark',(.23,.13,.073)), 'leaf1':mat('Oak canopy | deep',(.12,.25,.085)), 'leaf2':mat('Oak canopy | olive',(.23,.39,.11)), 'leaf3':mat('Oak canopy | gold green',(.36,.44,.12)), 'pine1':mat('Pine | dark',(.07,.20,.095)), 'pine2':mat('Pine | mid',(.11,.29,.12)),
 'water':mat('Cold brook',(.065,.24,.31),.42), 'water2':mat('Brook ripple',(.18,.43,.47),.55), 'wood':mat('Rough oak plank',(.40,.23,.11)), 'wood2':mat('Dark structural oak',(.23,.13,.07)), 'roof':mat('Weathered cedar',(.26,.17,.10)), 'plaster':mat('Limewashed stone',(.57,.48,.34)), 'banner':mat('Solyx ember cloth',(.72,.055,.028)), 'dark':mat('Iron',(.09,.10,.10),.45,.3), 'gold':mat('Old brass',(.66,.38,.07),.45,.35), 'flower':mat('Wildflower cream',(.86,.76,.44)), 'flower2':mat('Wildflower rust',(.68,.24,.09)), 'fire':mat('Ember',(.99,.18,.025),.36),'grassblade':mat('Long grass',(.20,.36,.10))}
# World coordinates: x,z are exported by glTF with Y-up; Blender uses Z-up.
def path_x(y):return -7.0+4.0*math.sin(y*.068)+1.4*math.sin(y*.15)
def river_x(y):return 13.0+4.3*math.sin(y*.09+1.0)+1.4*math.cos(y*.18)
def height(x,y):
 base=.65*math.sin(x*.14)+.46*math.cos(y*.11)+.24*math.sin((x+y)*.25)+.16*math.cos(x*.31-y*.2)
 hills=2.2*math.exp(-((x+30)**2+(y-28)**2)/220)+1.8*math.exp(-((x-30)**2+(y+18)**2)/190)+2.4*math.exp(-((x-34)**2+(y-29)**2)/190)
 rv=abs(x-river_x(y));carve=1.20*math.exp(-(rv**2)/5.5)
 # Keep the main trail gentle rather than steep.
 p=abs(x-path_x(y)); return (base+hills)*(0.60+0.40*min(1,p/3))-carve-0.18

def assign(o,k):o.data.materials.append(M[k]);return o
def cube(name,loc,scale,k,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.scale=scale;return assign(o,k)
def ico(name,loc,scale,k,sub=1):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;return assign(o,k)
def cone(name,loc,r1,r2,depth,k,verts=7,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r2,depth=depth,location=loc,rotation=rot);o=bpy.context.object;o.name=name;return assign(o,k)
# Contiguous triangulated terrain: 88 x 72 game-space units.
NX,NY=72,60;verts=[];faces=[];kinds=[]
for j in range(NY+1):
 y=-36+j*72/NY
 for i in range(NX+1):
  x=-44+i*88/NX;verts.append((x,y,height(x,y)))
for j in range(NY):
 for i in range(NX):
  a=j*(NX+1)+i;b=a+1;c=a+NX+1;d=c+1
  for f in ([(a,b,c),(b,d,c)] if (i+j)%2 else [(a,b,d),(a,d,c)]):
   x=sum(verts[t][0] for t in f)/3;y=sum(verts[t][1] for t in f)/3;p=abs(x-path_x(y));rv=abs(x-river_x(y));
   if rv<2.1: k='stone3'
   elif p<1.6:k='path1' if random.random()>.20 else 'path2'
   elif p<2.25:k='path2'
   elif y>20 and (x<-16 or x>24):k='forest'
   else:k=random.choices(['grass1','grass2','grass3','grass4'],[.46,.27,.20,.07])[0]
   faces.append(f);kinds.append(k)
mesh=bpy.data.meshes.new('Continuous meadow terrain');mesh.from_pydata(verts,[],faces);mesh.update();terrain=bpy.data.objects.new('Terrain / Whispering Meadows',mesh);bpy.context.collection.objects.link(terrain);keys=list(dict.fromkeys(kinds));[mesh.materials.append(M[k])for k in keys];
for f,k in zip(mesh.polygons,kinds):f.material_index=keys.index(k);f.use_smooth=False
# Stream ribbon follows channel at terrain level with a warm shallow shoreline.
rv=[];rf=[]
for i in range(91):
 y=-36+i*.8;x=river_x(y);z=height(x,y)+.35;rv.extend([(x-1.42,y,z),(x+1.42,y,z)])
for i in range(90):a=i*2;rf.extend([(a,a+1,a+2),(a+1,a+3,a+2)])
m=bpy.data.meshes.new('Brook mesh');m.from_pydata(rv,[],rf);m.update();o=bpy.data.objects.new('Cold Brook',m);bpy.context.collection.objects.link(o);m.materials.append(M['water'])
for i in range(24):
 y=random.uniform(-33,33);x=river_x(y)+random.uniform(-.7,.7);cube('Water glint',(x,y,height(river_x(y),y)+.37),(.7,.058,.018),'water2',rot=(0,0,random.uniform(-.12,.12)))
# Secondary crossing road: a handmade raised bridge with structural boards and rails.
by=1.0;bx=river_x(by);bridgeZ=max(height(bx-2,by),height(bx+2,by))+.55
for i in range(12):cube('Bridge plank',(bx-2.65+i*.48,by,bridgeZ),(.46,2.0,.22),'wood' if i%4 else 'wood2')
for sy in [-.92,.92]:
 cube('Bridge beam',(bx,by+sy,bridgeZ+.53),(5.9,.13,.16),'wood2')
 for j in [-2.7,-.9,.9,2.7]:cube('Bridge stanchion',(bx+j,by+sy,bridgeZ+.36),(.16,.18,.80),'wood2')
# Forest framing: individual silhouettes, shared palette, no noisy scattered random materials.
def tree(x,y,s,pine=False):
 z=height(x,y);h=s*3.0;cone('Tree trunk',(x,y,z+h*.38),s*.25,s*.11,h*.76,'bark',6)
 if pine:
  for i,(r,hc,k) in enumerate([(1.10,1.8,'pine1'),(.87,2.42,'pine2'),(.60,3.0,'pine1')]):cone('Pine foliage',(x,y,z+hc*s),r*s,0,1.55*s,k,7)
 else:
  ico('Oak crown',(x,y,z+2.7*s),(1.2*s,1.08*s,1.02*s),'leaf2',2)
  for dx,dy,dz,k in [(-.68,.04,.05,'leaf1'),(.66,.2,.08,'leaf3'),(.01,-.42,.51,'leaf2')]:ico('Oak cluster',(x+dx*s,y+dy*s,z+(2.6+dz)*s),(.78*s,.72*s,.74*s),k,1)
placed=[]
for i in range(122):
 x=random.uniform(-40,40);y=random.uniform(-32,33)
 if abs(x-path_x(y))<4 or abs(x-river_x(y))<4 or (-20<x<8 and -18<y<5) or (1<y<4 and -8<x<22):continue
 if any((x-a)**2+(y-b)**2<6.0 for a,b in placed):continue
 if abs(x)<18 and y<7 and random.random()<.58:continue
 placed.append((x,y));tree(x,y,random.uniform(.75,1.48),pine=(y>15 or x>25 and random.random()<.45))
# Stone field edges and meadow rocks in coherent clumps.
for cx,cy in [(-31,-22),(-34,15),(35,-10),(26,27),(-12,23),(24,-28),(-20,10)]:
 for i in range(7):
  x=cx+random.uniform(-2.2,2.2);y=cy+random.uniform(-2.2,2.2);s=random.uniform(.33,1.2);z=height(x,y);o=ico('Weathered rock',(x,y,z+s*.24),(s*1.1,s*.72,s*.78),random.choice(['stone1','stone2','stone3']),1);o.rotation_euler[2]=random.random()*6.28
# Small hand-built camp; original details & ember banner match Solyx visual identity.
for cx,cy in [(-15,-12),(-20,-8)]:
 z=height(cx,cy);cube('Cabin walls',(cx,cy,z+1.25),(3.8,3.0,2.5),'plaster');
 for dx in [-1.85,1.85]:cube('Timber corner',(cx+dx,cy-1.45,z+1.25),(.19,.20,2.6),'wood2')
 cube('Door',(cx,cy-1.51,z+.8),(.76,.11,1.6),'wood2');cube('Door latch',(cx+.25,cy-1.61,z+.82),(.10,.08,.08),'gold')
 for dx in [-1.13,1.13]:cube('Window',(cx+dx,cy-1.53,z+1.55),(.78,.12,.58),'dark');cube('Window sill',(cx+dx,cy-1.65,z+1.23),(.88,.28,.11),'wood')
 # Two roof slopes, intersect cleanly at ridge.
 for side in [-1,1]:cube('Cabin roof',(cx+side*.97,cy,z+2.75),(2.15,3.45,.20),'roof',rot=(0,side*.44,0))
 cube('Chimney',(cx+1.1,cy+.65,z+3.17),(.46,.51,1.05),'stone2')
# Gate and ruined lookout are larger navigational silhouettes.
for x,y in [(path_x(26)-2.4,26),(path_x(26)+2.4,26)]:
 z=height(x,y);cube('Forest gate pillar',(x,y,z+1.35),(.7,.7,2.7),'stone1');cube('Pillar cap',(x,y,z+2.8),(.98,.98,.30),'stone2');cube('Gate post',(x,y,z+3.10),(.24,.24,.55),'wood2')
px=path_x(26);gz=max(height(px-2.4,26),height(px+2.4,26));cube('Gate lintel',(px,26,gz+3.1),(5.6,.33,.32),'wood2');cube('Ember standard',(px,25.79,gz+2.43),(1.06,.08,1.05),'banner')
# Campfire stone ring with benches and supply crates.
fx,fy=-11,-6;fz=height(fx,fy)
for i in range(9):a=i*math.tau/9;ico('Fire ring stone',(fx+.88*math.cos(a),fy+.88*math.sin(a),fz+.18),(.31,.28,.24),'stone2')
for a in [0,math.pi/3,2*math.pi/3]:cube('Campfire log',(fx,fy,fz+.23),(1.1,.19,.17),'wood2',(0,0,a))
for i in range(4):cone('Flame',(fx+random.uniform(-.22,.22),fy+random.uniform(-.18,.18),fz+.63),.18,0,.8,'fire',5)
for x,y in [(fx-2,fy),(fx+2,fy)]:cube('Camp bench',(x,y,height(x,y)+.45),(.45,1.64,.20),'wood2')
for x,y in [(-16,-9),(-16.8,-9),(-17.7,-9.6)]:cube('Supply crate',(x,y,height(x,y)+.4),(.77,.75,.80),'wood')
# Grass/flowers are joined small silhouettes only where they won't interfere with the road.
for i in range(260):
 x=random.uniform(-30,25);y=random.uniform(-28,21)
 if abs(x-path_x(y))<2.6 or abs(x-river_x(y))<2.8 or (-22<x<-10 and -16<y<-4):continue
 z=height(x,y);cone('Meadow tuft',(x,y,z+.18),.16,0,.38,'grassblade',3,rot=(0,random.uniform(-.24,.24),random.uniform(0,6.28)))
 if random.random()<.21:ico('Wildflower',(x+.16,y,z+.35),(.10,.10,.06),random.choice(['flower','flower2']))
# Simple markers for scene integration. Their labels/coordinates are concept, not live canonical map.
for name,x,y in [('Spawn',path_x(-18),-18),('Camp',fx,fy),('DarkForestExit',path_x(32),32),('BrookCrossing',bx,by)]:
 o=bpy.data.objects.new('Waypoint_'+name,None);o.empty_display_type='SPHERE';o.empty_display_size=.55;o.location=(x,y,height(x,y)+.15);bpy.context.collection.objects.link(o)
# Game camera and art direction. No user/private data.
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(56,-72,67));cam=bpy.context.object;cam.name='Art overview camera';aim(cam,(0,-2,0));cam.data.type='ORTHO';cam.data.ortho_scale=91;bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(0,0,30));sun=bpy.context.object;sun.name='Late afternoon sun';sun.rotation_euler=(math.radians(26),math.radians(-38),math.radians(-24));sun.data.energy=2.45;sun.data.color=(1,.87,.67);sun.data.angle=math.radians(11)
bpy.ops.object.light_add(type='AREA',location=(-24,-30,42));fill=bpy.context.object;fill.name='Soft sky fill';fill.data.energy=1200;fill.data.color=(.69,.81,1);fill.data.shape='DISK';fill.data.size=38;aim(fill,(0,0,0))
scene=bpy.context.scene;scene.world.color=(.10,.14,.15);scene.render.engine='BLENDER_EEVEE_NEXT';scene.render.resolution_x=1500;scene.render.resolution_y=1100;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.render.film_transparent=False
# Save editable blend then actual GLB. Export only meshes/waypoints (exclude render lights and camera).
bpy.ops.wm.save_as_mainfile(filepath=str(R/'whispering-meadows.blend'))

import bpy, json, math
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent
# The editable blend remains intact. Optimize GLB draw calls using material batches, preserving waypoints.
meshes=[o for o in bpy.data.objects if o.type=='MESH'];waypoints={o.name:list(o.location) for o in bpy.data.objects if o.name.startswith('Waypoint_')};groups={}
for o in meshes:
 if len(o.data.materials)==1: groups.setdefault(o.data.materials[0].name,[]).append(o)
for name,objs in groups.items():
 if len(objs)<2:continue
 bpy.ops.object.select_all(action='DESELECT');
 for o in objs:o.select_set(True)
 bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();bpy.context.object.name='Terrain batch | '+name
bpy.ops.object.select_all(action='DESELECT');geo=[o for o in bpy.data.objects if o.type in {'MESH','EMPTY'}]
for o in geo:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(R/'whispering-meadows.glb'),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False,export_lights=False)
manifest={'region':'Whispering Meadows','canonical_min_level':1,'geography':'Original art direction concept; not canonical live map','units':'Blender meters, Z-up; glTF Y-up','editable_mesh_objects':len(meshes),'render_mesh_batches':len([o for o in geo if o.type=='MESH']),'waypoints_blender_z_up':waypoints,'bounds_blender_xy':[-44,-36,44,36],'navigation':'Main trail, brook crossing, camp, forest gate; collision/navmesh integration required; no account or live gameplay data.'};(R/'manifest.json').write_text(json.dumps(manifest,indent=2));print(manifest,flush=True)
