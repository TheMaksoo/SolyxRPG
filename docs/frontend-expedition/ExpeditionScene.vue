<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { parseTerrainGLB } from './scene-core.mjs';
import { createExpeditionRenderer } from './scene-renderer.mjs';
import { terrainArt } from './world-art.mjs';
// Pure display adapter. Parent passes server-authoritative state. Does not run the demo economy.
const props=defineProps({
 modelUrl:{type:String,required:true},
 zoneKey:{type:String,required:true},
 combat:{type:Object,default:()=>({show:false})},
 reduceMotion:{type:Boolean,default:false}
});
const emit=defineEmits(['walk','scene-ready','scene-fallback','label-positions']);
const canvas=ref(null),fallback=ref(''),loading=ref(true);let renderer=null,controller=null,disposed=false,drag=null;
function fallbackTo(message){renderer?.dispose();renderer=null;fallback.value=message;loading.value=false;emit('scene-fallback',message)}
async function initialize(){
 controller?.abort();const request=new AbortController();controller=request;
 renderer?.dispose();renderer=null;loading.value=true;fallback.value='';
 try{
   const res=await fetch(props.modelUrl,{signal:request.signal});if(!res.ok)throw Error('Terrain unavailable');const mesh=parseTerrainGLB(await res.arrayBuffer());
   if(disposed||request.signal.aborted)return;
   renderer=createExpeditionRenderer(canvas.value,mesh,{reduceMotion:props.reduceMotion,onFrame:p=>emit('label-positions',p),onError:fallbackTo});
   renderer.setRegion(props.zoneKey);renderer.setCombat(props.combat);loading.value=false;emit('scene-ready')
 }catch(e){if(!request.signal.aborted&&!disposed)fallbackTo('3D terrain unavailable')}
}
watch(()=>[props.modelUrl,props.reduceMotion],()=>{if(!disposed&&canvas.value)initialize()});
watch(()=>props.zoneKey,z=>renderer?.setRegion(z));watch(()=>props.combat,c=>renderer?.setCombat(c),{deep:true});
onMounted(initialize);onBeforeUnmount(()=>{disposed=true;controller?.abort();renderer?.dispose()});
function pointerDown(e){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.value?.setPointerCapture(e.pointerId)}
function pointerMove(e){if(drag?.id!==e.pointerId)return;renderer?.drag(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY}
defineExpose({animate:phase=>renderer?.animate(phase),camera:action=>renderer?.camera(action)});
</script>
<template>
  <section class="expedition-scene" aria-label="Expedition terrain">
    <canvas v-show="!fallback" ref="canvas" aria-label="Isometric 3D region" @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="drag=null" @pointercancel="drag=null" @lostpointercapture="drag=null"></canvas>
    <svg v-if="fallback" viewBox="110 83 620 433" role="img" :aria-label="'2D region fallback for '+zoneKey"><g v-html="terrainArt(zoneKey)"></g></svg>
    <p v-if="loading||fallback" class="scene-status" role="status">{{ loading?'Loading 3D terrain…':'2D fallback: '+fallback }}</p>
    <slot></slot>
    <div class="scene-actions" aria-label="Camera and movement controls">
      <button type="button" :disabled="!!fallback" aria-label="Rotate left" @click="renderer?.camera('left')">↶</button>
      <button type="button" :disabled="!!fallback" aria-label="Rotate right" @click="renderer?.camera('right')">↷</button>
      <button type="button" :disabled="!!fallback" aria-label="Zoom in" @click="renderer?.camera('in')">＋</button>
      <button type="button" :disabled="!!fallback" aria-label="Zoom out" @click="renderer?.camera('out')">−</button>
      <button type="button" :disabled="!!fallback" aria-label="Reset camera" @click="renderer?.camera('reset')">⌂</button>
      <button type="button" aria-label="Walk west" @click="emit('walk','west')">◀</button>
      <button type="button" aria-label="Walk east" @click="emit('walk','east')">▶</button>
    </div>
  </section>
</template>
<style scoped>
.expedition-scene{position:relative;isolation:isolate;background:#0b0b0c;min-height:380px;height:min(72vh,760px);overflow:hidden;border:1px solid #ffffff12;border-radius:13px;color:#ededed}
.expedition-scene canvas,.expedition-scene svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.expedition-scene canvas{touch-action:none;cursor:grab}.expedition-scene canvas:active{cursor:grabbing}
.scene-status{position:absolute;top:12px;left:12px;background:#151517e8;color:#ededed;border:1px solid #ffffff12;border-radius:8px;padding:8px 12px;font-size:.85rem}
.scene-actions{position:absolute;bottom:12px;right:12px;display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end;max-width:calc(100% - 24px)}
.scene-actions button{background:#151517e8;color:#ededed;border:1px solid #ffffff20;border-radius:8px;width:44px;min-height:44px;cursor:pointer;font-size:1rem}
.scene-actions button:focus-visible{outline:2px solid #fff;outline-offset:2px}.scene-actions button:hover:not(:disabled){border-color:#e8482f}.scene-actions button:disabled{opacity:.45}
</style>
