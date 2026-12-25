<script setup>
import {ref,onMounted,onBeforeUnmount,watch} from 'vue';
import {parseTerrainGLB} from './scene-core.mjs';
import {parseBlenderWorldGLB} from './blender-world.mjs';
import {createMeadowNavigation} from './meadow-navigation.mjs';
import {createWorldRenderer} from './scene-renderer-v004.mjs';
import {terrainArt} from './world-art.mjs';
// Display-only integration adapter. Parent retains server-authoritative movement,
// encounter/turn outcomes and progression. Suggested route requests are not writes.
const props=defineProps({worldUrl:{type:String,required:true},legacyUrl:{type:String,required:true},fallbackUrl:{type:String,required:true},zoneKey:{type:String,required:true},combat:{type:Object,default:()=>({show:false})},reduceMotion:{type:Boolean,default:false}});
const emit=defineEmits(['scene-ready','scene-fallback','label-positions','move-request']);
const canvas=ref(null),loading=ref(true),fallback=ref('');
let renderer=null,nav=null,controller=null,disposed=false,pointer=null;
async function bytes(url,signal){const r=await fetch(url,{signal});if(!r.ok)throw Error('Terrain unavailable');const b=await r.arrayBuffer(),data=new Uint8Array(b);if(data[0]===0x1f&&data[1]===0x8b){if(typeof DecompressionStream==='undefined')throw Error('Compressed terrain unsupported');return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}return b}
function lose(message){renderer?.dispose();renderer=null;loading.value=false;fallback.value=message;emit('scene-fallback',message)}
function sync(){if(renderer){renderer.setRegion(props.zoneKey);renderer.setCombat({...props.combat,gatePosition:nav?.positions.gate,brookPosition:nav?.positions.crossing})}}
async function initialize(){
 controller?.abort();controller=new AbortController();const current=controller;renderer?.dispose();renderer=null;nav=null;loading.value=true;fallback.value='';
 try{const [wb,lb]=await Promise.all([bytes(props.worldUrl,current.signal),bytes(props.legacyUrl,current.signal)]);if(disposed||current.signal.aborted)return;
  const world=parseBlenderWorldGLB(wb),legacy=parseTerrainGLB(lb);nav=createMeadowNavigation(world);
  renderer=createWorldRenderer(canvas.value,world,legacy,{reduceMotion:props.reduceMotion,onFrame:p=>emit('label-positions',p),onError:lose});sync();loading.value=false;emit('scene-ready',{routes:nav.route,waypoints:nav.positions,basis:'validated concept lanes; server approval required'})
 }catch(e){if(!disposed&&!current.signal.aborted)lose('Actual 3D terrain unavailable')}
}
watch(()=>[props.worldUrl,props.legacyUrl,props.reduceMotion],()=>{if(canvas.value&&!disposed)initialize()});watch(()=>props.zoneKey,sync);watch(()=>props.combat,sync,{deep:true});
onMounted(initialize);onBeforeUnmount(()=>{disposed=true;controller?.abort();renderer?.dispose()});
function down(e){pointer={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,dragged:false};canvas.value?.setPointerCapture(e.pointerId)}
function move(e){if(pointer?.id!==e.pointerId)return;if(Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)>7)pointer.dragged=true;if(pointer.dragged)renderer?.drag(e.clientX-pointer.x,e.clientY-pointer.y);pointer.x=e.clientX;pointer.y=e.clientY}
function up(e){if(pointer?.id!==e.pointerId)return;if(!pointer.dragged&&nav&&props.zoneKey==='whispering_meadows'){const r=canvas.value.getBoundingClientRect(),loc=renderer?.pick(e.clientX-r.left,e.clientY-r.top,nav.route);if(loc)emit('move-request',{...loc,position:nav.point(loc)})}pointer=null}
function waypoint(name){if(nav&&props.zoneKey==='whispering_meadows'){const loc=nav.checkpoint(name);emit('move-request',{...loc,position:nav.point(loc),waypoint:name})}}
defineExpose({animate:p=>renderer?.animate(p),camera:a=>renderer?.camera(a)});
</script>
<template>
<section class="expedition-world" aria-label="Actual Blender expedition world">
 <canvas v-show="!fallback" ref="canvas" aria-label="3D expedition world" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="pointer=null" @lostpointercapture="pointer=null"></canvas>
 <img v-if="fallback && zoneKey==='whispering_meadows'" class="fallback" :src="fallbackUrl" alt="Actual approved Blender meadow render">
 <svg v-else-if="fallback" viewBox="110 83 620 433" role="img" :aria-label="'Concept fallback for '+zoneKey"><g v-html="terrainArt(zoneKey)"></g></svg>
 <p v-if="loading||fallback" role="status" class="status">{{loading?'Loading approved scene…':fallback+' — static presentation'}}</p>
 <slot></slot>
 <div class="controls" aria-label="Scene camera and waypoint requests">
  <button v-for="(a,i) in ['left','right','in','out','reset','overview']" :key="a" type="button" :disabled="loading||!!fallback" :aria-label="'Camera '+a" @click="renderer?.camera(a)">{{['↶','↷','+','−','⌂','◎'][i]}}</button>
  <button v-for="name in ['spawn','bridge','gate']" :key="name" type="button" :disabled="loading||!!fallback||zoneKey!=='whispering_meadows'" @click="waypoint(name)">{{name}}</button>
 </div>
</section>
</template>
<style scoped>
.expedition-world{position:relative;isolation:isolate;background:#0b0b0c;height:min(75vh,780px);min-height:390px;overflow:hidden;border:1px solid #ffffff14;border-radius:13px;color:#ededed}
.expedition-world canvas,.expedition-world svg,.expedition-world .fallback{position:absolute;inset:0;width:100%;height:100%}.expedition-world .fallback{object-fit:contain}.expedition-world canvas{touch-action:none;cursor:grab}
.status{position:absolute;top:10px;left:10px;background:#151517ed;padding:9px;border-radius:8px;border:1px solid #ffffff16}
.controls{position:absolute;bottom:10px;right:10px;display:flex;justify-content:flex-end;gap:5px;flex-wrap:wrap;max-width:calc(100% - 20px)}
.controls button{background:#151517ed;border:1px solid #ffffff20;color:#ededed;border-radius:8px;min-height:44px;min-width:44px;padding:7px 12px;cursor:pointer}.controls button:hover{border-color:#e8482f}.controls button:focus-visible{outline:2px solid #fff;outline-offset:2px}.controls button:disabled{opacity:.5}
</style>
