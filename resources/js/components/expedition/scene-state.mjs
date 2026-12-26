// Display state only. No level/loot/encounter logic and no network calls.
const atlasKeys = new Set(['whispering_meadows','dark_forest','frostpeak_caverns','emberpeak_volcano','sunken_abyss','drowned_spire','the_void','sundered_rift','crimson_wastes','emberfall_ridge','astral_expanse']);
export const hasTerrainArt = key => atlasKeys.has(key);
export const point = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite) ? value.slice() : null;
export function isBattleActive(battle) {
  return battle?.status === 'active';
}
export function normalizeSceneContext(character, battle) {
  const zoneKey = typeof character?.zone?.key === 'string' ? character.zone.key : null;
  const active = isBattleActive(battle);
  return {
    zoneKey, active, playerHp: Number(active ? battle.character_hp : character?.hp) || 0,
    enemyHp: active ? Number(battle.monster_hp) || 0 : 0,
    enemyId: active ? battle.monster?.key || 'unknown' : 'unknown',
    extraCount: active && Array.isArray(battle.battle_monsters) ? battle.battle_monsters.filter(m => m.hp > 0).length : 0,
    // These are only mesh variants already authored in the existing renderer.
    enemyName: active ? battle.monster?.name || 'Encounter' : null,
  };
}
export function acceptPresentationMove(request, zoneKey, battle, scene) {
  if (isBattleActive(battle) || zoneKey !== 'whispering_meadows' || (request?.zoneKey && request.zoneKey !== zoneKey)) return null;
  const lane = scene?.routes?.[request?.lane];
  if (!Array.isArray(lane) || !Number.isInteger(request?.index) || request.index < 0 || request.index >= lane.length) return null;
  // Trust only scene-ready's authored route array, not the emitted arbitrary position.
  return point(lane[request.index]);
}
export function battleVisual(context, heroPosition, scene) {
  const fallback = point(scene?.waypoints?.spawn);
  const route = Array.isArray(scene?.routes?.main) ? scene.routes.main : [];
  const hero = point(heroPosition) || fallback;
  // In combat choose a nearby point on the validated lane. It is not a hitbox
  // or server position, just a display pose for the current actual encounter.
  let enemy = null;
  if (hero && route.length) {
    const nearest = route.reduce((best,p,i) => {
      const q = point(p); if (!q) return best;
      const d = Math.hypot(q[0]-hero[0], q[2]-hero[2]);
      return d < best.d ? { i,d } : best;
    }, {i:0,d:Infinity}).i;
    enemy = point(route[Math.min(route.length-1, nearest+5)]);
    if (nearest+5 >= route.length) enemy = point(route[Math.max(0,nearest-5)]);
  }
  return {
    show: !!hero,
    playerHp: context.playerHp,
    enemyHp: context.enemyHp,
    enemyId: context.enemyId,
    heroPosition: hero,
    enemyPosition: enemy,
  };
}
