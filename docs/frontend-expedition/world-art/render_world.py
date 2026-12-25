import bpy
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent;s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=24;s.cycles.use_denoising=False;s.cycles.max_bounces=4;s.render.resolution_x=1280;s.render.resolution_y=940;s.render.resolution_percentage=100;s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.24,.30,.34,1);bg.inputs['Strength'].default_value=.38;s.render.filepath=str(R/'whispering-meadows-overview.png');bpy.ops.render.render(write_still=True)
cam=s.camera;cam.location=(29,-37,29);cam.rotation_euler=(Vector((-5,-6,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=38;s.render.resolution_x=1280;s.render.resolution_y=900;s.render.filepath=str(R/'whispering-meadows-gameplay.png');bpy.ops.render.render(write_still=True)
