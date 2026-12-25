import {parseTerrainGLB, initialActors,walkOnTrail,canReachEnemy,approachEnemy,gateState} from './scene-core.mjs';
import {createExpeditionRenderer} from './scene-renderer.mjs';
import {terrainArt} from './world-art.mjs';
import {zoneFixtures,monsters,initDemo,attack,recover} from './zones.mjs';
const el=id=>document.getElementById(id);
let renderer=null,sceneMode='3D scene loading',state=initDemo(),rows=zoneFixtures(state.level),current=rows[0],selected=current,actors=initialActors(),busy=false,auto=false,autoTimer=null,epoch=0,log=['Ready.'];
const shortDelay=ms=>new Promise(r=>setTimeout(r,ms));
function say(msg){log.unshift(msg);el('notice').textContent=msg;el('events').replaceChildren(...log.slice(0,3).map(s=>{const p=document.createElement('p');p.textContent=s;return p}))}
function ratio(a,b){return Math.max(0,Math.min(100,a/b*100))+'%'}
function tag(id,point,show){const t=el(id);t.hidden=!point||!point.visible||!show;if(!t.hidden){t.style.left=point.x+'px';t.style.top=point.y+'px'}}
function updateTags(points){tag('hero-tag',points?.hero,state.playerHp>0);tag('enemy-tag',points?.enemy,state.monsterHp>0);tag('gate-tag',points?.gate,selected.zone.id===current.zone.id)}
function showFallback(msg){renderer?.dispose();renderer=null;sceneMode='2D fallback · '+msg;el('world').hidden=true;el('fallback').hidden=false;el('fallback-terrain').innerHTML=terrainArt(selected.zone.key);updateTags(null);renderUI()}
function updateScene(){if(renderer){renderer.setRegion(selected.zone.key);renderer.setCombat({show:selected.zone.id===current.zone.id,enemyId:monsters[state.index].key,playerHp:state.playerHp,enemyHp:state.monsterHp,heroPosition:actors.hero,enemyPosition:actors.enemy})}else if(!el('fallback').hidden){
   el('fallback-terrain').innerHTML=terrainArt(selected.zone.key);
   const active=selected.zone.id===current.zone.id;
   el('enemy-tag').hidden=!active;
   el('enemy-tag').style.left='66%';el('enemy-tag').style.top='49%';
   el('hero-tag').hidden=true;
 }}
function renderUI(){const m=monsters[state.index],active=selected.zone.id===current.zone.id;el('region-name').textContent=selected.zone.name;el('region-meta').textContent=selected.zone.danger.toUpperCase()+' · LV '+selected.zone.min_level+'+';el('mode').textContent=sceneMode+(active?'':' · INSPECT ONLY');el('hero-hp').textContent=state.playerHp+' / '+state.playerMaxHp;el('status-hp').textContent=state.playerHp+' / '+state.playerMaxHp+' HP';el('status-hp-bar').style.width=ratio(state.playerHp,state.playerMaxHp);el('hero-bar').style.width=ratio(state.playerHp,state.playerMaxHp);el('enemy-name').textContent=m.name;el('enemy-hp').textContent=state.monsterHp+' / '+m.hp;el('enemy-bar').style.width=ratio(state.monsterHp,m.hp);el('objective').textContent=Math.min(5,state.kills)+' / 5';el('objective-bar').style.width=ratio(state.kills,5);el('gold').textContent=state.gold;el('xp').textContent=state.xp;el('attack').disabled=busy||!active||state.playerHp<=0;el('skill').disabled=busy||!active||state.playerHp<=0;el('rest').disabled=busy||!active;el('auto').disabled=!active||state.playerHp<=0;el('auto').setAttribute('aria-pressed',String(auto));el('auto-label').textContent=auto?'Auto on':'Auto off';for(const id of ['cam-left','cam-right','cam-in','cam-out','cam-reset'])el(id).disabled=!!(sceneMode.startsWith('2D'));for(const id of ['walk-west','walk-east'])el(id).disabled=busy||!active||auto||state.playerHp<=0;updateScene()}
function stopAuto(){auto=false;if(autoTimer){clearInterval(autoTimer);autoTimer=null}}
function doWalk(delta){if(busy||auto||selected.zone.id!==current.zone.id||state.playerHp<=0)return;actors.hero=walkOnTrail(actors.hero,delta);const g=gateState(state.level,actors.hero);say(g.atGate?'Dark Forest gate · requires level 15.':'Walking the meadow trail.');renderUI()}
async function queueTurn(heavy=false){if(busy||selected.zone.id!==current.zone.id||state.playerHp<=0)return;busy=true;const token=++epoch;renderUI();try{
 while(!canReachEnemy(actors.hero,actors.enemy)){actors.hero=approachEnemy(actors.hero,actors.enemy,.40);renderUI();await shortDelay(65);if(token!==epoch)return}
 renderer?.animate('strike');await shortDelay(180);if(token!==epoch)return;
 const before=state;state=attack(state,heavy);const next=state.index!==before.index;renderUI();say(state.last);
 if(state.playerHp<before.playerHp){await shortDelay(235);if(token!==epoch)return;renderer?.animate('counter')}
 if(next){actors.enemy=initialActors().enemy;renderUI()}
 await shortDelay(235);
 }finally{if(token===epoch){busy=false;if(state.playerHp<=0)stopAuto();renderUI()}}
}
function buildMap(){const list=el('region-list');list.replaceChildren();for(const row of rows){const b=document.createElement('button'),label=document.createElement('span'),gate=document.createElement('small');b.type='button';label.textContent=row.zone.name;gate.textContent=row.zone.id===current.zone.id?'Here':row.unlocked?'Available':'Lv '+row.zone.min_level;b.setAttribute('aria-pressed',String(selected.zone.id===row.zone.id));b.append(label,gate);b.addEventListener('click',()=>{if(busy)return;stopAuto();selected=row;buildMap();renderUI();say(row.zone.id===current.zone.id?'Returned to meadow trail.':'Inspecting '+row.zone.name+' · level '+row.zone.min_level+' required.');const active=list.querySelector('[aria-pressed=true]');active?.focus()});list.append(b)}}
function mapOpen(open){el('world-drawer').hidden=!open;el('open-map').setAttribute('aria-expanded',String(open));if(open){stopAuto();renderUI();el('close-map').focus()}else el('open-map').focus()}
el('open-map').addEventListener('click',()=>mapOpen(el('world-drawer').hidden));el('close-map').addEventListener('click',()=>mapOpen(false));el('return-meadow').addEventListener('click',()=>{if(busy)return;selected=current;buildMap();renderUI();mapOpen(false);say('Returned to meadow trail.')});
el('attack').addEventListener('click',()=>queueTurn());el('skill').addEventListener('click',()=>queueTurn(true));el('rest').addEventListener('click',()=>{if(busy)return;stopAuto();state=recover(state);say(state.last);renderUI()});
el('auto').addEventListener('click',()=>{if(auto){stopAuto();say('Auto combat paused.')}else{auto=true;say('Auto combat active — sequential turns.');autoTimer=setInterval(()=>queueTurn(),1200);queueTurn()}renderUI()});
for(const [id,action] of Object.entries({'cam-left':'left','cam-right':'right','cam-in':'in','cam-out':'out','cam-reset':'reset'}))el(id).addEventListener('click',()=>renderer?.camera(action));
el('walk-west').addEventListener('click',()=>doWalk(-.48));el('walk-east').addEventListener('click',()=>doWalk(.48));
window.addEventListener('keydown',e=>{if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target?.matches?.('input,select,textarea,button,[contenteditable]'))return;const keys={'1':'attack','2':'skill','3':'auto','4':'rest','q':'cam-left','e':'cam-right','+':'cam-in','=':'cam-in','-':'cam-out','0':'cam-reset','a':'walk-west','d':'walk-east','m':'open-map'};if(keys[e.key.toLowerCase()]){e.preventDefault();el(keys[e.key.toLowerCase()]).click()}else if(e.key==='Escape'&&!el('world-drawer').hidden)mapOpen(false)});
let pointer=null;el('world').addEventListener('pointerdown',e=>{pointer={id:e.pointerId,x:e.clientX,y:e.clientY};el('world').setPointerCapture(e.pointerId)});el('world').addEventListener('pointermove',e=>{if(pointer?.id===e.pointerId){renderer?.drag(e.clientX-pointer.x,e.clientY-pointer.y);pointer.x=e.clientX;pointer.y=e.clientY}});for(const name of ['pointerup','pointercancel','lostpointercapture'])el('world').addEventListener(name,()=>pointer=null);
window.addEventListener('pagehide',()=>{stopAuto();epoch++;renderer?.dispose()});
async function terrainBuffer(){/*GLB_SOURCE*/return fetch(new URL('./solyx-regions.glb',import.meta.url)).then(r=>{if(!r.ok)throw Error('Terrain asset unavailable');return r.arrayBuffer()})}
async function start(){try{const mesh=parseTerrainGLB(await terrainBuffer());renderer=createExpeditionRenderer(el('world'),mesh,{reduceMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,onFrame:updateTags,onError:showFallback});sceneMode='3D / ISOMETRIC';el('world').hidden=false;el('fallback').hidden=true;renderUI()}catch(e){showFallback('WebGL or terrain unavailable')}};
buildMap();renderUI();start();
