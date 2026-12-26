import assert from 'node:assert/strict';
import { acceptPresentationMove, battleVisual, normalizeSceneContext, point, hasTerrainArt, sceneSpawn, hasConnectedTerrain } from '../../resources/js/components/expedition/scene-state.mjs';

import { battleCharacter } from '../../resources/js/utils/battleCharacter.mjs';

const before = { id:7, current_zone_id:3, zone:{id:3,key:'dark_forest'}, hp:20, gold:8 };
const turn = { id:7, current_zone_id:3, hp:9 };
assert.deepEqual(battleCharacter(before,turn), {...turn,zone:before.zone});
assert.ok(!('zone' in turn));
for (const update of [{...turn,id:8}, {...turn,current_zone_id:4}, {id:7}, {...turn,zone:null}, {...turn,zone:{id:3,name:'New'}}]) {
  assert.equal(battleCharacter(before,update),update);
}
assert.equal(battleCharacter({...before,zone:{id:4}},turn),turn);
assert.equal(battleCharacter(null,turn),turn);

const character = { name:'Synthetic hero', level:1, base_class:'warrior', hp:23, zone:{key:'whispering_meadows'} };
const battle = { status:'active', character_hp:19, monster_hp:8, monster:{key:'wild_boar',name:'Boar'}, battle_monsters:[{ hp:1 },{ hp:0 }] };
const scene = { routes:{ main:[[0,1,0],[1,1,0],[2,1,0],[3,1,0],[4,1,0],[5,1,0]], bridge:[[10,1,0],[11,1,0]], road:[[5,1,-35],[5,1,-35.5],[5,1,-37],[5,1,-40]], ruins:[[6,1,-45],[7,1,-46]], forestBridge:[[8,1,-50],[9,1,-51]] }, waypoints:{spawn:[0,1,0],forestEntrance:[5,1,-37]} };
assert.deepEqual(normalizeSceneContext(character,battle), {zoneKey:'whispering_meadows',level:1,heroId:'warrior',active:true,playerHp:19,enemyHp:8,enemyId:'wild_boar',extraCount:1,enemyName:'Boar'});
assert.equal(normalizeSceneContext(character,null).enemyHp,0);
assert.equal(normalizeSceneContext({},null).zoneKey,null);
assert.equal(acceptPresentationMove({lane:'bridge',index:1},character.zone.key,battle,scene),null);
assert.equal(acceptPresentationMove({lane:'main',index:1,zoneKey:'dark_forest'},character.zone.key,null,scene),null);
assert.equal(acceptPresentationMove({lane:'main',index:12345},character.zone.key,null,scene),null);
assert.deepEqual(acceptPresentationMove({lane:'main',index:1,position:[999,999,999]},character.zone.key,null,scene),[1,1,0]);
assert.equal(hasTerrainArt('future_unapproved_zone'),false);
assert.equal(hasTerrainArt('whispering_meadows'),true);
assert.equal(acceptPresentationMove({lane:'main',index:0},'dark_forest',null,scene),null);
assert.equal(point([1,NaN,3]),null);
assert.equal(point([1,2]),null);
const display = battleVisual(normalizeSceneContext(character,battle),[0,1,0],scene);
assert.deepEqual(display.heroPosition,[0,1,0]);
assert.deepEqual(display.enemyPosition,[3,1,0]);
const dense = { ...scene, routes:{main:Array.from({length:21},(_,i)=>[i*.2,1,0])} };
assert.deepEqual(battleVisual(normalizeSceneContext(character,battle),[0,1,0],dense).enemyPosition,[3,1,0]);
assert.deepEqual(battleVisual(normalizeSceneContext(character,battle),[4,1,0],dense).enemyPosition,[1,1,0]);
assert.equal(display.enemyHp,8);
assert.equal(battleVisual(normalizeSceneContext(character,null),null,scene).enemyHp,0);
assert.equal(battleVisual(normalizeSceneContext(character,battle),null,null).show,false);
assert.equal(hasConnectedTerrain('dark_forest'),true);
assert.equal(hasConnectedTerrain('the_void'),false);
assert.equal(sceneSpawn('dark_forest',scene,14),null);
assert.deepEqual(sceneSpawn('dark_forest',scene,15),[5,1,-37]);
assert.equal(acceptPresentationMove({lane:'road',index:1,zoneKey:'whispering_meadows'},'whispering_meadows',null,scene,14),null);
assert.equal(acceptPresentationMove({lane:'road',index:2,zoneKey:'whispering_meadows'},'whispering_meadows',null,scene,15),null);
assert.equal(acceptPresentationMove({lane:'main',index:1,zoneKey:'dark_forest'},'dark_forest',null,scene,15),null);
assert.equal(acceptPresentationMove({lane:'forestBridge',index:1,zoneKey:'dark_forest'},'dark_forest',null,scene,14),null);
assert.deepEqual(acceptPresentationMove({lane:'forestBridge',index:1,position:[999,999,999]},'dark_forest',null,scene,15),[9,1,-51]);
assert.equal(acceptPresentationMove({lane:'forestBridge',index:0},'dark_forest',battle,scene,15),null);
const forest=normalizeSceneContext({...character,level:15,base_class:'mage',zone:{key:'dark_forest'}},battle);
assert.equal(forest.heroId,'generic');
assert.deepEqual(battleVisual(forest,null,scene).heroPosition,[5,1,-37]);
assert.ok(battleVisual(forest,null,scene).enemyPosition[2]<-36);
console.log('PASS: existing server state, strictly bounded display navigation and no local economy.');
