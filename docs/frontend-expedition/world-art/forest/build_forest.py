"""Original second Solyx region. Open the generated meadow .blend first. Z-up world, map joins exactly at y=36."""
import bpy, math, random, json
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent
random.seed(277)
existing=set(bpy.data.objects)
M={}
def mat(name,c,rough=.89):
 m=bpy.data.materials.new('Forest | '+name);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;return m
for k,v in {'moss':(.12,.22,.11),'fern':(.19,.32,.14),'shadow':(.075,.145,.085),'pine':(.06,.17,.10),'pine2':(.10,.24,.13),'pine3':(.16,.29,.15),'bark':(.19,.12,.072),'path':(.29,.215,.145),'pathEdge':(.21,.17,.12),'slate':(.25,.28,.26),'slateDark':(.15,.19,.17),'slateLight':(.35,.38,.31),'lichen':(.27,.35,.19),'wood':(.31,.18,.09),'woodDark':(.18,.10,.06),'ember':(.72,.055,.028),'fire':(.99,.23,.04),'brook':(.065,.24,.31),'ripple':(.18,.43,.47)}.items():M[k]=mat(k,v,.45 if k in ['brook','ripple'] else .87)
def path_x(y):return -7.0+4.0*math.sin(y*.068)+1.4*math.sin(y*.15)
def river_x(y):return 13.0+4.3*math.sin(y*.09+1.0)+1.4*math.cos(y*.18)
def height(x,y):
 base=.65*math.sin(x*.14)+.46*math.cos(y*.11)+.24*math.sin((x+y)*.25)+.16*math.cos(x*.31-y*.2)
 hills=2.2*math.exp(-((x+30)**2+(y-28)**2)/220)+1.8*math.exp(-((x-30)**2+(y+18)**2)/190)+2.4*math.exp(-((x-34)**2+(y-29)**2)/190)
 # Additional hills fade to exactly zero at the shared boundary.
 t=min(1,max(0,(y-36)/11));t=t*t*(3-2*t)
 hills+=t*(3.7*math.exp(-((x+28)**2+(y-87)**2)/220)+3.3*math.exp(-((x-31)**2+(y-78)**2)/180)+1.7*math.exp(-((x+19)**2+(y-53)**2)/210))
 rv=abs(x-river_x(y));carve=1.20*math.exp(-(rv**2)/5.5);p=abs(x-path_x(y));return (base+hills)*(0.60+0.40*min(1,p/3))-carve-.18

def assign(o,k):o.data.materials.append(M[k]);return o
def cube(n,l,s,k,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=l,rotation=rot);o=bpy.context.object;o.name=n;o.scale=s;return assign(o,k)
def ico(n,l,s,k,sub=1):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1,location=l);o=bpy.context.object;o.name=n;o.scale=s;return assign(o,k)
def cone(n,l,r1,r2,d,k,v=7,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r1,radius2=r2,depth=d,location=l,rotation=rot);o=bpy.context.object;o.name=n;return assign(o,k)
def mesh_obj(n,verts,faces,keys):
 m=bpy.data.meshes.new(n);m.from_pydata(verts,[],faces);m.update();o=bpy.data.objects.new(n,m);bpy.context.collection.objects.link(o);ks=list(dict.fromkeys(keys));[m.materials.append(M[k])for k in ks]
 for p,k in zip(m.polygons,keys):p.material_index=ks.index(k);p.use_smooth=False
 return o
# Same vertex spacing and world heights as Whispering Meadows; exact seam at y=36.
NX,NY=72,60;v=[];f=[];k=[]
for j in range(NY+1):
 y=36+j*72/NY
 for i in range(NX+1):x=-44+i*88/NX;v.append((x,y,height(x,y)))
for j in range(NY):
 for i in range(NX):
  a=j*(NX+1)+i;b=a+1;c=a+NX+1;d=c+1
  for face in ([(a,b,c),(b,d,c)] if (i+j)%2 else [(a,b,d),(a,d,c)]):
   x=sum(v[t][0] for t in face)/3;y=sum(v[t][1] for t in face)/3;p=abs(x-path_x(y));rv=abs(x-river_x(y));ruins=((x+21)/7.5)**2+((y-77)/8.5)**2
   if rv<2.1:kind='slateDark'
   elif p<1.6:kind='path' if random.random()>.26 else 'pathEdge'
   elif p<2.25 or (abs(y-77)<1.9 and -21<x<path_x(y)):kind='pathEdge'
   elif ruins<1:kind=random.choice(['slateDark','moss','moss','slate'])
   else:kind=random.choices(['moss','shadow','fern'],[.47,.38,.15])[0]
   f.append(face);k.append(kind)
terrain=mesh_obj('Terrain / Dark Forest',v,f,k)
# Continuous brook, dark narrow channel; crossing trail usable after integration.
rv=[];rf=[]
for i in range(91):
 y=36+i*.8;x=river_x(y);z=height(x,y)+.35;rv.extend([(x-1.42,y,z),(x+1.42,y,z)])
for i in range(90):a=i*2;rf.extend([(a,a+1,a+2),(a+1,a+3,a+2)])
mesh_obj('Forest brook continuation',rv,rf,['brook']*len(rf))
for i in range(15):
 y=random.uniform(39,105);x=river_x(y)+random.uniform(-.6,.6);cube('Forest brook ripple',(x,y,height(river_x(y),y)+.37),(.62,.052,.016),'ripple')
# Pitched silhouettes: tall clustered conifers, few irregular broadleaf silhouettes, clear game paths.
def tree(x,y,s):
 z=height(x,y);h=4.4*s;cone('Forest trunks',(x,y,z+h*.38),.29*s,.12*s,h*.76,'bark',6)
 for r,zc,d,q in [(1.26,2.4,2.1,'pine'),(.96,3.35,1.95,'pine2'),(.63,4.27,1.65,'pine3')]:cone('Forest canopy',(x,y,z+zc*s),r*s,0,d*s,q,7,rot=(0,random.uniform(-.08,.08),random.uniform(0,6.28)))
placed=[]
for _ in range(540):
 x=random.uniform(-41,41);y=random.uniform(39,105)
 if abs(x-path_x(y))<4.2 or abs(x-river_x(y))<3.6 or ((x+21)/9)**2+((y-77)/10)**2<1.3 or (abs(y-77)<4 and -25<x<path_x(y)) or (abs(y-92)<4 and -1<x<25):continue
 if any((x-a)**2+(y-b)**2<9.5 for a,b in placed):continue
 placed.append((x,y));tree(x,y,random.uniform(.9,1.55))
 if len(placed)>=137:break
# Historic ruin: broken watchtower beside the path, a path branch and a sheltered arena court.
cx,cy=-21,77;z=height(cx,cy)
# foundation and eight broken ring walls (entrance south/east), stepped height.
for i in range(12):
 a=i*math.tau/12
 if i in (0,1,8,9):continue
 x=cx+3.1*math.cos(a);y=cy+3.1*math.sin(a);h=random.choice([2.0,2.8,3.6,4.8,5.7]);g=height(x,y)
 for row in range(max(2,round(h/.60))):
  cube('Ruined tower masonry',(x,y,g+.30+row*.58),(1.6,.95,.56),'slate' if row%3 else 'slateDark',(0,0,a+math.pi/2))
 if random.random()<.8:ico('Lichen on stone',(x,y,g+h*.8),(.5,.4,.19),'lichen')
# Tall remaining keep silhouette, dark opening and split cap.
for sx in [-3.6,3.6]:
 x=cx+sx;y=cy+4.2;g=height(x,y)
 for row in range(8):cube('Gate buttress',(x,y,g+row*.72+.36),(1.25,1.35,.70),'slate' if row%2 else 'slateLight')
 cube('Broken keep cap',(x,y,g+6.05),(1.60,1.55,.55),'slateDark')
# Low arena ring, actual geometry, intentionally broken, no fake navmesh.
for i in range(19):
 a=i*math.tau/19
 if i in (0,1,8,9,10):continue
 x=cx+6.0*math.cos(a);y=cy+6.0*math.sin(a);g=height(x,y);cube('Courtyard broken wall',(x,y,g+.40),(1.82,.75,.80),'slateDark',(0,0,a+math.pi/2))
 if i%4==0:cube('Courtyard pillar',(x,y,g+1.02),(.9,.9,.95),'slate')
for x,y in [(cx+5.0,cy-2),(cx-4,cy+4),(cx-3,cy-4)]:
 g=height(x,y);cube('Fallen masonry',(x,y,g+.3),(1.25,.75,.55),'slateLight',(0,0,random.uniform(0,2)))
# Fire shrine on primary road, original Solyx ember cloth, camp sized for actors.
sx,sy=path_x(57)+3.6,57;sz=height(sx,sy);cube('Firewatch shrine base',(sx,sy,sz+.26),(1.8,1.8,.52),'slateDark');cube('Firewatch shrine altar',(sx,sy,sz+.79),(1.15,1.15,.62),'slate');
for i in range(4):cone('Shrine ember',(sx+random.uniform(-.19,.19),sy+random.uniform(-.19,.19),sz+1.36),.16,0,.60,'fire',5)
for x,y in [(sx-1.5,sy+.6),(sx+1.5,sy+.6)]:
 g=height(x,y);cube('Ember standard pole',(x,y,g+1.25),(.14,.14,2.5),'woodDark');cube('Ember standard',(x,y-.08,g+1.9),(.62,.07,.87),'ember')
# New crossing, clear 3D timber deck over river near northern glade.
by=92;bx=river_x(by);bz=max(height(bx-2,by),height(bx+2,by))+.55
for i in range(12):cube('Forest bridge plank',(bx-2.65+i*.48,by,bz),(.46,2.0,.22),'wood' if i%4 else 'woodDark')
for side in [-.92,.92]:
 cube('Forest bridge beam',(bx,by+side,bz+.53),(5.9,.13,.16),'woodDark')
 for j in [-2.7,-.9,.9,2.7]:cube('Forest bridge post',(bx+j,by+side,bz+.36),(.16,.18,.80),'woodDark')
# Sparse ground props/neighborhoods, no AI textures.
for cx,cy in [(-31,46),(-32,62),(32,52),(24,75),(-33,98),(32,100),(5,69)]:
 for _ in range(7):
  x=cx+random.uniform(-2.2,2.2);y=cy+random.uniform(-2.2,2.2);s=random.uniform(.35,1.25);ico('Forest weathered stone',(x,y,height(x,y)+s*.27),(1.15*s,.7*s,.85*s),random.choice(['slateDark','slate','slateLight']))
for _ in range(130):
 x=random.uniform(-38,38);y=random.uniform(40,105)
 if abs(x-path_x(y))<2.7 or abs(x-river_x(y))<2.7 or ((x+21)/8)**2+((y-77)/8)**2<1:continue
 z=height(x,y);cone('Fern tuft',(x,y,z+.23),.24,0,.48,'fern',4,rot=(0,random.uniform(-.4,.4),random.uniform(0,6.28)))
# Design waypoints only; live server authority owns zone gating, combat and rewards.
waypoints={}
for n,x,y in [('ForestEntrance',path_x(38),38),('FirewatchShrine',sx,sy),('RuinedKeep',-18,77),('ForestBrookCrossing',bx,by),('NorthernTrail',path_x(104),104)]:
 o=bpy.data.objects.new('Waypoint_'+n,None);o.empty_display_type='SPHERE';o.empty_display_size=.55;o.location=(x,y,height(x,y)+.15);bpy.context.collection.objects.link(o);waypoints[o.name]=list(o.location)
new=[o for o in bpy.data.objects if o not in existing and o.type in {'MESH','EMPTY'}]
# Entire editable world, including original approved meadow and adjoining forest.
bpy.ops.wm.save_as_mainfile(filepath=str(R/'solyx-connected-world.blend'))
# Batched forest-only game asset. The saved combined blend remains editable.
meshes=[o for o in new if o.type=='MESH'];groups={}
for o in meshes:
 if len(o.data.materials)==1:groups.setdefault(o.data.materials[0].name,[]).append(o)
for name,objs in groups.items():
 if len(objs)<2:continue
 bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in objs];bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();bpy.context.object.name=name+' batch'
new=[o for o in bpy.data.objects if o not in existing and o.type in {'MESH','EMPTY'}];bpy.ops.object.select_all(action='DESELECT');[o.select_set(True)for o in new]
bpy.ops.export_scene.gltf(filepath=str(R/'dark-forest.glb'),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False,export_lights=False)
manifest={'region':'Dark Forest','geography':'Original proposed world extension, not live canonical map','coordinate_system':'Shared Blender Z-up (glTF Y-up, x,y,z => x,z,-y)','bounds_blender_xy':[-44,36,44,108],'meadow_bounds':[-44,-36,44,36],'shared_edge_y':36,'seam_vertices':73,'river_seam_center':[river_x(36),36,height(river_x(36),36)+.35],'trail_seam_center':[path_x(36),36,height(path_x(36),36)],'editable_forest_mesh_objects':len(meshes),'render_mesh_batches':len([o for o in new if o.type=='MESH']),'waypoints_blender_z_up':waypoints,'navigation':'Proposed game art; server authority and collision integration required.'};(R/'forest-manifest.json').write_text(json.dumps(manifest,indent=2));print(manifest,flush=True)
