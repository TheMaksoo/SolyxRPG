/** Bounded frontend-only navigation lanes for the approved Blender scene.
 * Actual transformed terrain triangles determine height. Walkable lanes are
 * tested against water and solid prop geometry; no production navmesh claim.
 */
import {buildHeightIndex} from './blender-world.mjs';
const planPathX=y=>-7+4*Math.sin(y*.068)+1.4*Math.sin(y*.15);
const planRiverX=y=>13+4.3*Math.sin(y*.09+1)+1.4*Math.cos(y*.18);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export function createMeadowNavigation(world){
 const waypoint=world.waypoints,spawn=waypoint.Waypoint_Spawn,exit=waypoint.Waypoint_DarkForestExit,brook=waypoint.Waypoint_BrookCrossing,camp=waypoint.Waypoint_Camp;
 if(!spawn||!exit||!brook||!camp)throw Error('Missing authored waypoints');
 const ground=buildHeightIndex(world.parts.filter(p=>p.name==='Terrain / Whispering Meadows'));
 const deckArea=(x,z)=>Math.abs(x-brook[0])<3.0&&Math.abs(z-brook[2])<1.02;
 const isDeck=(part,a,b,c)=>['Rough oak plank','Dark structural oak'].includes(part.material)&&[a,b,c].every(p=>deckArea(p[0],p[2])&&p[1]>.4&&p[1]<.82);
 const deck=buildHeightIndex(world.parts.filter(p=>['Rough oak plank','Dark structural oak'].includes(p.material)),{filter:isDeck});
 const obstacles=buildHeightIndex(world.parts.filter(p=>!['Terrain / Whispering Meadows','Cold Brook'].includes(p.name)&&!['Brook ripple','Long grass','Wildflower cream','Wildflower rust'].includes(p.material)),{filter:(p,a,b,c)=>!isDeck(p,a,b,c)});
 const heightAt=(x,z)=>{
   const h=ground.sample(x,z);if(h===null)return null;
   // 2cm gaps between authentic planks are safely stepped over.
   let d=deck.sample(x,z);
   if(d===null&&deckArea(x,z))for(const ox of [-.045,.045,-.09,.09]){const temp=deck.sample(x+ox,z);if(temp!==null){d=temp;break}}
   return {y:d===null?h:Math.max(h,d),deck:d!==null&&d>h+.05,ground:h}
 };
 function sample(x,z,check=true){
   const h=heightAt(x,z);if(!h||x<-42||x>42||z<-34||z>34)return null;
   if(!h.deck&&Math.abs(x-planRiverX(-z))<1.63)return null;
   if(check)for(const [dx,dz] of [[0,0],[.23,0],[-.23,0],[0,.23],[0,-.23]]){
     const near=heightAt(x+dx,z+dz);if(!near)return null;
     if(obstacles.sampleAll(x+dx,z+dz).some(y=>y>near.y+.19&&y<near.y+2.25))return null;
     if(!near.deck&&Math.abs((x+dx)-planRiverX(-(z+dz)))<1.49)return null;
   }
   return [x,h.y+.035,z];
 }
 function safeSegment(a,b){
   const n=Math.max(1,Math.ceil(dist(a,b)/.23));let previous=a;
   for(let i=1;i<=n;i++){
     const x=a[0]+(b[0]-a[0])*i/n,z=a[2]+(b[2]-a[2])*i/n,p=sample(x,z);
     if(!p||Math.abs(p[1]-previous[1])>.78)return false;previous=p;
   }return true
 }
 // Solve a complete lane through all trail slices instead of greedily
 // stepping into an obstacle. A small lateral detour around camp is allowed.
 let layers=[];
 for(let z=spawn[2];z>=exit[2]-.001;z-=.5){
   const center=planPathX(-z),options=[];
   for(let i=-14;i<=14;i++){const dx=i*.3,p=sample(center+dx,z);if(!p)continue;
     if(layers.length===0){options.push({p,cost:Math.abs(dx)*4,source:-1});continue}
     const previous=layers.at(-1);let best=Infinity,source=-1;
     for(let k=0;k<previous.length;k++){const prev=previous[k];if(dist(prev.p,p)>1.3||!safeSegment(prev.p,p))continue;const c=prev.cost+dist(prev.p,p)+Math.abs(dx)*.11;if(c<best){best=c;source=k}}
     if(source>=0)options.push({p,cost:best,source});
   }
   if(!options.length)throw Error('Main trail blocked near z='+z);
   layers.push(options)
 }
 let cursor=layers.at(-1).reduce((best,e,i)=>e.cost<layers.at(-1)[best].cost?i:best,0);
 const main=[];for(let i=layers.length-1;i>=0;i--){const e=layers[i][cursor];main.push(e.p);cursor=e.source}main.reverse();
 const junctionIndex=main.reduce((best,p,i)=>Math.abs(p[2]-brook[2])<Math.abs(main[best][2]-brook[2])?i:best,0),junction=main[junctionIndex];
 // A* on a half-unit corridor through the field. All edges independently
 // sample actual surface and obstacle geometry, not just node candidates.
 function fieldPath(start,target){
   const step=.5,minX=Math.floor((Math.min(start[0],target[0])-4)/step),maxX=Math.ceil((Math.max(start[0],target[0])+4)/step),minZ=-14,maxZ=10,key=(x,z)=>x+','+z;
   const grid=new Map(),get=(x,z)=>{const k=key(x,z);if(!grid.has(k))grid.set(k,sample(x*step,z*step));return grid.get(k)};
   const near=p=>{let list=[];for(let x=Math.round(p[0]/step)-2;x<=Math.round(p[0]/step)+2;x++)for(let z=Math.round(p[2]/step)-2;z<=Math.round(p[2]/step)+2;z++){const q=get(x,z);if(q&&safeSegment(p,q))list.push({x,z,q})}return list.sort((a,b)=>dist(p,a.q)-dist(p,b.q))};
   const starts=near(start),ends=near(target),goal=new Map(ends.map(e=>[key(e.x,e.z),e]));if(!starts.length||!ends.length)throw Error('Bridge approach endpoints blocked');
   const open=[],cost=new Map(),parent=new Map(),heur=q=>dist(q,target);
   for(const s of starts){const k=key(s.x,s.z),g=dist(start,s.q);open.push({...s,g,f:g+heur(s.q)});cost.set(k,g);parent.set(k,null)}
   const deltas=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
   while(open.length){open.sort((a,b)=>a.f-b.f);const a=open.shift(),ak=key(a.x,a.z);if(a.g>cost.get(ak)+1e-6)continue;
     if(goal.has(ak)){const list=[];let k=ak;while(k){const [x,z]=k.split(',').map(Number);list.push(get(x,z));k=parent.get(k)}return [start,...list.reverse(),target]}
     for(const [dx,dz] of deltas){const x=a.x+dx,z=a.z+dz;if(x<minX||x>maxX||z<minZ||z>maxZ)continue;const p=get(x,z);if(!p||!safeSegment(a.q,p))continue;const k=key(x,z),g=a.g+dist(a.q,p)+Math.abs(p[2]-brook[2])*.018;if(g>=(cost.get(k)??Infinity))continue;cost.set(k,g);parent.set(k,ak);open.push({x,z,q:p,g,f:g+heur(p)})}
   }throw Error('No walkable bridge approach in authored geometry')
 }
 const west=sample(brook[0]-3.25,brook[2]),east=sample(brook[0]+3.25,brook[2]);if(!west||!east)throw Error('Brook approaches invalid');
 const bridge=fieldPath(junction,west);
 const segments=Math.ceil((east[0]-west[0])/.27);
 for(let i=1;i<=segments;i++){const x=west[0]+(east[0]-west[0])*i/segments,p=sample(x,brook[2]);if(!p||!safeSegment(bridge.at(-1),p))throw Error('Bridge crossing blocked near x='+x+' point='+JSON.stringify(p)+' prev='+JSON.stringify(bridge.at(-1))+' heights='+JSON.stringify(heightAt(x,brook[2]))+' props='+JSON.stringify(obstacles.sampleAll(x,brook[2])));bridge.push(p)}
 const route={main,bridge};
 function checkpoint(name){
   if(name==='spawn')return {lane:'main',index:0};
   if(name==='gate')return {lane:'main',index:main.length-1};
   if(name==='bridge')return {lane:'bridge',index:bridge.length-1};
   if(name==='crossing')return {lane:'bridge',index:bridge.findIndex(p=>p[0]>=brook[0])};
   const target=name==='camp'?camp:[spawn[0],spawn[1],spawn[2]-4.1];let index=main.reduce((best,p,i)=>dist(p,target)<dist(main[best],target)?i:best,0);
   return {lane:'main',index}
 }
 const point=loc=>route[loc.lane]?.[loc.index]||main[0];
 function pathBetween(a,b){
   const walk=(from,to)=>Array.from({length:Math.abs(to-from)},(_,i)=>from+Math.sign(to-from)*(i+1));
   if(a.lane===b.lane)return walk(a.index,b.index).map(index=>({lane:a.lane,index}));
   if(a.lane==='main')return [...walk(a.index,junctionIndex).map(index=>({lane:'main',index})),{lane:'bridge',index:0},...walk(0,b.index).map(index=>({lane:'bridge',index}))];
   return [...walk(a.index,0).map(index=>({lane:'bridge',index})),{lane:'main',index:junctionIndex},...walk(junctionIndex,b.index).map(index=>({lane:'main',index}))];
 }
 function step(loc,delta){const index=Math.max(0,Math.min(route[loc.lane].length-1,loc.index+Math.sign(delta)));return {lane:loc.lane,index}}
 return {route,point,pathBetween,step,sample,safeSegment,checkpoint,junctionIndex,groundCount:ground.triangleCount,deckCount:deck.triangleCount,gateState:(loc,level)=>({atGate:loc.lane==='main'&&loc.index>=main.length-3,unlocked:level>=15}),positions:{spawn:point(checkpoint('spawn')),camp:point(checkpoint('camp')),gate:point(checkpoint('gate')),bridge:point(checkpoint('bridge')),crossing:point(checkpoint('crossing'))}};
}
