import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
class Element{constructor(){this.handlers={};this.attributes={};this.children=[];this.style={};this.textContent='';this.disabled=false;this.innerHTML=''}setAttribute(k,v){this.attributes[k]=v}addEventListener(k,v){this.handlers[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}querySelector(q){return this.children.find(e=>e.attributes['aria-pressed']==='true')}focus(){this.focused=true}click(){if(!this.disabled)this.handlers.click?.()}}
let elements=Object.fromEntries(ids.map(id=>[id,new Element()]));let tick=null;
const context={document:{getElementById:id=>elements[id],createElement:()=>new Element()},window:{addEventListener(){}},setInterval:fn=>{tick=fn;return 1},clearInterval:()=>{tick=null}};
const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];vm.runInNewContext(script,context);
assert.equal(elements.regions.children.length,11);assert.equal(elements['zone-title'].textContent,'Whispering Meadows');assert.ok(elements.terrain.innerHTML.length>10000);
elements.regions.children[1].click();assert.equal(elements['zone-title'].textContent,'Dark Forest');assert.equal(elements.travel.disabled,true);assert.ok(elements.regions.children[1].focused);
elements.regions.children[0].click();elements.travel.click();assert.equal(elements.travel.disabled,false);
elements.attack.click();assert.equal(elements['monster-hp'].textContent,'18 / 32');
elements.skill.click();assert.equal(elements.kills.textContent,'1');assert.equal(elements.gold.textContent,'6');assert.equal(elements['monster-name'].textContent,'Brook Sprite');
elements.auto.click();assert.equal(elements.auto.attributes['aria-pressed'],'true');assert.equal(typeof tick,'function');tick();elements.auto.click();assert.equal(tick,null);assert.equal(elements.auto.attributes['aria-pressed'],'false');
elements.rest.click();assert.equal(elements['player-hp'].textContent,'150 / 150');
console.log('PASS: standalone entrypoint module executed with simulated DOM; 11 selectable regions, lock state, focus, manual attack, skill reward, auto start/stop, recovery and UI updates.');
