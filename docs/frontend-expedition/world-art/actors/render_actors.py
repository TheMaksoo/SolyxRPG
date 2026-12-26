"""Render source-exact GLBs in Blender 4.x, one asset per image.
Run: blender -b --python render_actors.py -- --output /tmp/solyx-actor-renders
Optional --blend saves an editable scene for each model including the staging camera.
"""
import bpy, math, sys, json, gzip, argparse, tempfile
from pathlib import Path
from mathutils import Vector
R=Path(__file__).parent
args=argparse.ArgumentParser()
args.add_argument('--output',type=Path,required=True)
args.add_argument('--blend',action='store_true')
args.add_argument('--only',default='')
opts=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
opts.output.mkdir(parents=True,exist_ok=True)
manifest=json.loads((R/'manifest.json').read_text())
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def mat(name,c):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*c,1);return m
def area(name,location,power,color,size,target):
    bpy.ops.object.light_add(type='AREA',location=location);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;aim(o,target)
for m in manifest['models']:
    key=m['key']
    if opts.only and key!=opts.only:continue
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    for mesh in list(bpy.data.meshes):
        if not mesh.users:bpy.data.meshes.remove(mesh)
    with tempfile.TemporaryDirectory() as tmp:
        glb=Path(tmp)/'actor.glb';glb.write_bytes(gzip.decompress((R/m['file']).read_bytes()))
        bpy.ops.import_scene.gltf(filepath=str(glb))
    roots=[o for o in bpy.context.scene.objects if o.type=='EMPTY' and o.parent is None]
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert meshes and roots
    coords=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
    mins=[min(v[i] for v in coords) for i in range(3)];maxs=[max(v[i] for v in coords) for i in range(3)]
    height=maxs[2]-mins[2];center=Vector(((mins[0]+maxs[0])/2,(mins[1]+maxs[1])/2,(mins[2]+maxs[2])/2))
    span=max(maxs[0]-mins[0],maxs[1]-mins[1],height)
    # Stage light and neutral stone floor only; no extra model geometry in GLB.
    bpy.ops.mesh.primitive_plane_add(size=200,location=(center.x,center.y,-.015))
    floor=bpy.context.object;floor.name='Studio floor (not asset)';floor.data.materials.append(mat('Studio slate',(.058,.080,.082)))
    target=(center.x,center.y,height*.48)
    dist=span*3.1
    bpy.ops.object.camera_add(location=(center.x+dist*.62,center.y-dist,height*.7+dist*.52))
    cam=bpy.context.object;cam.name='Art review camera';cam.data.type='ORTHO';cam.data.ortho_scale=span*1.72;aim(cam,target)
    area('Warm key',(-3.2,-4.,5.6),610,(1,.84,.60),3.7,target)
    area('Sky fill',(4.5,-1.,3.8),440,(.67,.84,1),4.4,target)
    area('Edge',(-1.,4.,4.7),900,(.89,.96,1),3.,target)
    scene=bpy.context.scene;scene.camera=cam;scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.13,.18,.19,1);scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.32
    scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
    scene.render.resolution_x=540;scene.render.resolution_y=480;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.filepath=str(opts.output/(key+'.png'))
    scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
    bpy.ops.render.render(write_still=True)
    if opts.blend:bpy.ops.wm.save_as_mainfile(filepath=str(opts.output/(key+'.blend')))
    print('ACTOR_RENDERED',key,len(meshes),round(height,3),flush=True)
