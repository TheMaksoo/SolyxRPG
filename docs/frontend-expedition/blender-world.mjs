/** Read the approved Blender glTF export. A restricted GLB 2.0 loader for
 * embedded triangle meshes, node hierarchy/TRS/matrix, PBR base colours and
 * authored normals. World-space positions are the actual exported geometry.
 * Lighting is an inexpensive diffuse approximation, not full glTF PBR.
 */
const constructors={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const idMatrix=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export function mulMatrix(a,b){const out=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out}
export function nodeMatrix(node){
 if(node.matrix){if(node.matrix.length!==16||!node.matrix.every(Number.isFinite))throw Error('Invalid node matrix');return [...node.matrix]}
 const [x,y,z,w]=node.rotation||[0,0,0,1],[sx,sy,sz]=node.scale||[1,1,1],[tx,ty,tz]=node.translation||[0,0,0];
 if(![x,y,z,w,sx,sy,sz,tx,ty,tz].every(Number.isFinite)||Math.abs(sx*sy*sz)<1e-12)throw Error('Invalid node TRS');
 return [(1-2*(y*y+z*z))*sx,2*(x*y+w*z)*sx,2*(x*z-w*y)*sx,0,2*(x*y-w*z)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+w*x)*sy,0,2*(x*z+w*y)*sz,2*(y*z-w*x)*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1];
}
export const worldPoint=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export function normalMatrix(m){const a=m.slice(0,3),b=m.slice(4,7),c=m.slice(8,11),u=cross(b,c),v=cross(c,a),w=cross(a,b),det=dot(a,u);if(Math.abs(det)<1e-12)throw Error('Singular world transform');return [...u,...v,...w].map(x=>x/det)}
function transformNormal(nm,n){const x=nm[0]*n[0]+nm[3]*n[1]+nm[6]*n[2],y=nm[1]*n[0]+nm[4]*n[1]+nm[7]*n[2],z=nm[2]*n[0]+nm[5]*n[1]+nm[8]*n[2],l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]}
export function parseBlenderWorldGLB(input){
 const buffer=input instanceof ArrayBuffer?input:input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength),dv=new DataView(buffer);
 if(buffer.byteLength<28||dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==buffer.byteLength)throw Error('Invalid Blender GLB header');
 const n=dv.getUint32(12,true),base=28+n;
 if(base>buffer.byteLength||dv.getUint32(16,true)!==0x4e4f534a||dv.getUint32(24+n,true)!==0x004e4942||dv.getUint32(20+n,true)!==buffer.byteLength-base)throw Error('Invalid Blender GLB chunks');
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
 if(j.buffers?.length!==1||j.buffers[0].uri||j.buffers[0].byteLength>buffer.byteLength-base)throw Error('External or invalid buffers not supported');
 function accessor(index,expected){
   const a=j.accessors[index],v=j.bufferViews[a?.bufferView],C=constructors[a?.componentType],k=sizes[a?.type];if(!a||!v||!C||!k||v.buffer!==0||a.sparse||expected&&a.type!==expected||!Number.isInteger(a.count)||a.count<0)throw Error('Invalid Blender accessor');
   const stride=v.byteStride||k*C.BYTES_PER_ELEMENT,beg=base+(v.byteOffset||0)+(a.byteOffset||0),limit=base+(v.byteOffset||0)+v.byteLength;
   if(stride<k*C.BYTES_PER_ELEMENT||beg<base||beg+Math.max(0,a.count-1)*stride+k*C.BYTES_PER_ELEMENT>limit||limit>buffer.byteLength)throw Error('GLB accessor out of range');
   if(stride===k*C.BYTES_PER_ELEMENT&&beg%C.BYTES_PER_ELEMENT===0)return new C(buffer,beg,a.count*k);
   const out=new C(a.count*k),method={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];
   for(let i=0;i<a.count;i++)for(let z=0;z<k;z++)out[i*k+z]=dv[method](beg+i*stride+z*C.BYTES_PER_ELEMENT,true);return out;
 }
 const parts=[],waypoints={},bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]},light=[.36,.88,.31],visited=new Set();
 function visit(index,parent,path){
   if(path.has(index))throw Error('Cyclic glTF node graph');const node=j.nodes[index];if(!node)throw Error('Missing scene node');
   const m=mulMatrix(parent,nodeMatrix(node));visited.add(index);
   if(node.name?.startsWith('Waypoint_'))waypoints[node.name]=worldPoint(m,[0,0,0]);
   if(node.mesh!==undefined){
     const nm=normalMatrix(m),mesh=j.meshes[node.mesh];
     for(const [pi,primitive] of mesh.primitives.entries()){
       if(primitive.mode!==undefined&&primitive.mode!==4)throw Error('Nontriangle Blender primitive');
       const orig=accessor(primitive.attributes.POSITION,'VEC3'),norm=primitive.attributes.NORMAL!==undefined?accessor(primitive.attributes.NORMAL,'VEC3'):null;
       if(!(orig instanceof Float32Array)||norm&&norm.length!==orig.length)throw Error('Unexpected Blender positions or normals');
       const raw=primitive.indices===undefined?Uint32Array.from({length:orig.length/3},(_,i)=>i):accessor(primitive.indices,'SCALAR');
       if(raw.length%3||raw.some(i=>i>=orig.length/3))throw Error('Invalid Blender triangle indices');
       if(orig.length/3>65535)throw Error('Mesh exceeds supported 16-bit primitive budget');
       const material=j.materials?.[primitive.material],pbr=material?.pbrMetallicRoughness||{},baseColor=pbr.baseColorFactor||[1,1,1,1],unlit=!!material?.extensions?.KHR_materials_unlit;
       if(pbr.baseColorTexture||material?.normalTexture)throw Error('Texture-bearing material unsupported in this authored export');
       const position=new Float32Array(orig.length),color=new Uint8Array(orig.length/3*4);
       for(let i=0;i<orig.length;i+=3){
         const p=worldPoint(m,orig.subarray(i,i+3));if(!p.every(Number.isFinite))throw Error('Nonfinite Blender position');position.set(p,i);
         for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],p[k]);bounds.max[k]=Math.max(bounds.max[k],p[k])}
         const normal=norm?transformNormal(nm,norm.subarray(i,i+3)):[0,1,0],diff=Math.max(0,dot(normal,light)),factor=unlit?1:(.50+.51*diff);
         let q=i/3*4;for(let k=0;k<3;k++)color[q+k]=Math.round(255*Math.max(0,Math.min(1,baseColor[k]*factor)));color[q+3]=Math.round(255*(baseColor[3]??1));
       }
       const indices=new Uint16Array(raw);
       parts.push({name:node.name||mesh.name||'Mesh',material:material?.name||'Material',materialBaseColor:[...baseColor],roughness:pbr.roughnessFactor??1,metallic:pbr.metallicFactor??1,position,color,indices,nodeIndex:index,primitiveIndex:pi});
     }
   }
   const next=new Set(path);next.add(index);for(const child of node.children||[])visit(child,m,next);
 }
 for(const i of j.scenes[j.scene||0].nodes||[])visit(i,idMatrix(),new Set());
 if(parts.length===0)throw Error('No renderable Blender meshes');
 return {parts,waypoints,bounds,nodeCount:visited.size};
}
/** Spatial projected-triangle index. Samples the actual transformed mesh,
 * not the analytic Blender height approximation. Height is barycentric. */
export function buildHeightIndex(parts,{cellSize=2,filter=()=>true}={}){
 const cells=new Map(),triangles=[];const key=(x,z)=>x+','+z;
 for(const part of parts){
   const p=part.position,idx=part.indices;
   for(let i=0;i<idx.length;i+=3){
     const a=Array.from(p.subarray(idx[i]*3,idx[i]*3+3)),b=Array.from(p.subarray(idx[i+1]*3,idx[i+1]*3+3)),c=Array.from(p.subarray(idx[i+2]*3,idx[i+2]*3+3));
     if(!filter(part,a,b,c))continue;
     const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-8)continue;
     const t={a,b,c,den},index=triangles.length;triangles.push(t);
     const xmin=Math.floor(Math.min(a[0],b[0],c[0])/cellSize),xmax=Math.floor(Math.max(a[0],b[0],c[0])/cellSize),zmin=Math.floor(Math.min(a[2],b[2],c[2])/cellSize),zmax=Math.floor(Math.max(a[2],b[2],c[2])/cellSize);
     for(let x=xmin;x<=xmax;x++)for(let z=zmin;z<=zmax;z++){const k=key(x,z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(index)}
   }
 }
 function sampleAll(x,z){const out=[];for(const i of cells.get(key(Math.floor(x/cellSize),Math.floor(z/cellSize)))||[]){const {a,b,c,den}=triangles[i],u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den,w=1-u-v;if(Math.min(u,v,w)>=-1e-5)out.push(u*a[1]+v*b[1]+w*c[1])}return out}
 return {triangleCount:triangles.length,sampleAll,sample(x,z){const h=sampleAll(x,z);return h.length?Math.max(...h):null}};
}
