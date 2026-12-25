import {parseTerrainGLB} from './scene-core.mjs';
import {parseBlenderWorldGLB} from './blender-world.mjs';
import {createMeadowNavigation} from './meadow-navigation.mjs';
import {createWorldRenderer} from './scene-renderer-v004.mjs';
import {terrainArt} from './world-art.mjs';
import {zoneFixtures,monsters,initDemo,attack,recover} from './zones.mjs';
const el4=id=>document.getElementById(id);
let worldRenderer=null,nav4=null,mode4='Loading authored terrain',state4=initDemo(),rows4=zoneFixtures(state4.level),current4=rows4[0],selected4=current4,hero4=null,enemy4=null,busy4=false,auto4=false,timer4=null,epoch4=0,logs4=['Loading map.'];
const delay4=ms=>new Promise(r=>setTimeout(r,ms));
function say4(msg){logs4.unshift(msg);el4('notice').textContent=msg;el4('events').replaceChildren(...logs4.slice(0,3).map(s=>{const p=document.createElement('p');p.textContent=s;return p}))}
function ratio4(a,b){return Math.max(0,Math.min(100,a/b*100))+'%'}
const active4=()=>selected4.zone.id===current4.zone.id, ready4=()=>!!nav4&&active4();
function showTag4(id,p,show){const t=el4(id);t.hidden=!p||!p.visible||!show;if(!t.hidden){t.style.left=p.x+'px';t.style.top=p.y+'px'}}
function updateTags4(p){showTag4('hero-tag',p?.hero,state4.playerHp>0);showTag4('enemy-tag',p?.enemy,state4.monsterHp>0);showTag4('gate-tag',p?.gate,active4());showTag4('brook-tag',p?.brook,active4()&&(!p?.hero||!p?.brook||Math.hypot(p.hero.x-p.brook.x,p.hero.y-p.brook.y)>94))}
function fallback4(message){worldRenderer?.dispose();worldRenderer=null;mode4='Actual map fallback · '+message;el4('world').hidden=true;updateTags4(null);render4()}
function updateScene4(){
 if(worldRenderer&&nav4){worldRenderer.setRegion(selected4.zone.key);worldRenderer.setCombat({show:active4(),enemyId:monsters[state4.index].key,playerHp:state4.playerHp,enemyHp:state4.monsterHp,heroPosition:nav4.point(hero4),enemyPosition:nav4.point(enemy4),gatePosition:nav4.positions.gate,brookPosition:nav4.positions.crossing})}
 else if(mode4.startsWith('Actual map fallback')){
   el4('meadows-fallback').hidden=!active4();el4('fallback').hidden=active4();
   if(!active4())el4('fallback-terrain').innerHTML=terrainArt(selected4.zone.key);
   el4('hero-tag').hidden=true;el4('gate-tag').hidden=true;el4('brook-tag').hidden=true;
   el4('enemy-tag').hidden=!ready4();if(ready4()){el4('enemy-tag').style.left='68%';el4('enemy-tag').style.top='49%'}
 }
}
function render4(){
 const m=monsters[state4.index],active=active4(),ready=ready4();
 el4('region-name').textContent=selected4.zone.name;el4('region-meta').textContent=selected4.zone.danger.toUpperCase()+' · LV '+selected4.zone.min_level+'+';
 el4('mode').textContent=mode4+(active?'':' · CONCEPT INSPECT ONLY');
 el4('hero-hp').textContent=state4.playerHp+' / '+state4.playerMaxHp;el4('status-hp').textContent=state4.playerHp+' / '+state4.playerMaxHp+' HP';el4('status-hp-bar').style.width=ratio4(state4.playerHp,state4.playerMaxHp);el4('hero-bar').style.width=ratio4(state4.playerHp,state4.playerMaxHp);el4('enemy-name').textContent=m.name;el4('enemy-hp').textContent=state4.monsterHp+' / '+m.hp;el4('enemy-bar').style.width=ratio4(state4.monsterHp,m.hp);el4('objective').textContent=Math.min(5,state4.kills)+' / 5';el4('objective-bar').style.width=ratio4(state4.kills,5);el4('gold').textContent=state4.gold;el4('xp').textContent=state4.xp;
 for(const id of ['attack','skill'])el4(id).disabled=busy4||!ready||state4.playerHp<=0;
 el4('rest').disabled=busy4||!ready;el4('auto').disabled=!ready||state4.playerHp<=0;el4('auto').setAttribute('aria-pressed',String(auto4));el4('auto-label').textContent=auto4?'Auto on':'Auto off';
 for(const id of ['walk-west','walk-east','go-spawn','go-bridge','go-gate'])el4(id).disabled=busy4||!ready||auto4||state4.playerHp<=0;
 for(const id of ['cam-left','cam-right','cam-in','cam-out','cam-reset','cam-overview'])el4(id).disabled=!worldRenderer;
 updateScene4()
}
function stop4(){auto4=false;if(timer4){clearInterval(timer4);timer4=null}}
const distance4=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
async function traverse4(destination,token,{stopInRange=false}={}){
 const path=nav4.pathBetween(hero4,destination);
 for(const loc of path){
   if(token!==epoch4)return false;
   if(stopInRange&&distance4(nav4.point(hero4),nav4.point(enemy4))<=1.45)return true;
   hero4=loc;render4();await delay4(58);
 }return token===epoch4;
}
function gateNotice4(){
 const g=nav4.gateState(hero4,state4.level);
 if(g.atGate)return g.unlocked?'Forest gate reached; server connection required.':'Dark Forest gate · requires level 15.';
 if(hero4.lane==='bridge'&&hero4.index===nav4.route.bridge.length-1)return 'Brook crossed on the actual oak bridge.';
 return 'Walking the validated '+(hero4.lane==='main'?'main trail.':'brook route.')
}
function walk4(delta){if(!ready4()||busy4||auto4||state4.playerHp<=0)return;hero4=nav4.step(hero4,delta);say4(gateNotice4());render4()}
async function go4(destination){
 if(!ready4()||busy4||auto4||state4.playerHp<=0)return;busy4=true;const token=++epoch4;render4();say4('Following validated route…');try{if(await traverse4(destination,token))say4(gateNotice4())}finally{if(token===epoch4){busy4=false;render4()}}
}
async function turn4(heavy=false){
 if(!ready4()||busy4||state4.playerHp<=0)return;busy4=true;const token=++epoch4;render4();
 try{
   if(distance4(nav4.point(hero4),nav4.point(enemy4))>1.45){say4('Approaching encounter along the validated trail.');if(!await traverse4(enemy4,token,{stopInRange:true}))return}
   if(token!==epoch4)return;worldRenderer?.animate('strike');await delay4(190);if(token!==epoch4)return;
   const before=state4;state4=attack(state4,heavy);render4();say4(state4.last);
   if(state4.playerHp<before.playerHp){await delay4(220);if(token!==epoch4)return;worldRenderer?.animate('counter')}
   await delay4(260)
 }finally{if(token===epoch4){busy4=false;if(state4.playerHp<=0)stop4();render4()}}
}
async function camp4(){if(!ready4()||busy4)return;stop4();busy4=true;const token=++epoch4;render4();say4('Returning to the camp approach.');try{if(await traverse4(nav4.checkpoint('camp'),token)){state4=recover(state4);say4(state4.last)}}finally{if(token===epoch4){busy4=false;render4()}}}
function buildMap4(){const list=el4('region-list');list.replaceChildren();for(const row of rows4){const b=document.createElement('button'),name=document.createElement('span'),gate=document.createElement('small');b.type='button';name.textContent=row.zone.name;gate.textContent=row.zone.id===current4.zone.id?'Here':row.unlocked?'Available':'Lv '+row.zone.min_level;b.setAttribute('aria-pressed',String(selected4.zone.id===row.zone.id));b.append(name,gate);b.addEventListener('click',()=>{if(busy4)return;stop4();selected4=row;buildMap4();render4();say4(active4()?'Returned to actual meadow.':'Inspecting older concept asset for '+row.zone.name+' · Lv '+row.zone.min_level+' required.');list.querySelector('[aria-pressed=true]')?.focus()});list.append(b)}}
function map4(open){el4('world-drawer').hidden=!open;el4('open-map').setAttribute('aria-expanded',String(open));if(open){stop4();render4();el4('close-map').focus()}else el4('open-map').focus()}
el4('open-map').addEventListener('click',()=>map4(el4('world-drawer').hidden));el4('close-map').addEventListener('click',()=>map4(false));el4('return-meadow').addEventListener('click',()=>{if(busy4)return;selected4=current4;buildMap4();render4();map4(false);say4('Returned to actual meadow.')});
el4('attack').addEventListener('click',()=>turn4());el4('skill').addEventListener('click',()=>turn4(true));el4('rest').addEventListener('click',camp4);
el4('auto').addEventListener('click',()=>{if(auto4){stop4();say4('Auto combat paused.')}else if(ready4()&&state4.playerHp>0){auto4=true;say4('Auto combat active — sequential turns.');timer4=setInterval(()=>turn4(),1200);turn4()}render4()});
el4('camera-toggle').addEventListener('click',()=>{const b=el4('camera-toggle'),panel=b.closest?.('.camera');const open=b.getAttribute?.('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));panel?.setAttribute('data-expanded',String(open));b.textContent=open?'Camera ▴':'Camera ▾'});
for(const [id,action] of Object.entries({'cam-left':'left','cam-right':'right','cam-in':'in','cam-out':'out','cam-reset':'reset','cam-overview':'overview'}))el4(id).addEventListener('click',()=>worldRenderer?.camera(action));
el4('walk-west').addEventListener('click',()=>walk4(-1));el4('walk-east').addEventListener('click',()=>walk4(1));for(const [id,dest] of Object.entries({'go-spawn':'spawn','go-bridge':'bridge','go-gate':'gate'}))el4(id).addEventListener('click',()=>{if(nav4)go4(nav4.checkpoint(dest))});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!el4('world-drawer').hidden){map4(false);return}if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return;const keys={'1':'attack','2':'skill','3':'auto','4':'rest','q':'cam-left','e':'cam-right','+':'cam-in','=':'cam-in','-':'cam-out','0':'cam-reset','o':'cam-overview','a':'walk-west','d':'walk-east','m':'open-map','b':'go-bridge','g':'go-gate'};if(keys[e.key.toLowerCase()]){e.preventDefault();el4(keys[e.key.toLowerCase()]).click()}});
let pointer4=null;el4('world').addEventListener('pointerdown',e=>{pointer4={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,dragged:false};el4('world').setPointerCapture(e.pointerId)});
el4('world').addEventListener('pointermove',e=>{if(pointer4?.id!==e.pointerId)return;if(Math.hypot(e.clientX-pointer4.sx,e.clientY-pointer4.sy)>7)pointer4.dragged=true;if(pointer4.dragged)worldRenderer?.drag(e.clientX-pointer4.x,e.clientY-pointer4.y);pointer4.x=e.clientX;pointer4.y=e.clientY});
el4('world').addEventListener('pointerup',e=>{if(pointer4?.id!==e.pointerId)return;if(!pointer4.dragged&&ready4()&&!busy4&&!auto4){const r=el4('world').getBoundingClientRect(),loc=worldRenderer?.pick(e.clientX-r.left,e.clientY-r.top,nav4.route);if(loc)go4(loc);else say4('Select a validated trail point or waypoint.')}pointer4=null});for(const n of ['pointercancel','lostpointercapture'])el4('world').addEventListener(n,()=>pointer4=null);
window.addEventListener('pagehide',()=>{stop4();epoch4++;worldRenderer?.dispose()});
async function rawMeadow4(){/*MEADOW_BYTES*/const r=await fetch(new URL('./whispering-meadows.glb.gz',import.meta.url));if(!r.ok)throw Error('Approved Blender asset unavailable');return await r.arrayBuffer()}
async function legacy4(){/*LEGACY_BYTES*/const r=await fetch(new URL('./solyx-regions.glb',import.meta.url));if(!r.ok)throw Error('Legacy atlas assets unavailable');return await r.arrayBuffer()}
async function inflate4(buffer){const b=new Uint8Array(buffer);if(b[0]===0x67&&b[1]===0x6c&&b[2]===0x54&&b[3]===0x46)return buffer;if(b[0]!==0x1f||b[1]!==0x8b||typeof DecompressionStream==='undefined')throw Error('Compressed terrain unsupported');return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
async function start4(){
 try{
   const world=parseBlenderWorldGLB(await inflate4(await rawMeadow4())),legacy=parseTerrainGLB(await legacy4());nav4=createMeadowNavigation(world);hero4=nav4.checkpoint('spawn');enemy4=nav4.checkpoint('encounter');
   try{worldRenderer=createWorldRenderer(el4('world'),world,legacy,{reduceMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,onFrame:updateTags4,onError:fallback4});mode4='3D / APPROVED BLENDER MAP';el4('world').hidden=false;el4('meadows-fallback').hidden=true;el4('fallback').hidden=true;render4()}
   catch(e){fallback4('WebGL unavailable')}
   say4('Click a validated route or choose a waypoint. Manual turns and auto combat are local demo only.');
 }catch(e){fallback4('asset/navigation unavailable');say4('Map image only: terrain navigation could not initialize.')}
}
buildMap4();render4();start4();
