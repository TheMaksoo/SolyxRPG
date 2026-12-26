/** Validates exact generated files against the existing renderer's GLB loader.
 * From repo root: node docs/frontend-expedition/world-art/actors/validate_actors.mjs
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const dir=path.dirname(fileURLToPath(import.meta.url));
const root=process.env.SOLYX_REPO_ROOT || path.resolve(dir,'../../../..');
const {parseBlenderWorldGLB}=await import(path.join(root,'docs/frontend-expedition/blender-world.mjs'));
const manifest=JSON.parse(readFileSync(path.join(dir,'manifest.json')));
const monster=readFileSync(path.join(root,'database/seeders/MonsterSeeder.php'),'utf8');
const classes=readFileSync(path.join(root,'database/seeders/ClassSeeder.php'),'utf8');
assert.equal(manifest.models.length,12);assert.equal(new Set(manifest.models.map(m=>m.key)).size,12);
let allBytes=0,allTriangles=0;
const hash=(b)=>createHash('sha256').update(b).digest('hex');
for(const m of manifest.models){
 const gz=readFileSync(path.join(dir,m.file)),raw=gunzipSync(gz);
 assert.equal(gz.length,m.gzip_bytes);assert.equal(raw.length,m.glb_bytes);
 assert.equal(hash(gz),m.gzip_sha256);assert.equal(hash(raw),m.glb_sha256);
 const jslen=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+jslen));
 assert.equal(doc.asset.version,'2.0');assert.equal(doc.buffers.length,1);assert(!doc.buffers[0].uri);
 assert(!doc.images&&!doc.textures&&!doc.extensionsRequired);
 assert.equal(doc.nodes[0].name,m.key);assert(doc.nodes[0].children.length>=1);
 assert(m.rigid_pivots.every(k=>doc.nodes.some(n=>n.name===k)));
 const parsed=parseBlenderWorldGLB(raw);
 assert(parsed.parts.length>=2&&parsed.parts.length<=30);
 const tris=parsed.parts.reduce((n,p)=>n+p.indices.length/3,0);
 assert.equal(tris,m.triangles);assert(tris<2000);assert(parsed.parts.every(p=>p.position.length/3<=65535));
 assert(m.bounds[0].every((v,i)=>Math.abs(v-parsed.bounds.min[i])<.0002));
 assert(m.bounds[1].every((v,i)=>Math.abs(v-parsed.bounds.max[i])<.0002));
 assert(parsed.bounds.min[1]>=-.001&&parsed.bounds.min[1]<=.05);
 assert(parsed.bounds.max[1]<=2.25&&parsed.bounds.max[1]>=.7);
 if(m.basis==='class'){assert(classes.includes("'base_class' => '"+m.key+"'"))}
 else {
  const row=monster.split('\n').find(l=>l.includes("'key' => '"+m.key+"'"));
  assert(row&&row.includes("'name' => '"+m.name+"'"));
  assert(row.includes("'enabled' => true"));assert(row.includes("'min_level' => "+m.seeder_min_level));
  assert.equal(row.includes("'is_boss' => true"),m.basis==='boss');
  if(m.zone_key)assert(row.includes("$zoneId('"+m.zone_key+"')"));
  else assert(row.includes("'is_tutorial' => true"));
 }
 allBytes+=gz.length;allTriangles+=tris;
 console.log(m.key,tris,'triangles',gz.length,'compressed bytes',parsed.parts.length,'primitives');
}
assert(allBytes<180000);assert(allTriangles<15000);
console.log('PASS',manifest.models.length,'canonical visual keys',allTriangles,'triangles',allBytes,'gzip bytes');
