import fs from 'node:fs';
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const parts=['world-art.mjs','zones.mjs','preview-controller.mjs'].map(x=>read(x).replace(/^export /gm,''));
fs.writeFileSync(new URL('index.html',import.meta.url),read('preview.template.html').replace('/*HUD_V2*/',()=>read('hud-v2.css')).replace('/*SOURCE_MODULE*/',()=>parts.join('\n\n')));
console.log('Built standalone self-contained preview');
