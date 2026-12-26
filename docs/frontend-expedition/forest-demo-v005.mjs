/** Local review-only combat and fast progression. Canonical encounter names,
 * level gates and listed base stats are from MonsterSeeder.php; character
 * damage, XP thresholds, resets and rewards are NOT server mechanics. */
import {monsters} from './zones.mjs';
export const forestMonsters=[
 {key:'forest_stalker',name:'Forest Stalker',hp:255,atk:37,gold:63,xp:165,min_level:15},
 {key:'shadow_wolf',name:'Shadow Wolf',hp:300,atk:42,gold:77,xp:200,min_level:18},
 {key:'dark_spirit',name:'Dark Spirit',hp:340,atk:46,gold:95,xp:250,min_level:21},
 {key:'rogue_knight',name:'Rogue Knight',hp:650,atk:75,gold:503,xp:1600,min_level:23}
];
export const rosterFor=(zone,level)=>(zone==='dark_forest'?forestMonsters:monsters).filter(m=>m.min_level<=level);
export const chosenMonster=s=>rosterFor(s.zone,s.level).find(m=>m.key===s.enemyId)??rosterFor(s.zone,s.level)[0];
export function initConnectedDemo(){return {zone:'whispering_meadows',level:14,playerHp:380,playerMaxHp:380,gold:0,xp:0,kills:0,zoneKills:{whispering_meadows:0,dark_forest:0},enemyId:'meadow_rat',monsterHp:32,last:'Local review character ready.'}}
export function zoneChangeDemo(s,zone){if(zone===s.zone)return s;if(!['whispering_meadows','dark_forest'].includes(zone)||zone==='dark_forest'&&s.level<15)return s;const m=rosterFor(zone,s.level)[0];return {...s,zone,enemyId:m.key,monsterHp:m.hp,last:'Entered '+(zone==='dark_forest'?'Dark Forest':'Whispering Meadows')+' · local fixture only.'}}
export function demoTurn(s,heavy=false){
 if(s.playerHp<=0)return {...s,last:'Recover at camp or shrine.'};const m=chosenMonster(s),damage=heavy?80:48;let n={...s,monsterHp:Math.max(0,s.monsterHp-damage),last:(heavy?'Heavy strike':'Attack')+' · '+damage};
 if(n.monsterHp>0){n.playerHp=Math.max(0,s.playerHp-m.atk);if(n.playerHp===0)n.last='Defeated · recover at camp or shrine.';return n}
 n.kills=s.kills+1;n.zoneKills={...s.zoneKills,[s.zone]:s.zoneKills[s.zone]+1};n.gold=s.gold+m.gold;n.xp=s.xp+m.xp;
 // A deliberately accelerated, explicitly labelled review unlock. Do not copy this into backend progression.
 if(n.level===14&&n.xp>=30)n.level=15;const available=rosterFor(s.zone,n.level),index=available.findIndex(e=>e.key===m.key);const next=available[(index+1)%available.length];n.enemyId=next.key;n.monsterHp=next.hp;n.last=m.name+' defeated · +'+m.gold+' gold · +'+m.xp+' XP'+(n.level>s.level?' · local Lv 15 gate unlocked':'');return n;
}
export const demoRest=s=>({...s,playerHp:s.playerMaxHp,last:'Restored health at '+(s.zone==='dark_forest'?'Firewatch Shrine':'camp')+' · local fixture.'});
