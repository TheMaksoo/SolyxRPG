import assert from 'node:assert/strict';
import {terrainArt, palettes} from './world-art.mjs';
import {zoneFixtures,monsters,initDemo,attack,recover} from './zones.mjs';
const a=zoneFixtures(6);assert.equal(a.length,11);assert.equal(a.filter(z=>z.unlocked).length,1);assert.equal(a[10].zone.min_level,200);assert.equal(zoneFixtures(200).filter(z=>z.unlocked).length,11);
for(const key of Object.keys(palettes)){const art=terrainArt(key);assert.ok(art.length>3000);assert.ok(!/NaN|undefined|<script/.test(art));assert.equal(art,terrainArt(key));}
let s=initDemo();s=attack(s);assert.equal(s.monsterHp,18);assert.equal(s.playerHp,144);s=attack(s,true);assert.equal(s.kills,1);assert.equal(s.gold,6);assert.equal(s.xp,15);assert.equal(s.monsterHp,monsters[1].hp);
s={...s,playerHp:1};s=attack(s);assert.equal(s.playerHp,0);assert.equal(s.active,false);assert.equal(attack(s).playerHp,0);assert.equal(recover(s).playerHp,150);
console.log('PASS: 11 canonical zone gates, deterministic terrain for every region, fixture attack/reward/defeat/recovery.');
