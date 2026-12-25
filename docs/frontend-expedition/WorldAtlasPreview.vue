<script setup>
import { computed, ref, watch } from 'vue';
import { terrainArt } from './world-art.mjs';
// Matching the existing WorldMapPage response contract. No API/mutation ownership.
// Parent passes rows returned by GET /zones and handles POST /zones/{id}/travel.
const props = defineProps({
  zones: { type: Array, required: true },
  currentZoneId: { type: [String, Number], default: null },
  loading: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
});
const emit=defineEmits(['travel','retry']);
const selectedId=ref(null);
watch(()=>[props.zones,props.currentZoneId],()=>{
  if (!props.zones.some(r=>r?.zone?.id===selectedId.value)) {
    selectedId.value = props.zones.find(r=>r?.zone?.id===props.currentZoneId)?.zone?.id ?? props.zones[0]?.zone?.id ?? null;
  }
},{immediate:true});
const selected=computed(()=>props.zones.find(r=>r?.zone?.id===selectedId.value));
const art=computed(()=>terrainArt(selected.value?.zone?.key ?? 'whispering_meadows'));
const status=computed(()=>!selected.value?'':selected.value.zone.id===props.currentZoneId?'Current region':selected.value.unlocked?'Available':'Level locked');
function select(row){selectedId.value=row.zone.id}
function travel(){if(selected.value?.unlocked&&!props.busy)emit('travel',selected.value)}
</script>
<template>
  <section class="atlas" aria-labelledby="atlas-heading">
    <header class="atlas-header">
      <div><p class="eyebrow">SOLYX / WORLD</p><h2 id="atlas-heading">The realms</h2><p>Choose your next expedition. Region art is a visual concept.</p></div>
      <span class="count">{{ zones.length }} regions</span>
    </header>
    <p v-if="loading" role="status">Loading regions…</p>
    <div v-else-if="error" role="alert" class="empty">{{ error }} <button type="button" @click="emit('retry')">Retry</button></div>
    <p v-else-if="!selected" class="empty">No zones are available yet.</p>
    <div v-else class="atlas-grid">
      <div class="visual">
        <svg viewBox="110 83 620 433" role="img" :aria-label="'Illustrative isometric terrain for '+ selected.zone.name">
          <ellipse cx="420" cy="260" rx="325" ry="200" fill="#32453b" opacity=".32"/>
          <g v-html="art"></g>
        </svg>
        <div class="caption"><div><small>{{ status }} · Lv. {{ selected.zone.min_level }}+</small><h3>{{ selected.zone.name }}</h3></div><span class="danger">{{ selected.zone.danger }}</span></div>
      </div>
      <div class="panel">
        <h3>Expedition journal</h3>
        <div class="regions">
          <button v-for="row in zones" :key="row.zone.id" type="button" :aria-pressed="selectedId===row.zone.id" :class="{active:selectedId===row.zone.id}" @click="select(row)">
            <span><b>{{row.zone.name}}</b><small>{{row.zone.id===currentZoneId?'Here':row.unlocked?'Available':'Locked'}}</small></span><span class="gate">Lv {{row.zone.min_level}}</span>
          </button>
        </div>
        <p v-if="selected.unlocked && selected.is_frontier" class="note">Frontier · full rewards</p>
        <p v-else-if="selected.unlocked && selected.reward_penalty_pct>0" class="note">Outleveled · −{{ selected.reward_penalty_pct }}% rewards</p>
        <p v-if="selected.unlocked && selected.pet_food_bonus_pct>0" class="note">+{{ selected.pet_food_bonus_pct }}% pet food</p>
        <button type="button" class="primary" :disabled="!selected.unlocked || busy" @click="travel">{{ busy?'Travelling…':selected.unlocked?'Travel to region':'Requires Lv '+selected.zone.min_level }}</button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.atlas{--ink:#f2eee2;--muted:#a9b5aa;--edge:#394a42;--paper:#1b2926;--gold:#e5c27d;box-sizing:border-box;color:var(--ink);background:#121c1b;border:1px solid var(--edge);border-radius:20px;padding:clamp(16px,3vw,32px);font:500 1rem/1.5 system-ui,sans-serif}
.atlas *{box-sizing:border-box}.atlas-header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:20px}.eyebrow{letter-spacing:.16em;font-size:.75rem;color:var(--gold)}.atlas h2,.atlas h3,.atlas p{margin:0}.atlas h2{font:500 clamp(2rem,4vw,3rem)/1.2 Georgia,serif}.atlas p,.atlas small{color:var(--muted)}.atlas small{display:block;font-size:.82rem}.count,.danger,.gate{color:var(--gold);font-size:.85rem;white-space:nowrap}.atlas-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(240px,1fr);gap:16px}.visual,.panel{min-width:0;background:var(--paper);border:1px solid var(--edge);border-radius:14px;overflow:hidden}.visual{display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(ellipse at 50% 40%,#293c36,#101b1b 80%)}.visual svg{display:block;width:100%;height:auto}.caption{display:flex;justify-content:space-between;gap:10px;padding:16px;background:rgba(13,22,22,.86)}.panel{padding:16px;display:grid;gap:12px;align-content:start}.regions{max-height:290px;overflow:auto;display:grid;gap:5px;border-top:1px solid var(--edge);padding-top:8px}.atlas button{font:inherit;min-height:44px;cursor:pointer;border:1px solid var(--edge);border-radius:8px;background:#172522;color:var(--ink);text-align:left;padding:9px 12px}.regions button{display:flex;align-items:center;justify-content:space-between;gap:8px}.regions button.active{border-color:var(--gold);background:#304237}.atlas button:focus-visible{outline:2px solid #fff;outline-offset:3px}.atlas button:hover:not(:disabled){filter:brightness(1.15)}.atlas button:disabled{opacity:.55;cursor:not-allowed}.atlas .primary{background:var(--gold);border-color:var(--gold);color:#182320;text-align:center;font-weight:700}.atlas .note,.atlas .empty{color:var(--muted);font-size:.9rem}.atlas .empty{padding:16px;border:1px dashed var(--edge)}
@media(max-width:700px){.atlas-grid{grid-template-columns:1fr}.visual svg{max-height:360px}.atlas-header{flex-direction:column}.regions{max-height:240px}}
/* V002: shared expedition HUD hierarchy and palette */
.atlas{--ink:#eef1ed;--muted:#a2afb0;--edge:#2b383d;--paper:#141c1f;--gold:#d9bc83;background:#0d1214;border-radius:14px}
.atlas h2{font:650 clamp(1.85rem,3.25vw,3.15rem)/1.06 system-ui,sans-serif;letter-spacing:-.055em}
.atlas h3{font-weight:650;letter-spacing:-.02em}.atlas .eyebrow{font-weight:650}
.visual{background:radial-gradient(ellipse at 50% 55%,#42574d,#243934 45%,#10191d 85%);border-color:#44564f}
.visual svg{filter:drop-shadow(0 14px 12px #08100b55)}.caption{background:#10191d;color:var(--ink)}
.atlas button{background:#182226;border-color:#35454a;font-size:.88rem;line-height:1.45}
.regions button.active{border-color:#647568;background:#273630;box-shadow:inset 3px 0 #d9bc83}
.atlas button:focus-visible{outline-color:#f0e2bb}.atlas .primary{background:#d9bc83;border-color:#d9bc83;color:#12191a}
@media(max-width:700px){.atlas{padding:14px}.atlas h2{font-size:clamp(1.65rem,8vw,2.5rem)}.caption{flex-wrap:wrap}}
</style>
