/** Pure game-scene data and math. No DOM, backend, dependency or CDN. */
export function parseTerrainGLB(buffer){
 const bytes=buffer instanceof ArrayBuffer?buffer:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);
 const v=new DataView(bytes);
 if(bytes.byteLength<28||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==bytes.byteLength)throw Error('Invalid Solyx GLB');
 const n=v.getUint32(12,true),start=28+n;
 if(start>bytes.byteLength||v.getUint32(16,true)!==0x4e4f534a||v.getUint32(24+n,true)!==0x004e4942||v.getUint32(20+n,true)!==bytes.byteLength-start)throw Error('Invalid GLB chunks');
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
 const read=(id,Constructor,component,type,k)=>{
   const a=j.accessors[id],b=j.bufferViews[a.bufferView],off=start+(b.byteOffset||0)+(a.byteOffset||0),length=a.count*k;
   if(a.componentType!==component||a.type!==type||b.buffer!==0||b.byteStride||off+length*Constructor.BYTES_PER_ELEMENT>start+(b.byteOffset||0)+b.byteLength||off+length*Constructor.BYTES_PER_ELEMENT>bytes.byteLength)throw Error('Invalid mesh accessor');
   return new Constructor(bytes,off,length);
 };
 const out=new Map();
 for(const s of j.scenes){
   const p=j.meshes[j.nodes[s.nodes[0]].mesh].primitives[0];
   const position=read(p.attributes.POSITION,Float32Array,5126,'VEC3',3),color=read(p.attributes.COLOR_0,Uint8Array,5121,'VEC4',4),indices=read(p.indices,Uint16Array,5123,'SCALAR',1);
   if(position.length/3!==color.length/4||indices.some(i=>i>=position.length/3))throw Error('Invalid mesh index');
   out.set(s.extras.zoneKey,{name:s.name,position,color,indices});
 }
 return out;
}
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const defaultCamera=()=>({yaw:Math.PI/4,pitch:.68,zoom:5.4,target:[0,.3,0]});
export function adjustCamera(camera,action){
 const c={...camera,target:[...camera.target]};
 switch(action){case 'left':c.yaw-=Math.PI/8;break;case 'right':c.yaw+=Math.PI/8;break;case 'in':c.zoom=clamp(c.zoom*.84,3.5,15);break;case 'out':c.zoom=clamp(c.zoom*1.19,3.5,15);break;case 'reset':return defaultCamera();}
 return c;
}
export function cameraFrame(camera,width,height){
 const a=camera.yaw,b=camera.pitch,aspect=Math.max(1,width)/Math.max(1,height),hw=Math.max(camera.zoom*aspect,camera.zoom*.75),hh=hw/aspect;
 const right=[Math.cos(a),0,-Math.sin(a)],forward=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
 const up=[-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b)];
 const dot=(v,w)=>v.reduce((sum,x,i)=>sum+x*w[i],0),t=camera.target;
 const matrix=new Float32Array([right[0]/hw,up[0]/hh,-forward[0]/40,0,right[1]/hw,up[1]/hh,-forward[1]/40,0,right[2]/hw,up[2]/hh,-forward[2]/40,0,-dot(right,t)/hw,-dot(up,t)/hh,dot(forward,t)/40,1]);
 return {matrix,project(p){const d=p.map((x,i)=>x-t[i]);return {x:(dot(right,d)/hw*.5+.5)*width,y:(.5-dot(up,d)/hh*.5)*height,visible:Math.abs(dot(right,d)/hw)<1&&Math.abs(dot(up,d)/hh)<1}}};
}
const linear=s=>{const c=parseInt(s,16)/255;return Math.round(255*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4))};
function meshBuilder(){
 const pos=[],color=[],idx=[];
 const face=(p,c)=>{const base=pos.length/3;for(const v of p){pos.push(...v);color.push(linear(c.slice(1,3)),linear(c.slice(3,5)),linear(c.slice(5,7)),255)}for(let i=1;i<p.length-1;i++)idx.push(base,base+i,base+i+1)};
 const box=(x,y,z,w,h,d,cs)=>{
   const X=x+w,Y=y+h,Z=z+d, c=Array.isArray(cs)?cs:[cs,cs,cs];
   face([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],c[0]);face([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]],c[2]);face([[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],c[1]);face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],c[2]);face([[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z]],c[1]);face([[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],c[2]);
 };
 const oct=(x,y,z,rx,ry,rz,c)=>{
   const p=[[x,y+ry,z],[x,y-ry,z],[x+rx,y,z],[x,y,z+rz],[x-rx,y,z],[x,y,z-rz]];
   for(let i=2;i<=5;i++){const k=i===5?2:i+1;face([p[0],p[i],p[k]],c[(i-2)%c.length]);face([p[1],p[k],p[i]],c[(i-1)%c.length])}
 };
 return {face,box,oct,finish:()=>({position:new Float32Array(pos),color:new Uint8Array(color),indices:new Uint16Array(idx)})};
}
export function actorMesh(kind){
 const m=meshBuilder(),b=m.box,o=m.oct;
 if(kind==='warden'){
   const iron=['#b0bab9','#64777d','#404b51'], dark=['#3f4a51','#28343a','#20292d'], red=['#ec684b','#b63326','#7d2825'], bronze=['#b49a67','#826b43','#624e32'];
   b(-.33,.02,-.18,.25,.48,.39,dark);b(.08,.02,-.18,.25,.48,.39,dark);
   b(-.38,.48,-.25,.76,.16,.51,bronze);b(-.38,.64,-.22,.76,.58,.44,iron);
   b(-.47,.64,-.29,.94,.11,.57,red);b(-.52,.52,-.14,.20,.52,.31,dark);b(.32,.52,-.14,.20,.52,.31,dark);
   o(0,1.45,0,.30,.32,.29,iron);b(-.19,1.38,.22,.38,.10,.055,dark);
   b(-.39,.69,.20,.22,.65,.10,red);b(-.39,.05,.24,.43,.65,.13,red);
   b(.46,.52,.06,.10,.91,.10,iron);b(.34,.72,.03,.34,.09,.19,bronze);
   b(-.67,.55,.02,.25,.56,.38,bronze);b(-.70,.61,.10,.34,.42,.18,red);
 }else if(kind==='brook_sprite'){
   o(0,.68,0,.47,.62,.47,['#b1e4e9','#6fc9d4','#3b849c']);o(0,1.33,0,.24,.26,.24,['#d3f4ef','#8ecfd4','#579ea9']);
   o(-.47,.75,0,.20,.23,.21,['#9be0e0','#5794ad']);o(.47,.75,0,.20,.23,.21,['#9be0e0','#5794ad']);
 }else if(kind==='wild_boar'){
   const fur=['#9e7051','#76503d','#523a32'];o(0,.58,0,.54,.50,.85,fur);o(0,.55,.70,.41,.32,.46,fur);
   for(const x of [-.36,.20])for(const z of [-.54,.43])b(x,.01,z,.18,.38,.18,['#795141','#62463a','#49332d']);
   o(0,.90,.02,.16,.35,.58,['#634538','#4a3630']);b(-.31,.31,.93,.12,.15,.41,['#e1d2aa','#b9a58a','#948368']);b(.19,.31,.93,.12,.15,.41,['#e1d2aa','#b9a58a','#948368']);
 }else{
   const fur=['#baa98c','#9b8068','#745b4d'];o(0,.43,0,.37,.40,.58,fur);o(0,.39,.51,.27,.25,.37,fur);
   for(const x of [-.22,.10])for(const z of [-.35,.35])b(x,.01,z,.14,.18,.19,fur);
   o(-.21,.78,.37,.14,.24,.12,['#c7a68e','#a78177','#8b6960']);o(.21,.78,.37,.14,.24,.12,['#c7a68e','#a78177','#8b6960']);
   b(-.16,.42,.76,.09,.07,.07,'#372b28');b(.07,.42,.76,.09,.07,.07,'#372b28');
   b(-.06,.2,-.86,.12,.10,.40,['#b29b7d','#987c68','#765d4d']);b(-.23,.2,-1.01,.23,.10,.14,['#b29b7d','#987c68','#765d4d']);
 }
 return m.finish();
}
export function ringMesh(color='#e8482f'){
 const m=meshBuilder();for(let i=0;i<48;i++){const a=i*2*Math.PI/48,b=(i+1)*2*Math.PI/48;const p=(t,r)=>[Math.cos(t)*r,.015,Math.sin(t)*r];m.face([p(a,.72),p(b,.72),p(b,.66),p(a,.66)],color)}return m.finish()
}
export const initialActors=()=>({hero:[-1.5,.14,1.5],enemy:[1.68,.25,-1.68]});
// Prototype meadow trail. Actual coordinates are not a canonical map and are not persisted.
export function walkOnTrail(position,delta){
 const t=clamp(position[0]+delta,-4.25,4.25);return [t,t>=-.15&&t<=1.95?.25:.14,-t];
}
export function canReachEnemy(hero,enemy,range=1.6){return Math.hypot(hero[0]-enemy[0],hero[2]-enemy[2])<=range}
export function approachEnemy(hero,enemy,step=.48){const d=enemy[0]-hero[0];return walkOnTrail(hero,Math.sign(d)*Math.min(Math.abs(d),step))}
export function trailGate(position){return position[0]>=3.9}
export const proposedTransition={from:'whispering_meadows',to:'dark_forest',minLevel:15,basis:'Concept route; canonical level requirement from existing ZoneSeeder'};
export function gateState(level,position){return {atGate:trailGate(position),unlocked:level>=proposedTransition.minLevel,to:proposedTransition.to}};
export function combatPose(t,phase,reduce=false,actors=initialActors()){
 const hero=[...actors.hero],enemy=[...actors.enemy]; if(reduce||phase==='idle')return {hero,enemy,flash:0};
 t=clamp(t,0,1);const l=Math.sin(Math.PI*t),strike=phase==='strike'?l*.95:l*.58;
 const sign=enemy[0]>=hero[0]?1:-1;
 if(phase==='strike'){hero[0]+=strike*sign;hero[2]-=strike*sign;enemy[0]+=.19*l*sign;enemy[2]-=.19*l*sign}
 if(phase==='counter'){enemy[0]-=strike*sign;enemy[2]+=strike*sign;hero[0]-=.16*l*sign;hero[2]+=.16*l*sign}
 return {hero,enemy,flash:l};
}
/** Connected meadow surround: deterministic non-playable environment continuation.
 * Its centre is excluded exactly where the canonical-concept GLB tile already exists.
 * The path visibly extends to the proposed forest gate; this preview only allows
 * traversal on the explicitly bounded central trail, never claims full geography.
 */
export function meadowSurroundMesh(){
 const m=meshBuilder(),N=16;
 const occupied=(x,z)=>x>=-6&&x<6&&z>=-6&&z<6&&Math.abs(x+.5)+Math.abs(z+.5)<9.3;
 let seed=382103;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grass=['#708c53','#789658','#7e9b5c','#83a160','#6e8954'];
 const height=(x,z)=>Math.abs(x+z+1)<=1?.12:.06+Math.max(0,Math.hypot(x+.5,z+.5)-6)*.025;
 for(let z=-N;z<N;z++)for(let x=-N;x<N;x++){
   if(occupied(x,z))continue;const y=height(x,z),trail=Math.abs(x+z+1)<=1;
   const c=trail?'#c1af72':grass[Math.floor(random()*grass.length)];
   m.face([[x,y,z],[x+1,y,z],[x+1,y,z+1],[x,y,z+1]],c);
   const neighboring=[[[x,y,z],[x+1,y,z],x,z-1],[[x+1,y,z],[x+1,y,z+1],x+1,z],[[x+1,y,z+1],[x,y,z+1],x,z+1],[[x,y,z+1],[x,y,z],x-1,z]];
   for(const [a,b,nx,nz] of neighboring){const h=height(nx,nz);if(occupied(nx,nz))m.face([a,b,[b[0],-1.6,b[2]],[a[0],-1.6,a[2]]],'#607b4b');else if(h<y-.001)m.face([a,b,[b[0],h,b[2]],[a[0],h,a[2]]],'#607b4b')}
   if(trail||random()>.16||Math.abs(x+z+1)<2.8)continue;
   if(random()>.20){const tx=x+.5,tz=z+.5,scale=.75+random()*.55;
     m.box(tx-.065,y,tz-.065,.13,.38*scale,.13,['#91704a','#674e35','#564531']);
     m.oct(tx,y+.75*scale,tz,.57*scale,.67*scale,.57*scale,['#8ca76b','#698b52','#517544','#42613c']);
     m.oct(tx,y+1.19*scale,tz,.40*scale,.62*scale,.40*scale,['#a4b77b','#769959','#577d47','#43643d']);
   } else m.oct(x+.42,y+.1,z+.57,.23,.18,.20,['#b0aa83','#858967','#666f58']);
 }
 return m.finish();
}

/** Hand-authored plank bridge across the central river, on the traversable trail. */
export function bridgeMesh(){
 const m=meshBuilder(),point=(t,s,y)=>[t+s,y,-t+s];
 const slab=(t0,t1,s0,s1,b,h,colors)=>{
   const c=(t,s,y)=>point(t,s,y);
   m.face([c(t0,s0,h),c(t1,s0,h),c(t1,s1,h),c(t0,s1,h)],colors[0]);
   m.face([c(t0,s0,b),c(t1,s0,b),c(t1,s0,h),c(t0,s0,h)],colors[1]);
   m.face([c(t0,s1,b),c(t1,s1,b),c(t1,s1,h),c(t0,s1,h)],colors[2]);
   m.face([c(t0,s0,b),c(t0,s1,b),c(t0,s1,h),c(t0,s0,h)],colors[1]);
   m.face([c(t1,s0,b),c(t1,s1,b),c(t1,s1,h),c(t1,s0,h)],colors[2]);
 };
 const c=['#af8a54','#755a35','#82623d'];
 for(let i=0;i<10;i++){const t=-.20+i*.23;slab(t,t+.225,-.42,.42,.11,.24,i%2===0?c:['#bb9861','#775a37','#8b6940'])}
 for(const s of [-.46,.46]){slab(-.2,2.1,s-.045,s+.045,.24,.45,c);for(const t of [-.15,.68,1.49,2.03])slab(t,t+.09,s-.055,s+.055,.20,.66,c)}
 return m.finish();
}
