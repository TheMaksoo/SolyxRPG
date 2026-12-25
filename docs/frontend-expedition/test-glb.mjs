import fs from 'node:fs';import assert from 'node:assert/strict';import {zoneFixtures} from './zones.mjs';
const b=fs.readFileSync('solyx-regions.glb');assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
const n=b.readUInt32LE(12);assert.equal(b.readUInt32LE(16),0x4e4f534a);const j=JSON.parse(b.toString('utf8',20,20+n));const start=28+n;
assert.equal(b.readUInt32LE(24+n),0x004e4942);assert.equal(b.readUInt32LE(20+n),b.length-start);assert.equal(j.buffers[0].byteLength,b.length-start);
assert.equal(j.scenes.length,11);assert.equal(j.meshes.length,11);assert.equal(j.nodes.length,11);
const z=zoneFixtures(200).map(x=>x.zone);let triangles=0,verts=0;
const acc=id=>{const a=j.accessors[id],v=j.bufferViews[a.bufferView];assert.ok(v.byteOffset+v.byteLength<=j.buffers[0].byteLength);return [a,start+v.byteOffset,(v.byteLength||0)]};
for(let i=0;i<11;i++){const scene=j.scenes[i];assert.equal(scene.name,z[i].name);assert.equal(scene.extras.zoneKey,z[i].key);assert.equal(scene.extras.minLevel,z[i].min_level);const prim=j.meshes[j.nodes[scene.nodes[0]].mesh].primitives[0];
 const [p,po,pl]=acc(prim.attributes.POSITION),[c,co,cl]=acc(prim.attributes.COLOR_0),[q,qo,ql]=acc(prim.indices);
 assert.equal(p.count,c.count);assert.equal(p.count*12,pl);assert.equal(c.count*4,cl);assert.equal(q.count*2,ql);assert.equal(q.count%3,0);assert.ok(p.count<65536);
 for(let j=0;j<p.count*3;j++)assert.ok(Number.isFinite(b.readFloatLE(po+j*4)));
 for(let j=0;j<q.count;j++)assert.ok(b.readUInt16LE(qo+j*2)<p.count);
 assert.ok(p.min[1]<p.max[1]);assert.equal(scene.extras.coordinateBasis,'Illustrative prototype geometry');triangles+=q.count/3;verts+=p.count;
}
console.log('PASS GLB: 11 named 3D scenes, '+verts+' vertices, '+triangles+' triangles; valid binary sizes, finite positions and in-range indices.');
