// Canonical names, level gates and danger from database/seeders/ZoneSeeder.php at main 9083bbb.
// IDs and player unlock state are demo-only in the standalone view, not DB IDs.
const catalog=[
['whispering_meadows','Whispering Meadows','safe',1],
['dark_forest','Dark Forest','medium',15],
['frostpeak_caverns','Frostpeak Caverns','high',24],
['emberpeak_volcano','Emberpeak Volcano','high',32],
['sunken_abyss','Sunken Abyss','deadly',50],
['drowned_spire','The Drowned Spire','deadly',75],
['the_void','The Void','deadly',100],
['sundered_rift','The Sundered Rift','deadly',120],
['crimson_wastes','Crimson Wastes','deadly',150],
['emberfall_ridge','Emberfall Ridge','deadly',175],
['astral_expanse','Astral Expanse','deadly',200],
];
export const zoneFixtures=level=>catalog.map(([key,name,danger,min_level],id)=>({zone:{key,name,danger,min_level,id:'fixture-'+id},unlocked:level>=min_level,is_frontier:false,reward_penalty_pct:null,pet_food_bonus_pct:null}));
// Early zone encounter names and stats are from MonsterSeeder.php. Combat rules below are a prototype only.
export const monsters=[
{key:'meadow_rat',name:'Meadow Rat',hp:32,atk:6,gold:6,xp:15,min_level:1},
{key:'brook_sprite',name:'Brook Sprite',hp:30,atk:9,gold:8,xp:15,min_level:1},
{key:'wild_boar',name:'Wild Boar',hp:110,atk:18,gold:27,xp:68,min_level:6},
{key:'bandit_scout',name:'Bandit Scout',hp:190,atk:28,gold:46,xp:120,min_level:11},
{key:'giant_spider',name:'Giant Spider',hp:450,atk:50,gold:293,xp:900,min_level:14}
];
export const initDemo=()=>({level:6,playerHp:150,playerMaxHp:150,gold:0,xp:0,kills:0,index:0,monsterHp:monsters[0].hp,last:'Ready to explore.',active:false,herbs:0});
export function attack(state,skill=false) {
 if(state.playerHp<=0)return {...state,active:false,last:'Recover at camp to continue.'};
 const m=monsters[state.index]; const hit=skill?30:14;
 let n={...state,monsterHp:Math.max(0,state.monsterHp-hit),last:skill?'Heavy strike · '+hit:'Attack · '+hit};
 if(n.monsterHp===0){
   n={...n,kills:n.kills+1,gold:n.gold+m.gold,xp:n.xp+m.xp,herbs:n.herbs+(n.kills%3===0?1:0),last:m.name+' defeated · +'+m.gold+' gold · +'+m.xp+' XP'};
   n.index=(state.index+1)%3;n.monsterHp=monsters[n.index].hp;
 } else {n.playerHp=Math.max(0,state.playerHp-m.atk);if(n.playerHp===0){n.active=false;n.last='Defeated · recover at camp.'}}
 return n;
}
export function recover(state){return {...state,active:false,playerHp:state.playerMaxHp,last:'Restored health at camp.'}}
