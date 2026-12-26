<script setup>
import { computed, ref, shallowRef, watch } from 'vue';
import ConnectedExpeditionWorld from '../../../../docs/frontend-expedition/ConnectedExpeditionWorld.vue';
import meadowUrl from '../../../../docs/frontend-expedition/whispering-meadows.glb.gz?url';
import forestUrl from '../../../../docs/frontend-expedition/dark-forest.glb.gz?url';
import forestFallbackUrl from '../../../../docs/frontend-expedition/forest-fallback.jpg?url';
import legacyUrl from '../../../../docs/frontend-expedition/solyx-regions.glb?url';
import fallbackUrl from '../../../../docs/frontend-expedition/meadows-fallback.jpg?url';
import { acceptPresentationMove, battleVisual, normalizeSceneContext, sceneSpawn, hasTerrainArt, hasConnectedTerrain } from './scene-state.mjs';

// Build-time mapping from canonical enemy/class keys to versioned, local assets.
const compiledActorUrls = import.meta.glob('../../../../docs/frontend-expedition/world-art/actors/*.glb.gz', { eager: true, query: '?url', import: 'default' });
const actorUrls = Object.freeze(Object.fromEntries(Object.entries(compiledActorUrls).map(([path,url]) => [path.split('/').pop().replace(/\.glb\.gz$/,''), url])));

const props = defineProps({
  character: { type: Object, required: true },
  battle: { type: Object, default: null },
  result: { type: Object, default: null },
  playerHpMax: Number,
  busy: Boolean,
  walkAccess: { type: Boolean, default: false },
  worldMapAccess: Boolean,
  reducedMotion: Boolean,
  primaryLabel: { type: String, default: 'Walk' },
});
const emit = defineEmits(['primary', 'flee']);
const scene = shallowRef(null);
const world = ref(null);
const hero = ref(null);
const ready = ref(false);
const failure = ref('');
const travelHint = ref(false);
const model = computed(() => normalizeSceneContext(props.character, props.battle));
const enemyMax = computed(() => props.battle?.monster_hp_max ?? props.battle?.monster?.hp);
const visual = computed(() => battleVisual(model.value, hero.value, scene.value));
const canPrimary = computed(() => !props.busy && (model.value.active || props.walkAccess));
const canTravel = computed(() => !props.busy && !model.value.active && props.worldMapAccess && props.character.level >= 14);
function init(detail) {
  scene.value = detail;
  hero.value = sceneSpawn(model.value.zoneKey, detail, model.value.level);
  ready.value = true;
  failure.value = '';
}
function fallback(message) {
  ready.value = false;
  failure.value = message;
}
function move(request) {
  const p = acceptPresentationMove(request, model.value.zoneKey, props.battle, scene.value, model.value.level);
  travelHint.value = !!request?.zoneKey && request.zoneKey !== model.value.zoneKey;
  if (p && !props.busy) hero.value = p;
}
watch(() => [model.value.zoneKey, model.value.level], (next, prev) => { if (next[0] !== prev?.[0] || !hero.value || (next[0] === 'dark_forest' && next[1] < 15)) hero.value = sceneSpawn(next[0], scene.value, next[1]); travelHint.value = false; });
watch(() => [props.battle?.id, props.battle?.monster_hp, props.battle?.character_hp], (next, prev) => {
  if (!props.reducedMotion && next[0] && next[0] === prev?.[0]) {
    if (next[1] < prev[1]) world.value?.animate(next[2] < prev[2] ? 'exchange' : 'strike');
    else if (next[2] < prev[2]) world.value?.animate('counter');
  }
});
</script>

<template>
  <section class="live-expedition" aria-label="Expedition preview">
    <div class="expedition-meta">
      <div>
        <span class="eyebrow">3D Expedition · Preview</span>
        <h2 class="ox">{{ character.zone?.name || 'Uncharted region' }}</h2>
      </div>
      <span class="scene-badge">{{ !hasTerrainArt(model.zoneKey) ? 'No terrain art' : ready ? (hasConnectedTerrain(model.zoneKey) ? '3D terrain' : 'Concept terrain') : failure ? 'Fallback view' : 'Loading terrain' }}</span>
    </div>
    <ConnectedExpeditionWorld v-if="hasTerrainArt(model.zoneKey)" ref="world"
      :world-url="meadowUrl" :forest-url="forestUrl" :forest-fallback-url="forestFallbackUrl" :legacy-url="legacyUrl" :fallback-url="fallbackUrl" :actor-urls="actorUrls" :level="model.level"
      :zone-key="model.zoneKey" :combat="visual" :reduce-motion="reducedMotion"
      @scene-ready="init" @scene-fallback="fallback" @move-request="move"
    >
      <div v-if="model.active" class="duel">
        <div class="combatant">
          <strong>{{ character.name }} · Lv.{{ character.level }}</strong>
          <progress v-if="playerHpMax > 0" aria-label="Hero health" :value="model.playerHp" :max="playerHpMax"></progress>
          <span>{{ model.playerHp }} HP</span>
        </div>
        <div class="combatant enemy">
          <strong>{{ model.enemyName }}</strong>
          <progress v-if="enemyMax > 0" aria-label="Enemy health" :value="model.enemyHp" :max="enemyMax"></progress>
          <span>{{ model.enemyHp }} HP</span>
        </div>
      </div>
      <div v-else class="scene-identity">
        <strong>{{ character.name }} · Lv.{{ character.level }}</strong>
        <span>HP {{ model.playerHp }}</span>
      </div>
      <div v-if="!model.active && result?.outcome === 'won'" class="scene-victory" role="status">
        <strong>Victory</strong>
        <span v-if="result.xp != null">XP +{{ result.xp }}</span>
        <span v-if="result.gold != null">Gold +{{ result.gold }}</span>
      </div>
    </ConnectedExpeditionWorld>
    <p v-else class="scene-note">No approved terrain art is available for this server-provided zone. Classic battle remains available below.</p>
    <div class="scene-footer">
      <div class="scene-actions">
        <span v-if="model.active && ready" class="camera-tip">Drag to rotate the view</span>
        <button type="button" class="scene-primary" :disabled="!canPrimary" @click="emit('primary')">{{ primaryLabel }}</button>
        <button v-if="model.active" type="button" :disabled="busy" @click="emit('flee')">Flee battle</button>
        <router-link v-if="canTravel" to="/world-map">World map / travel</router-link>
      </div>
      <p v-if="travelHint" role="status" class="scene-note">This proposed cross-region waypoint is not a travel command. Use the existing World map to travel; Dark Forest requires level 15.</p>
      <p class="scene-note">Waypoints move the preview only. Use the world map to travel.</p>
      <p v-if="model.active && model.extraCount" class="scene-note">{{ model.extraCount }} additional living enemies use the full battle roster below.</p>
      <p v-if="result" class="scene-note">Server result: {{ result.outcome }}. See the reward breakdown below.</p>
    </div>
  </section>
</template>
<style scoped>
.live-expedition{margin:0 0 18px;min-width:0;background:#111113;border:1px solid #ffffff16;border-radius:12px;padding:12px;color:#edebeb}
.expedition-meta{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 10px}.expedition-meta h2{margin:3px 0 0;font-size:1.35rem}
.eyebrow{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:#f18a72}.scene-badge{font-size:.72rem;color:#c2b9b8;border:1px solid #ffffff22;padding:5px 8px;border-radius:6px;white-space:nowrap}
.scene-identity{position:absolute;top:10px;right:10px;display:flex;flex-direction:column;gap:3px;max-width:60%;padding:8px 10px;background:#0b0b0de8;border:1px solid #ffffff1f;border-radius:8px;font-size:.81rem;pointer-events:none}
.duel {
  position:absolute; inset:12px 12px auto; display:flex; justify-content:space-between;
  pointer-events:none; gap:12px; font-size:.86rem;
}
.combatant {
  --health:#68d2a3; min-width:0; width:min(45%,210px); display:grid; gap:6px; padding:10px 12px;
  background:#101015eb; border:1px solid #ffffff24; border-radius:10px;
  box-shadow:0 3px 12px #0003; font-variant-numeric:tabular-nums;
}
.combatant.enemy { --health:#ff7955; text-align:right }
.combatant strong { overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
.combatant span { font-size:.75rem; color:var(--health); font-weight:700 }
.combatant progress { appearance:none; border:0; width:100%; height:6px; border-radius:6px; overflow:hidden; background:#39383d }
.combatant progress::-webkit-progress-bar { background:#39383d }
.combatant progress::-webkit-progress-value { background:var(--health) }
.combatant progress::-moz-progress-bar { background:var(--health) }
.scene-victory {
  position:absolute; top:10px; left:10px; display:grid; gap:3px;
  max-width:42%; overflow-wrap:anywhere; pointer-events:none; padding:8px 12px;
  border:1px solid #d5aa5266; border-radius:8px; background:#14110cf2;
  color:#ffdc91; font-size:.82rem; font-variant-numeric:tabular-nums;
}
.scene-victory strong { color:#fff1cd; letter-spacing:.06em; text-transform:uppercase; }
.scene-footer{padding-top:10px}.scene-actions{display:flex;gap:8px;flex-wrap:wrap}.scene-actions button,.scene-actions a{padding:10px 16px;min-height:44px;border:1px solid #ffffff25;border-radius:8px;background:#202023;color:#eeeded;text-decoration:none;cursor:pointer;text-align:center;display:inline-flex;align-items:center}
.scene-actions .scene-primary{background:#a62e1e;border-color:#e8482f;font-weight:700;color:white;min-width:130px;justify-content:center}.scene-actions button:disabled{opacity:.5;cursor:not-allowed}.scene-actions :focus-visible{outline:2px solid #fff;outline-offset:2px}
.scene-note{font-size:.8rem;color:#b9b6b5;line-height:1.5;margin:8px 0 0}
@media(max-width:600px){.live-expedition{padding:8px}.expedition-meta h2{font-size:1.05rem}.scene-badge{font-size:.65rem}.scene-actions .scene-primary{flex:1}.scene-identity{font-size:.72rem;max-width:48%}}
.camera-tip { display:none }
@media(max-width:768px) {
  /* BattlePage already pins the primary action to the bottom on mobile. */
  .scene-actions .scene-primary { display:none }
  .scene-actions { align-items:center; justify-content:space-between }
  .camera-tip { display:block; font-size:.8rem; color:#c2b9b8 }
}
</style>
