<script setup>
import {ref,onMounted,onBeforeUnmount,watch,computed} from 'vue';
import {parseTerrainGLB} from './scene-core.mjs';
import {parseBlenderWorldGLB} from './blender-world.mjs';
import {createConnectedNavigation,playableZones} from './connected-navigation.mjs';
import {createConnectedRenderer} from './scene-renderer-v005.mjs';
import {landmarks, trailBetween} from './trail.mjs';
import {terrainArt} from './world-art.mjs';
// Display-only adaptation of the approved original two-region Blender map.
// This component does not write travel, position, battle, XP or rewards. The parent
// owns the authoritative API and may ignore any proposed lane request.
const props=defineProps({worldUrl:{type:String,required:true},forestUrl:{type:String,required:true},legacyUrl:{type:String,required:true},fallbackUrl:{type:String,required:true},forestFallbackUrl:{type:String,default:''},actorUrls:{type:Object,default:()=>({})},zoneKey:{type:String,required:true},level:{type:Number,default:0},combat:{type:Object,default:()=>({show:false})},reduceMotion:{type:Boolean,default:false}});
const emit=defineEmits(['scene-ready','scene-fallback','label-positions','move-request']);
const canvas=ref(null),loading=ref(true),fallback=ref(''),actual=computed(()=>playableZones.includes(props.zoneKey));
const inCombat=computed(()=>actual.value && props.combat.show && props.combat.enemyHp>0);
const activeWaypoints=computed(()=>inCombat.value?[]:props.zoneKey==='dark_forest'?['shrine','ruins','forestBridge','north','gate']:['spawn','camp','bridge','gate','forestEntrance']);
const pins=ref([]);
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
function updateMotion(){renderer?.setReducedMotion(props.reduceMotion || motion.matches)}
function projectLandmarks(project,width,height){
 const next=[];
 if(project && !inCombat.value){
  for(const name of activeWaypoints.value){
   if(!landmarks[name] || nav.zoneFor(nav.checkpoint(name))!==props.zoneKey)continue;
   const anchor=nav.combined.waypoints[landmarks[name][1]];
   const {x,y,visible}=project([anchor[0],anchor[1]+2.5,anchor[2]]);
   if(!visible || x<70 || x>width-70 || y<125 || y>height-(width<600?170:105))continue;
   if(next.some(pin=>Math.abs(pin.x-x)<140 && Math.abs(pin.y-y)<44))continue;
   next.push({name,x:Math.round(x),y:Math.round(y)});
  }
 }
 if(next.length!==pins.value.length || next.some(({name,x,y},i)=>name!==pins.value[i].name || x!==pins.value[i].x || y!==pins.value[i].y))pins.value=next;
}
let renderer=null,nav=null,controller=null,disposed=false,pointer=null,shown=null,shownInspect=null;
async function bytes(url,signal){const r=await fetch(url,{signal});if(!r.ok)throw Error('Asset unavailable');const b=await r.arrayBuffer(),a=new Uint8Array(b);if(a[0]===0x1f&&a[1]===0x8b){if(typeof DecompressionStream==='undefined')throw Error('Compressed asset unsupported');return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}return b}
function lose(message){renderer?.dispose();renderer=null;loading.value=false;fallback.value=message;emit('scene-fallback',message)}
function sync(){if(!renderer||!nav)return;const inspect=!props.combat.show;if(shown!==props.zoneKey||shownInspect!==inspect){renderer.setRegion(props.zoneKey,{inspect});shown=props.zoneKey;shownInspect=inspect}renderer.setCombat({...props.combat,gatePosition:nav.positions.gate,brookPosition:props.zoneKey==='dark_forest'?nav.positions.forestBridge:nav.positions.crossing});renderer.encounter(inCombat.value)}
async function initialize(){controller?.abort();controller=new AbortController();const cur=controller;renderer?.dispose();renderer=null;nav=null;shown=null;shownInspect=null;loading.value=true;fallback.value='';
 try{const [w,f,l]=await Promise.all([bytes(props.worldUrl,cur.signal),bytes(props.forestUrl,cur.signal),bytes(props.legacyUrl,cur.signal)]);const actors={};for(const [id,url] of Object.entries(props.actorUrls)){if(!/^[a-z_]+$/.test(id)||typeof url!=='string')continue;try{actors[id]=parseBlenderWorldGLB(await bytes(url,cur.signal))}catch(e){if(cur.signal.aborted)return}}
  if(disposed||cur.signal.aborted)return;nav=createConnectedNavigation(parseBlenderWorldGLB(w),parseBlenderWorldGLB(f));renderer=createConnectedRenderer(canvas.value,nav.combined,parseTerrainGLB(l),{actors,reduceMotion:props.reduceMotion || motion.matches,
  routeTo:(a,b)=>trailBetween(nav,a,b,props.zoneKey,props.level),onProject:projectLandmarks,onFrame:p=>emit('label-positions',p),onError:lose});sync();loading.value=false;
  emit('scene-ready',{routes:nav.route,waypoints:nav.positions,basis:'proposed validated two-region concept lanes, server approval required',zoneKeys:[...playableZones],gate:{from:'whispering_meadows',to:'dark_forest',level:15},seamVertices:nav.combined.seamVertices});
 }catch(e){if(!disposed&&!cur.signal.aborted)lose('Connected 3D terrain unavailable')}}
watch(()=>[props.worldUrl,props.forestUrl,props.legacyUrl,props.actorUrls],()=>{if(canvas.value&&!disposed)initialize()},{deep:true});watch(()=>props.zoneKey,sync);watch(()=>props.combat,sync,{deep:true});
watch(()=>props.reduceMotion,updateMotion);
onMounted(()=>{motion.addEventListener('change',updateMotion);initialize()});
onBeforeUnmount(()=>{motion.removeEventListener('change',updateMotion);disposed=true;controller?.abort();renderer?.dispose()});
function suggest(loc,name){if(!nav||!actual.value||!nav.valid(loc,props.level))return;const zoneKey=nav.zoneFor(loc);emit('move-request',{lane:loc.lane,index:loc.index,position:nav.point(loc),zoneKey,...(name?{waypoint:name}:{})})}
function down(e){pointer={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,dragged:false};canvas.value?.setPointerCapture(e.pointerId)}
function move(e){if(pointer?.id!==e.pointerId)return;if(Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)>7)pointer.dragged=true;if(pointer.dragged)renderer?.drag(e.clientX-pointer.x,e.clientY-pointer.y);pointer.x=e.clientX;pointer.y=e.clientY}
function up(e){if(pointer?.id!==e.pointerId)return;if(!pointer.dragged&&nav&&actual.value&&!inCombat.value){const r=canvas.value.getBoundingClientRect(),loc=renderer?.pick(e.clientX-r.left,e.clientY-r.top,nav.route);if(loc)suggest(loc)}pointer=null}
const allowed=name=>!!nav&&nav.valid(nav.checkpoint(name),props.level);
const label=name=>landmarks[name]?.[0] ?? ({forestEntrance:'Forest · Lv 15',spawn:'Spawn'}[name]??name);
function waypoint(name){if(nav)suggest(nav.checkpoint(name),name)}
defineExpose({animate:p=>renderer?.animate(p),camera:a=>renderer?.camera(a)});
</script>
<template>
<section class="connected-world" :class="{fighting:inCombat}" aria-label="Actual connected Blender expedition world">
 <canvas v-show="!fallback" ref="canvas" aria-label="3D expedition world" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="pointer=null" @lostpointercapture="pointer=null"></canvas>
 <img v-if="fallback && zoneKey==='whispering_meadows'" class="fallback" :src="fallbackUrl" alt="Actual approved Blender meadow render">
 <img v-else-if="fallback && zoneKey==='dark_forest' && forestFallbackUrl" class="fallback" :src="forestFallbackUrl" alt="Actual authored Blender forest render">
 <svg v-else-if="fallback" viewBox="110 83 620 433" role="img" :aria-label="'Older concept fallback for '+zoneKey"><g v-html="terrainArt(zoneKey)"></g></svg>
 <p v-if="loading||fallback" role="status" class="status">{{loading?'Loading two authored regions…':fallback+' — static presentation'}}</p>
 <div v-if="!loading && !fallback && !inCombat && combat.show" aria-hidden="true" class="landmarks">
  <span v-for="pin in pins" :key="pin.name" :style="{left:pin.x+'px',top:pin.y+'px'}">{{label(pin.name)}}</span>
 </div>
 <slot></slot>
 <div class="controls" aria-label="Scene camera and waypoint requests">
  <button v-for="(a,i) in ['left','right','in','out','reset','overview']" :key="a" type="button" :disabled="loading||!!fallback" :aria-label="'Camera '+a" @click="renderer?.camera(a)">{{['↶','↷','+','−','⌂','◎'][i]}}</button>
  <button v-for="name in activeWaypoints" :key="name" :aria-current="actual && !loading && nav?.positions[name]?.every((v,i)=>v===combat.heroPosition?.[i]) ? 'location' : undefined" type="button" :disabled="loading||!!fallback||!actual||!allowed(name)" @click="waypoint(name)">{{label(name)}}</button>
 </div>
</section>
</template>
<style scoped>
.connected-world{position:relative;isolation:isolate;background:#0b0b0c;height:min(75vh,780px);min-height:390px;overflow:hidden;border:1px solid #ffffff14;border-radius:13px;color:#ededed}
.connected-world canvas,.connected-world svg,.connected-world .fallback{position:absolute;inset:0;width:100%;height:100%}.connected-world .fallback{object-fit:contain}.connected-world canvas{touch-action:none;cursor:grab}
.landmarks{pointer-events:none}
.landmarks span{position:absolute;transform:translate(-50%,calc(-100% - 23px));white-space:nowrap;font-size:12px;font-weight:700;color:#ffdfa4;background:#191511ed;border:1px solid #bf874b;border-radius:4px;padding:4px 8px;box-shadow:0 2px 6px #0005}
.landmarks span::after{content:'';position:absolute;top:100%;left:50%;width:2px;height:20px;background:#ffca76;box-shadow:1px 0 2px #241503}
.controls button[aria-current]{background:#47251f;border-color:#f18a72;color:#ffdfba}
.status{position:absolute;top:10px;left:10px;background:#151517ed;padding:9px;border-radius:8px;border:1px solid #ffffff16}.controls{position:absolute;bottom:10px;right:10px;display:flex;justify-content:flex-end;gap:5px;flex-wrap:wrap;max-width:calc(100% - 20px)}
.controls button{background:#151517ed;border:1px solid #ffffff20;color:#ededed;border-radius:8px;min-height:44px;min-width:44px;padding:7px 12px;cursor:pointer}.controls button:hover:not(:disabled){border-color:#e8482f}.controls button:focus-visible{outline:2px solid #fff;outline-offset:2px}.controls button:disabled{opacity:.5}
@media(max-width:767px){
 .controls button{font-size:13px;padding:6px 8px}
 .connected-world.fighting{min-height:260px;height:clamp(260px,calc(100dvh - 370px),60vh)}
 .fighting .controls{left:6px;right:6px;max-width:none;justify-content:center;gap:3px}
}
</style>
