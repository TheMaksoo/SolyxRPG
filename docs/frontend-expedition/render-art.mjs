import fs from 'node:fs';
import {terrainArt} from './world-art.mjs';
import {zoneFixtures} from './zones.mjs';
const catalog=zoneFixtures(200);
let blocks='';
for(let i=0;i<catalog.length;i++){
 const z=catalog[i].zone;const x=30+(i%3)*510,y=126+Math.floor(i/3)*326;
 blocks+= '<g transform="translate('+x+' '+y+')"><rect width="488" height="305" rx="13" fill="#192721" stroke="#394a42"/><text x="20" y="34" fill="#e5c27e" font-size="12" font-family="sans-serif" letter-spacing="2">REGION '+String(i+1).padStart(2,'0')+' · LV '+z.min_level+'</text><g transform="translate(7 -20) scale(.57)">'+terrainArt(z.key)+'</g><text x="20" y="285" fill="#f3edde" font-family="Georgia,serif" font-size="21">'+z.name+'</text><text x="468" y="285" fill="#c4c6b7" font-family="sans-serif" font-size="12" text-anchor="end">'+z.danger.toUpperCase()+'</text></g>';
}
fs.writeFileSync('region-art-board.svg','<svg xmlns="http://www.w3.org/2000/svg" width="1570" height="1445" viewBox="0 0 1570 1445"><rect width="1570" height="1445" fill="#111917"/><text x="32" y="49" fill="#e5c27e" font-family="sans-serif" font-size="14" letter-spacing="4">SOLYX RPG / FRONTEND LAB</text><text x="30" y="94" fill="#f0eee3" font-family="Georgia,serif" font-size="36">World Atlas — procedural realm studies</text><text x="1538" y="92" text-anchor="end" fill="#a9b5a8" font-family="sans-serif" font-size="14">Actual region catalog · illustrative geometry</text>'+blocks+'</svg>');
