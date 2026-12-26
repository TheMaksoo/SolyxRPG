/** Proposed two-region lane graph. This is display-side movement only; any
 * authenticated route/zone/encounter still requires the authoritative game.
 * Sample the original transformed Blender surfaces, not invented heightmaps. */
import {buildHeightIndex} from './blender-world.mjs';
import {createMeadowNavigation} from './meadow-navigation.mjs';
const trailX=y=>-7+4*Math.sin(y*.068)+1.4*Math.sin(y*.15);
const brookX=y=>13+4.3*Math.sin(y*.09+1)+1.4*Math.cos(y*.18);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export const FOREST_LEVEL=15;
export const playableZones=['whispering_meadows','dark_forest'];
export function joinAuthoredWorlds(meadow,forest){
 const edge=w=>{
  const points=new Map();for(const p of w.parts.filter(x=>x.name.startsWith('Terrain / ')))for(let i=0;i<p.position.length;i+=3){const [x,y,z]=p.position.subarray(i,i+3);if(Math.abs(z+36)<1e-4)points.set(x.toFixed(5),y)}return points};
 const a=edge(meadow),b=edge(forest);if(a.size!==73||b.size!==73||[...a].some(([x,y])=>!b.has(x)||Math.abs(b.get(x)-y)>1e-4))throw Error('Authored world seam mismatch');
 const bounds={min:meadow.bounds.min.map((x,i)=>Math.min(x,forest.bounds.min[i])),max:meadow.bounds.max.map((x,i)=>Math.max(x,forest.bounds.max[i]))};
 return {parts:[...meadow.parts,...forest.parts],waypoints:{...meadow.waypoints,...forest.waypoints},bounds,nodeCount:meadow.nodeCount+forest.nodeCount,seamVertices:a.size};
}
export function createConnectedNavigation(meadow,forest){
 const combined=joinAuthoredWorlds(meadow,forest),old=createMeadowNavigation(meadow),wp=forest.waypoints;
 const ground=buildHeightIndex(combined.parts.filter(p=>p.name.startsWith('Terrain / ')));
 const crossing=wp.Waypoint_ForestBrookCrossing;
 if(!crossing||!wp.Waypoint_ForestEntrance||!wp.Waypoint_FirewatchShrine||!wp.Waypoint_RuinedKeep||!wp.Waypoint_NorthernTrail)throw Error('Missing authored forest waypoints');
 const deckArea=(x,z)=>Math.abs(x-crossing[0])<3.12&&Math.abs(z-crossing[2])<.77;
 const isDeck=(p,a,b,c)=>['Forest | wood','Forest | woodDark'].includes(p.material)&&[a,b,c].every(x=>Math.abs(x[0]-crossing[0])<3.15&&Math.abs(x[2]-crossing[2])<1.005)&&Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])<.005;
 const deck=buildHeightIndex(forest.parts.filter(p=>['Forest | wood','Forest | woodDark'].includes(p.material)),{filter:isDeck});
 const obstacles=buildHeightIndex(combined.parts.filter(p=>!p.name.startsWith('Terrain / ')&&!['Cold Brook','Forest brook continuation'].includes(p.name)&&!['Brook ripple','Long grass','Wildflower cream','Wildflower rust','Forest | fern','Forest | brook','Forest | ripple'].includes(p.material)),{filter:(p,a,b,c)=>!isDeck(p,a,b,c)});
 function heightAt(x,z){const g=ground.sample(x,z);if(g===null)return null;let d=deckArea(x,z)?deck.sample(x,z):null;if(d===null&&deckArea(x,z))for(const ox of [-.04,.04,-.08,.08]){d=deck.sample(x+ox,z);if(d!==null)break}return {y:d===null?g:Math.max(g,d),deck:d!==null&&d>g+.035,ground:g}}
 function sample(x,z,check=true){
  if(z>=-34)return old.sample(x,z,check);
  if(x<-42||x>42||z<-106)return null;const h=heightAt(x,z);if(!h)return null;
  if(!h.deck&&Math.abs(x-brookX(-z))<1.63)return null;
  if(check)for(const [dx,dz] of [[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22]]){const a=heightAt(x+dx,z+dz);if(!a)return null;if(!a.deck&&Math.abs(x+dx-brookX(-z-dz))<1.47)return null;if(obstacles.sampleAll(x+dx,z+dz).some(y=>y>a.y+.19&&y<a.y+2.25))return null}
  return [x,h.y+.035,z];
 }
 function safeSegment(a,b){const n=Math.max(1,Math.ceil(distance(a,b)/.23));let prev=a;for(let i=1;i<=n;i++){const f=i/n,p=sample(a[0]+(b[0]-a[0])*f,a[2]+(b[2]-a[2])*f);if(!p)return false;const deckStep=(heightAt(prev[0],prev[2])?.deck||heightAt(p[0],p[2])?.deck)&&Math.abs(p[2]-crossing[2])<.77; if(Math.abs(p[1]-prev[1])>(deckStep?1.05:.78))return false;prev=p}return true}
 // Gate to northern road. Keep every continuation point on actual terrain,
 // including the shared seam, and avoid collisions via a bounded lateral search.
 const gate=old.positions.gate,layers=[[{p:gate,cost:0,source:-1}]];
 for(let z=gate[2]-.5;z>=-104;z-=.5){const options=[];for(let i=-13;i<=13;i++){const offset=i*.29,p=sample(trailX(-z)+offset,z);if(!p)continue;let best=Infinity,source=-1;for(const [j,prev] of layers.at(-1).entries()){if(distance(prev.p,p)>1.3||!safeSegment(prev.p,p))continue;const c=prev.cost+distance(prev.p,p)+Math.abs(offset)*.12;if(c<best){best=c;source=j}}if(source>=0)options.push({p,cost:best,source})}if(!options.length)throw Error('Forest road blocked near z='+z);layers.push(options)}
 let cursor=layers.at(-1).reduce((b,p,i)=>p.cost<layers.at(-1)[b].cost?i:b,0),road=[];for(let i=layers.length-1;i>=0;i--){const a=layers[i][cursor];road.push(a.p);cursor=a.source}road.reverse();
 const closest=(list,target)=>list.reduce((best,p,i)=>distance(p,target)<distance(list[best],target)?i:best,0);
 const ruinJ=closest(road,[trailX(77),0,-77]),bridgeJ=closest(road,[trailX(92),0,-92]);
 // Bounded field A* around the ruin and forest bridge. Validate complete edges.
 function fieldPath(start,end,{minX,maxX,minZ,maxZ}){
  const step=.5,key=(x,z)=>x+','+z,grid=new Map(),get=(x,z)=>{const k=key(x,z);if(!grid.has(k))grid.set(k,sample(x*step,z*step));return grid.get(k)};
  const near=p=>{let list=[];for(let x=Math.round(p[0]/step)-2;x<=Math.round(p[0]/step)+2;x++)for(let z=Math.round(p[2]/step)-2;z<=Math.round(p[2]/step)+2;z++){const q=get(x,z);if(q&&safeSegment(p,q))list.push({x,z,q})}return list};
  const starts=near(start),goals=near(end),goal=new Set(goals.map(e=>key(e.x,e.z)));if(!starts.length||!goals.length)throw Error('Forest branch endpoint blocked');
  const open=[],cost=new Map(),parent=new Map(),h=q=>distance(q,end);
  for(const a of starts){const k=key(a.x,a.z),g=distance(start,a.q);open.push({...a,g,f:g+h(a.q)});cost.set(k,g);parent.set(k,null)}
  while(open.length){open.sort((a,b)=>a.f-b.f);const a=open.shift(),k=key(a.x,a.z);if(a.g>cost.get(k)+1e-6)continue;if(goal.has(k)){const list=[];let c=k;while(c){const [x,z]=c.split(',').map(Number);list.push(get(x,z));c=parent.get(c)}return [start,...list.reverse(),end]}
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=a.x+dx,z=a.z+dz;if(x*step<minX||x*step>maxX||z*step<minZ||z*step>maxZ)continue;const p=get(x,z);if(!p||!safeSegment(a.q,p))continue;const kk=key(x,z),g=a.g+distance(a.q,p);if(g>=(cost.get(kk)??Infinity))continue;cost.set(kk,g);parent.set(kk,k);open.push({x,z,q:p,g,f:g+h(p)})}
  }throw Error('No safe forest branch route');
 }
 const nearestSafe=(target,radius=2)=>{let candidates=[];for(let dx=-radius;dx<=radius;dx+=.25)for(let dz=-radius;dz<=radius;dz+=.25){const p=sample(target[0]+dx,target[2]+dz);if(p)candidates.push(p)}if(!candidates.length)throw Error('No safe approach to authored waypoint');return candidates[closest(candidates,target)]};
 const ruinApproach=nearestSafe(wp.Waypoint_RuinedKeep,2.5),ruins=fieldPath(road[ruinJ],ruinApproach,{minX:-24,maxX:Math.max(road[ruinJ][0]+2,-2),minZ:-81,maxZ:-73});
 const west=nearestSafe([crossing[0]-3.2,0,crossing[2]],.5),east=nearestSafe([crossing[0]+3.12,0,crossing[2]],.5),forestBridge=fieldPath(road[bridgeJ],west,{minX:road[bridgeJ][0]-2,maxX:crossing[0]-1.5,minZ:-96,maxZ:-88});
 // Exact bridge centerline; don't let the path planner 'swim' off the deck.
 const startDeck=sample(crossing[0]-2.75,crossing[2]),endDeck=sample(crossing[0]+2.75,crossing[2]);if(!startDeck||!endDeck)throw Error('Forest bridge deck missing');
 const append=p=>{if(!p||!safeSegment(forestBridge.at(-1),p))throw Error('Forest bridge route blocked at '+JSON.stringify(p));forestBridge.push(p)};
 append(startDeck);for(let i=1;i<=22;i++)append(sample(startDeck[0]+(endDeck[0]-startDeck[0])*i/22,crossing[2]));append(east);
 const route={...old.route,road,ruins,forestBridge},links=[['main',old.junctionIndex,'bridge',0],['main',old.route.main.length-1,'road',0],['road',ruinJ,'ruins',0],['road',bridgeJ,'forestBridge',0]];
 const point=loc=>route[loc?.lane]?.[loc.index]??null;
 const locKey=loc=>loc.lane+':'+loc.index,fromKey=k=>{const [lane,index]=k.split(':');return {lane,index:Number(index)}};
 const isForest=loc=>['ruins','forestBridge'].includes(loc.lane)||loc.lane==='road'&&point(loc)?.[2]<-36;
 const requiresGate=loc=>loc.lane==='road'&&loc.index>0||['ruins','forestBridge'].includes(loc.lane);
 const zoneFor=loc=>isForest(loc)?'dark_forest':'whispering_meadows';
 function valid(loc,level=FOREST_LEVEL){return Boolean(point(loc))&&(!requiresGate(loc)||level>=FOREST_LEVEL)}
 function neighbors(loc,level){const out=[];for(const d of [-1,1]){const n={lane:loc.lane,index:loc.index+d};if(valid(n,level))out.push(n)}for(const [a,i,b,j] of links){let n=null;if(loc.lane===a&&loc.index===i)n={lane:b,index:j};else if(loc.lane===b&&loc.index===j)n={lane:a,index:i};if(n&&valid(n,level))out.push(n)}return out}
 function pathBetween(start,end,level=FOREST_LEVEL){if(!valid(start,level)||!valid(end,level))return null;const first=locKey(start),target=locKey(end),pending=[start],parents=new Map([[first,null]]);for(let i=0;i<pending.length;i++){const a=pending[i],k=locKey(a);if(k===target){const path=[];let c=k;while(c!==first){path.push(fromKey(c));c=parents.get(c)}return path.reverse()}for(const b of neighbors(a,level)){const n=locKey(b);if(!parents.has(n)){parents.set(n,k);pending.push(b)}}}return null}
 function checkpoint(name){if(name==='forestEntrance')return {lane:'road',index:closest(road,wp.Waypoint_ForestEntrance)};if(name==='shrine')return {lane:'road',index:closest(road,wp.Waypoint_FirewatchShrine)};if(name==='forestEncounter')return {lane:'road',index:closest(road,[trailX(41),0,-41])};if(name==='ruins')return {lane:'ruins',index:ruins.length-1};if(name==='forestBridge')return {lane:'forestBridge',index:forestBridge.length-1};if(name==='north')return {lane:'road',index:road.length-1};return old.checkpoint(name)}
 function step(loc,delta,level){let index=loc.index+Math.sign(delta),lane=loc.lane;if(index<0&&lane!=='main'){const link=links.find(([, ,b,j])=>b===lane&&j===0);if(link){lane=link[0];index=Math.max(0,link[1]-1)}}else if(index>=route[lane].length&&lane==='main'&&delta>0){lane='road';index=1}const next={lane,index};return valid(next,level)?next:loc}
 return {combined,route,point,sample,safeSegment,pathBetween,step,checkpoint,zoneFor,requiresGate,valid,links,gateState:(loc,level)=>({atGate:loc.lane==='main'&&loc.index>=route.main.length-3||loc.lane==='road'&&loc.index===0,unlocked:level>=FOREST_LEVEL}),positions:{...old.positions,forestEntrance:point(checkpoint('forestEntrance')),shrine:point(checkpoint('shrine')),forestEncounter:point(checkpoint('forestEncounter')),ruins:point(checkpoint('ruins')),forestBridge:point(checkpoint('forestBridge')),north:point(checkpoint('north'))}};
}
