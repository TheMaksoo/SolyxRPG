/** Generate one valid GLB containing eleven independent concept scenes, using
 * the very same original geometry as the SVG renderer. No external libraries.
 * Units are illustrative tile units, not a canonical world map.
 */
import fs from 'node:fs';
import { terrainArt } from './world-art.mjs';
import { zoneFixtures } from './zones.mjs';
const json={asset:{version:'2.0',generator:'Solyx frontend terrain exporter'},scene:0,scenes:[],nodes:[],meshes:[],materials:[{name:'Terrain flat palette',pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:1},doubleSided:true,extensions:{KHR_materials_unlit:{}}}],extensionsUsed:['KHR_materials_unlit'],buffers:[{byteLength:0}],bufferViews:[],accessors:[]};
const chunks=[];let byteLength=0;
function add(data,target,componentType,type,min,max,normalized=false){
 const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);const view=json.bufferViews.length;
 json.bufferViews.push({buffer:0,byteOffset:byteLength,byteLength:bytes.length,target});
 chunks.push(bytes);byteLength+=bytes.length;while(byteLength%4){chunks.push(Buffer.from([0]));byteLength++;}
 const n={bufferView:view,componentType,count:data.length/({SCALAR:1,VEC3:3,VEC4:4}[type]),type};
 if(min)n.min=min;if(max)n.max=max;if(normalized)n.normalized=true;
 json.accessors.push(n);return json.accessors.length-1;
}
function lin8(s){const f=parseInt(s,16)/255;return Math.round(255*(f<=0.04045?f/12.92:Math.pow((f+0.055)/1.055,2.4)))}
for(const {zone} of zoneFixtures(200)){
 const pts=[],colors=[],idx=[];const lookup=new Map();
 const index=(p,fill)=>{
   const [x,y,z]=p;const transformed=[x-6,z,y-6];const k=transformed.join(',')+fill;
   if(lookup.has(k))return lookup.get(k);
   const i=pts.length/3;pts.push(...transformed);colors.push(lin8(fill.slice(1,3)),lin8(fill.slice(3,5)),lin8(fill.slice(5,7)),255);lookup.set(k,i);return i;
 };
 terrainArt(zone.key,true,(face,fill)=>{
   const a=index(face[0],fill);for(let i=1;i<face.length-1;i++)idx.push(a,index(face[i],fill),index(face[i+1],fill));
 });
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<pts.length;i++){min[i%3]=Math.min(min[i%3],pts[i]);max[i%3]=Math.max(max[i%3],pts[i])}
 const position=add(new Float32Array(pts),34962,5126,'VEC3',min,max);
 const color=add(new Uint8Array(colors),34962,5121,'VEC4',null,null,true);
 const indexAccessor=add(new Uint16Array(idx),34963,5123,'SCALAR');
 let mesh=json.meshes.length;json.meshes.push({name:zone.key,primitives:[{attributes:{POSITION:position,COLOR_0:color},indices:indexAccessor,material:0,mode:4}]});
 let node=json.nodes.length;json.nodes.push({name:zone.key,mesh});json.scenes.push({name:zone.name,nodes:[node],extras:{zoneKey:zone.key,minLevel:zone.min_level,danger:zone.danger,coordinateBasis:'Illustrative prototype geometry'}});
}
json.buffers[0].byteLength=byteLength;
const j=Buffer.from(JSON.stringify(json));const paddedJson=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const bin=Buffer.concat(chunks);
const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+paddedJson.length+8+bin.length,8);
const jh=Buffer.alloc(8);jh.writeUInt32LE(paddedJson.length,0);jh.writeUInt32LE(0x4e4f534a,4);const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);
const path=process.argv[2]||'solyx-regions.glb';fs.writeFileSync(path,Buffer.concat([header,jh,paddedJson,bh,bin]));
console.log('Exported '+json.scenes.length+' named GLB scenes, '+json.meshes.length+' indexed meshes, '+fs.statSync(path).size+' bytes.');
