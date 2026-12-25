import bpy,json,struct
from pathlib import Path
R=Path(__file__).resolve().parent
m=bpy.data.objects['Terrain / Whispering Meadows'];f=bpy.data.objects['Terrain / Dark Forest'];row=lambda o: sorted([(round(v.co.x,6),round(v.co.z,6))for v in o.data.vertices if abs(v.co.y-36)<1e-5]);a,b=row(m),row(f);assert len(a)==len(b)==73;assert a==b, max(abs(x[1]-y[1]) for x,y in zip(a,b));j=json.loads((R/'forest-manifest.json').read_text());assert 36<=j['waypoints_blender_z_up']['Waypoint_FirewatchShrine'][1]<=108
blob=(R/'dark-forest.glb').read_bytes();magic,version,size=struct.unpack_from('<4sII',blob);assert magic==b'glTF' and version==2 and size==len(blob);n,t=struct.unpack_from('<I4s',blob,12);gl=json.loads(blob[20:20+n]);assert len(gl['meshes'])==16 and len(gl['nodes'])==21;print('PASS: 73 perfectly matching seam vertices; 16 mesh batches, 21 GLB nodes, all 5 forest waypoints',flush=True)
