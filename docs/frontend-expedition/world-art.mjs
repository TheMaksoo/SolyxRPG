/** Original low-poly isometric concept art. Coordinates are illustrative, not game geography.
 *  Pure output: safe to render with SVG; no dependencies, network or browser globals.
 */
export const palettes = {
 whispering_meadows: ['#9bb66b','#658755','#4c7049','#bfc78c','#789a78','#d2ba77'],
 dark_forest: ['#54796d','#36594f','#2a463e','#94ac79','#466962','#c7aa72'],
 frostpeak_caverns: ['#afc9ce','#6c919d','#526f84','#e4eded','#92b6d2','#d7d1bb'],
 emberpeak_volcano: ['#8d574c','#693d40','#462f37','#cd8d54','#c76443','#e6af6b'],
 sunken_abyss: ['#4c8093','#365569','#263f52','#83c2b9','#5a8ea1','#c3bd91'],
 drowned_spire: ['#668c8b','#426b73','#344d5c','#b6c4a0','#6cabae','#d1be96'],
 the_void: ['#655f8f','#473d73','#362f52','#ae9cc9','#726aaf','#ddba86'],
 sundered_rift: ['#6973a3','#495584','#344263','#aab0d4','#8c81c2','#d7c6a9'],
 crimson_wastes: ['#b67a5f','#895044','#663a3a','#d2ab81','#af6359','#e2c180'],
 emberfall_ridge: ['#b38b58','#80603d','#594934','#d9be79','#ab7353','#ead3a4'],
 astral_expanse: ['#817fa7','#575a8c','#45446a','#bbcee0','#9c9adc','#e7d8b7'],
};
export function seedFor(name) { let h=2166136261; for(const c of String(name))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0; }
export function terrainArt(key, detail = true, faceSink = null) {
  const palette=palettes[key] || palettes.whispering_meadows;
  const [top,left,right,light,tree,gold]=palette;
  const water = ({emberpeak_volcano:'#d66e40',emberfall_ridge:'#b97038',crimson_wastes:'#a66f4c',the_void:'#7662a7',sundered_rift:'#8a76bd',astral_expanse:'#879dcf',sunken_abyss:'#355d77',drowned_spire:'#447f82'})[key] || '#578e93';
  const channel=(x,y)=>key==='the_void'||key==='sundered_rift'?Math.abs(x+y-10)<.8:key==='sunken_abyss'?Math.hypot(x-6,y-5)<2.7:key==='emberpeak_volcano'?Math.abs(x-5.7)<1.1:key==='crimson_wastes'?Math.abs(y-4)<.65:Math.abs(x-y-2)<1.1;
  const road=(x,y)=>key==='drowned_spire'?Math.abs(x-3)<.8:key==='the_void'||key==='sundered_rift'?Math.abs(x-y-2)<.8:Math.abs(x+y-11)<1.2;
  let rng=seedFor(key); const rand=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296);
  const iso=(x,y,z=0)=>[420+(x-y)*23,190+(x+y)*11.5-z*30];
  const p=(pts)=>pts.map(q=>iso(...q).map(n=>n.toFixed(1)).join(',')).join(' ');
  const face=(q,fill)=>{if(faceSink)faceSink(q,fill);};
  const solid=(x,y,z,w,d,t,colors)=>{
    if(!faceSink)return;
    const [a,b,c]=colors, X=x+w,Y=y+d,Z=z+t;
    face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],a);
    face([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],b);
    face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],c);
    face([[x,y,z],[x,y,Z],[X,y,Z],[X,y,z]],c);
    face([[x,y,z],[x,Y,z],[x,Y,Z],[x,y,Z]],b);
    face([[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],c);
  };
  const poly=(q,fill,opacity=1,stroke='none',record=true)=>{
    if(record)face(q,fill);
    return '<polygon points="'+p(q)+'" fill="'+fill+'" opacity="'+opacity+'" stroke="'+stroke+'" stroke-width=".65"/>';
  };
  const cube=(x,y,z,w,d,h,colors)=>{
    solid(x,y,z,w,d,h,colors);
    return [
    poly([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]],colors[1],1,'none',false),
    poly([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],colors[2],1,'none',false),
    poly([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],colors[0],1,'none',false)
  ].join('');};
  const cone=(x,y,z,r,h,colors)=>{
    face([[x-r,y,z],[x,y-r,z],[x+r,y,z],[x,y+r,z]],colors[2]);
    return [
    poly([[x-r,y,z],[x,y+r,z],[x,y,z+h]],colors[1]),poly([[x,y+r,z],[x+r,y,z],[x,y,z+h]],colors[2]),poly([[x+r,y,z],[x,y-r,z],[x,y,z+h]],colors[0]),poly([[x,y-r,z],[x-r,y,z],[x,y,z+h]],colors[0])].join('');};
  let out='<ellipse cx="420" cy="405" rx="315" ry="62" fill="#060c0d" opacity=".3"/>';
  const heights=new Map();
  const N=12; const inside=(x,y)=>x>=0&&y>=0&&x<N&&y<N&&Math.abs(x-5.5)+Math.abs(y-5.5)<9.3;
  const h=(x,y)=>heights.get(x+','+y)??-1.6;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(inside(x,y)){
    const edge=Math.max(Math.abs(x-5.5),Math.abs(y-5.5));
    const hill=Math.max(0, .6-edge*.12),stream=channel(x,y);
    const path=road(x,y);
    let z=stream?-.16:path?.12:Math.round((hill+rand()*.45)*4)/4;
    if(key.includes('frost')||key.includes('volcano'))z+=path?0:Math.max(0,2.1-Math.hypot(x-3,y-3)*.65);
    heights.set(x+','+y,z);
  }
  for(let s=0;s<2*N;s++)for(let y=0;y<N;y++){let x=s-y;if(!inside(x,y))continue;
    let z=h(x,y);let xh=h(x+1,y),yh=h(x,y+1);
    if(yh<z)out+=poly([[x,y+1,yh],[x+1,y+1,yh],[x+1,y+1,z],[x,y+1,z]],left,1,'none',false);
    if(xh<z)out+=poly([[x+1,y,xh],[x+1,y+1,xh],[x+1,y+1,z],[x+1,y,z]],right,1,'none',false);
    const stream=channel(x,y), path=road(x,y);
    const tileColor=stream?water:path?gold:(rand()>.72?light:top);
    // Export only exposed terrain faces; omit overlapping internal voxel faces.
    if(faceSink){
      const zBack=h(x,y-1),zLeft=h(x-1,y);
      face([[x,y,z],[x+1,y,z],[x+1,y+1,z],[x,y+1,z]],tileColor);
      face([[x,y,-1.6],[x+1,y,-1.6],[x+1,y+1,-1.6],[x,y+1,-1.6]],right);
      if(yh<z)face([[x,y+1,yh],[x+1,y+1,yh],[x+1,y+1,z],[x,y+1,z]],left);
      if(xh<z)face([[x+1,y,xh],[x+1,y+1,xh],[x+1,y+1,z],[x+1,y,z]],right);
      if(zBack<z)face([[x,y,zBack],[x+1,y,zBack],[x+1,y,z],[x,y,z]],right);
      if(zLeft<z)face([[x,y,zLeft],[x,y+1,zLeft],[x,y+1,z],[x,y,z]],left);
    }
    out+=poly([[x,y,z],[x+1,y,z],[x+1,y+1,z],[x,y+1,z]],tileColor,stream?.87:1,stream?'none':'#283c3a',false);
    if(!detail)continue;
    if(stream){if(rand()>.4)out+=poly([[x+.1,y+.3,z+.01],[x+.6,y+.3,z+.01],[x+.75,y+.41,z+.01],[x+.2,y+.41,z+.01]],key==='emberpeak_volcano'?'#ffc062':'#c5e1d3',.48);continue;}
    if(path)continue;
    const landmark = x===3 && y===3;
    if (landmark) {
      if(key==='emberpeak_volcano'){
        out+=cone(x+.5,y+.5,z,.95,2.1,[tree,left,right]);
        out+=poly([[x+.28,y+.5,z+1.79],[x+.5,y+.72,z+1.79],[x+.72,y+.5,z+1.79],[x+.5,y+.28,z+1.79]],'#f6a05d');
        out+=cone(x+.5,y+.5,z+1.78,.23,.65,['#f5cb91','#ae6749','#b99172']);
      }else if(key==='drowned_spire'||key==='sunken_abyss'){
        out+=cube(x+.08,y+.08,z,.84,.84,2.15,[light,left,right]);
        out+=cube(x+.2,y+.2,z+2.15,.62,.62,.75,[light,tree,left]);
        out+=cone(x+.51,y+.51,z+2.9,.51,.7,[light,left,right]);
      }else if(key==='the_void'||key==='sundered_rift'||key==='astral_expanse'){
        out+=cone(x+.5,y+.5,z,.6,2.2,[light,tree,right]);
        out+=cone(x+.5,y+.5,z+1.2,.35,1.3,[light,gold,tree]);
      }else if(key==='frostpeak_caverns'){
        out+=cone(x+.5,y+.5,z,1.2,2.6,[light,tree,right]);
        out+=cone(x+.5,y+.5,z+1.5,.57,1.1,['#f6fbfb','#d5e8e9','#b1c7d3']);
      }else if(key==='crimson_wastes'||key==='emberfall_ridge'){
        out+=cube(x+.17,y+.12,z,.7,.75,1.1,[light,left,right]);
        out+=cone(x+.52,y+.5,z+1.1,.51,1.05,[light,tree,right]);
      }else{
        out+=cube(x+.05,y+.1,z,.9,.8,.82,['#b8aa87','#806c55','#a48b64']);
        out+=cone(x+.48,y+.48,z+.82,.72,.74,['#987352','#735242','#b09270']);
        out+=cube(x+.32,y+.86,z+.05,.18,.04,.45,['#4a352c','#4a352c','#4a352c']);
      }
    } else if(rand()>.60&&Math.abs(x-5)+Math.abs(y-6)>3){
       const tx=x+.48,ty=y+.47;
       if(key.includes('frost')||key.includes('void')||key.includes('rift')||key.includes('astral')){
         out+=cone(tx,ty,z,.34,1.35+rand()*.9,[light,tree,right]);
       } else if(key.includes('volcano')||key.includes('wastes')||key.includes('ridge')){
         out+=cone(tx,ty,z,.42,.55+rand()*.9,[light,left,right]);
       } else {
         out+=cube(tx-.06,ty-.06,z,.12,.12,.55,[gold,left,right]);
         const ht=.96+rand()*.70;out+=cone(tx,ty,z+.28,.62,ht,[light,tree,left]);out+=cone(tx,ty,z+.73,.46,ht*.84,[light,tree,right]);
       }
    } else if(rand()>.55) {
       out+=cone(x+.36,y+.55,z,.15,.22,[light,left,right]);
    }
  }
  return out;
}
