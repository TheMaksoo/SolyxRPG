import fs from 'node:fs';
import {parseTerrainGLB, actorMesh, ringMesh, initialActors, meadowSurroundMesh, bridgeMesh, defaultCamera} from './scene-core.mjs';
const terrain=parseTerrainGLB(fs.readFileSync('solyx-regions.glb')),a=initialActors();
const serial=(m,t,yaw=0)=>({position:[...m.position],color:[...m.color],indices:[...m.indices],translate:t,yaw});
const out={camera:defaultCamera(),actors:a,meshes:[serial(meadowSurroundMesh(),[0,0,0]),serial(terrain.get('whispering_meadows'),[0,0,0]),serial(bridgeMesh(),[0,0,0]),serial(ringMesh('#5cc7f5'),a.hero),serial(ringMesh('#e8482f'),a.enemy),serial(ringMesh('#eab308'),[4.05,.14,-4.05]),serial(actorMesh('warden'),a.hero,Math.PI/4),serial(actorMesh('meadow_rat'),a.enemy,-Math.PI/4)]};
fs.writeFileSync('render-v003-data.json',JSON.stringify(out));
