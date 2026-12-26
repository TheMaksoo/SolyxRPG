// Display state only. No level/loot/encounter logic and no network calls.
const atlasKeys = new Set(['whispering_meadows','dark_forest','frostpeak_caverns','emberpeak_volcano','sunken_abyss','drowned_spire','the_void','sundered_rift','crimson_wastes','emberfall_ridge','astral_expanse']);
const activeZones = new Set(['whispering_meadows','dark_forest']);
export const hasTerrainArt = key => atlasKeys.has(key);
export const hasConnectedTerrain = key => activeZones.has(key);
export const point = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite) ? value.slice() : null;
export const FOREST_LEVEL = 15;
export function isBattleActive(battle) { return battle?.status === 'active'; }
export function normalizeSceneContext(character, battle) {
  const zoneKey = typeof character?.zone?.key === 'string' ? character.zone.key : null;
  const active = isBattleActive(battle);
  return {
    zoneKey, level: Number(character?.level) || 0,
    // Only Warrior has an authored hero asset; unknown classes use neutral generic art.
    heroId: character?.base_class === 'warrior' ? 'warrior' : 'generic',
    active, playerHp: Number(active ? battle.character_hp : character?.hp) || 0,
    enemyHp: active ? Number(battle.monster_hp) || 0 : 0,
    enemyId: active ? battle.monster?.key || 'unknown' : 'unknown',
    extraCount: active && Array.isArray(battle.battle_monsters) ? battle.battle_monsters.filter(m => m.hp > 0).length : 0,
    enemyName: active ? battle.monster?.name || 'Encounter' : null,
  };
}
// Derive the requested zone independently from validated authored lane/geometry,
// never trust the emitted suggested zone, position, or level.
function routeZone(lane, index, position, level) {
  if (!position || !Number.isInteger(index) || index < 0) return null;
  if (lane === 'main' || lane === 'bridge') return 'whispering_meadows';
  if (!['road','ruins','forestBridge'].includes(lane)) return null;
  if ((lane !== 'road' || index > 0) && level < FOREST_LEVEL) return null;
  return lane === 'road' && position[2] >= -36 ? 'whispering_meadows' : 'dark_forest';
}
export function sceneSpawn(zoneKey, scene, level) {
  if (zoneKey === 'whispering_meadows') return point(scene?.waypoints?.spawn);
  if (zoneKey === 'dark_forest' && level >= FOREST_LEVEL) return point(scene?.waypoints?.forestEntrance);
  return null;
}
export function acceptPresentationMove(request, zoneKey, battle, scene, level=0) {
  if (isBattleActive(battle) || !hasConnectedTerrain(zoneKey) || (request?.zoneKey && request.zoneKey !== zoneKey)) return null;
  const lane = scene?.routes?.[request?.lane];
  if (!Array.isArray(lane) || !Number.isInteger(request?.index) || request.index < 0 || request.index >= lane.length) return null;
  const p = point(lane[request.index]);
  return routeZone(request.lane, request.index, p, level) === zoneKey ? p : null;
}
export function battleVisual(context, heroPosition, scene) {
  const fallback = sceneSpawn(context.zoneKey, scene, context.level);
  const hero = fallback ? (point(heroPosition) || fallback) : null;
  let enemy = null;
  if (hero && context.active) {
    // Nearest lane in the actual server-provided region. No hitboxes or server
    // positions: this only poses the current server encounter on authored terrain.
    let nearest = null;
    for (const [lane, route] of Object.entries(scene?.routes || {})) {
      if (!Array.isArray(route)) continue;
      for (let i=0; i<route.length; i++) {
        const q=point(route[i]);
        if (routeZone(lane,i,q,context.level)!==context.zoneKey) continue;
        const d=Math.hypot(q[0]-hero[0],q[2]-hero[2]);
        if (!nearest || d<nearest.d) nearest={lane,route,i,d};
      }
    }
    if (nearest) {
      // Route samples have uneven spacing. Choose a fighting distance in world
      // units on this lane, stopping at its zone boundary in either direction.
      let best = Infinity;
      for (const step of [1,-1]) {
        for (let j=nearest.i+step; j>=0 && j<nearest.route.length; j+=step) {
          const q=point(nearest.route[j]);
          if (routeZone(nearest.lane,j,q,context.level)!==context.zoneKey) break;
          const distance=Math.hypot(q[0]-hero[0],q[2]-hero[2]);
          const error=Math.abs(distance-3);
          if (error<best) { best=error; enemy=q; }
          if (distance>=3) break;
        }
      }
    }
  }
  return {
    show: !!hero, heroId: context.heroId,
    playerHp: context.playerHp, enemyHp: context.enemyHp, enemyId: context.enemyId,
    heroPosition: hero, enemyPosition: enemy || hero,
  };
}
