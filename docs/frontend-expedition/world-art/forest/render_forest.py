import bpy
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent;s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=24;s.cycles.use_denoising=False;s.cycles.max_bounces=4;s.render.resolution_percentage=100;s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.24,.30,.34,1);bg.inputs['Strength'].default_value=.38
cam=s.camera;cam.data.type='ORTHO'
def render(name,loc,at,scale,x,y):
 cam.location=loc;cam.rotation_euler=(Vector(at)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale;s.render.resolution_x=x;s.render.resolution_y=y;s.render.filepath=str(R/name);bpy.ops.render.render(write_still=True)
render('connected-world-overview.png',(102,-108,134),(0,36,0),166,1500,1260)
render('dark-forest-gameplay.png',(19,30,39),(-13,76,0),42,1400,980)
