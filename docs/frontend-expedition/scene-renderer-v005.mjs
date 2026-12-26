/** Native WebGL rendering for actual authored world and existing concept atlas.
 * Every Blender primitive uses transformed world-space vertices and material
 * derived lighting from the loader; no server calls, physics or combat economy.
 */
import {clamp,actorMesh,ringMesh} from './scene-core.mjs';
import {meadowCamera,meadowCameraFrame,adjustMeadowCamera,nearestRouteScreenPoint,battlePoseV4} from './scene-camera-v004.mjs';
export function createConnectedRenderer(canvas,world,legacy,{routeTo=null,onProject=()=>{},onFrame=()=>{},reduceMotion=false,onError=()=>{},actors={}}={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,stencil:false,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL unavailable');
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e)}return s};
 const vs=shader(gl.VERTEX_SHADER,'attribute vec3 aPosition; attribute vec4 aColor; uniform mat4 uCamera; uniform vec3 uTranslate; uniform float uYaw; uniform float uFlash; uniform float uLight; varying vec3 vColor; void main(){float c=cos(uYaw),s=sin(uYaw);vec3 q=vec3(aPosition.x*c-aPosition.z*s,aPosition.y,aPosition.x*s+aPosition.z*c)+uTranslate;gl_Position=uCamera*vec4(q,1.0);vColor=mix(aColor.rgb*uLight,vec3(1.0,0.30,0.16),uFlash*0.5);}');
 const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec3 vColor; void main(){vec3 c=max(vec3(0.0),vColor);vec3 lo=c*12.92;vec3 hi=1.055*pow(c,vec3(0.4166667))-0.055;gl_FragColor=vec4(mix(lo,hi,step(vec3(0.0031308),c)),1.0);}');
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){const e=gl.getProgramInfoLog(program);gl.deleteProgram(program);throw Error(e)}
 const pos=gl.getAttribLocation(program,'aPosition'),col=gl.getAttribLocation(program,'aColor'),cameraLoc=gl.getUniformLocation(program,'uCamera'),translate=gl.getUniformLocation(program,'uTranslate'),yawLoc=gl.getUniformLocation(program,'uYaw'),flashLoc=gl.getUniformLocation(program,'uFlash');
 const lightLoc=gl.getUniformLocation(program,'uLight');
 const buffers=new Map(),gpu=(id,m)=>{if(buffers.has(id))return buffers.get(id);const mk=(t,d)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b};const v={position:mk(gl.ARRAY_BUFFER,m.position),color:mk(gl.ARRAY_BUFFER,m.color),indices:mk(gl.ELEMENT_ARRAY_BUFFER,m.indices),count:m.indices.length};buffers.set(id,v);return v};
 const draw=(m,t=[0,0,0],yaw=0,flash=0)=>{gl.uniform3fv(translate,t);gl.uniform1f(yawLoc,yaw);gl.uniform1f(flashLoc,flash);gl.bindBuffer(gl.ARRAY_BUFFER,m.position);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,m.color);gl.vertexAttribPointer(col,4,gl.UNSIGNED_BYTE,true,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indices);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0)};
 const environment=world.parts.map((m,i)=>({
   mesh:gpu('blender:'+i,m),
   fire:['Ember','Forest | fire','Forest | ember'].includes(m.material),
   water:['Brook ripple','Forest | ripple'].includes(m.material)
 }));
 const actorParts=(id,fallback)=>{const a=actors[id];return a?.parts?.length?a.parts.map((m,i)=>gpu('actor:'+id+':'+i,m)):[gpu('actor:'+id,actorMesh(fallback))]};
 let heroId='warrior',heroMesh=actorParts(heroId,'warden');const heroRing=gpu('hero-ring',ringMesh('#5cc7f5')),foeRing=gpu('foe-ring',ringMesh('#e8482f')),gateRing=gpu('gate-ring',ringMesh('#eab308')),brookRing=gpu('brook-ring',ringMesh('#5cc7f5'));
 let enemyId='meadow_rat',foe=actorParts(enemyId,enemyId);
 let region='whispering_meadows',hero=[...world.waypoints.Waypoint_Spawn],enemy=[...hero],heroNow=[...hero],enemyNow=[...enemy],gate=[...world.waypoints.Waypoint_DarkForestExit],brook=[...world.waypoints.Waypoint_BrookCrossing],camera=meadowCamera(hero),follow=true,inspecting=false,visible=true,deadHero=false,deadEnemy=false,phase='idle',started=0,raf=0,destroyed=false,frameCSS=null,seen=0;
 const actual=key=>key==='whispering_meadows'||key==='dark_forest';
 const lerp=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k);
 const targetIn=(a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2];return Math.atan2(-dx,dz)};
 const resize=()=>{const r=canvas.getBoundingClientRect(),dpr=Math.min(r.width<600?1.25:1.7,Math.max(1,globalThis.devicePixelRatio||1)),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(canvas.width!==w||canvas.height!==h){dirty=true;canvas.width=w;canvas.height=h}return {w,h,cw:r.width,ch:r.height}};
 let exploration=null;
 function focusEncounter(){
   const dx=enemy[0]-hero[0], dz=enemy[2]-hero[2];
   const center=hero.map((v,i)=>(v+enemy[i])/2);
   center[1]+=.55;
   follow=false;
   camera={target:center,yaw:Math.atan2(-dz,dx)+.23,pitch:.6,zoom:Math.max(3.9,Math.hypot(dx,dz)+1.4)};
 }
 // Retarget from the next safe sample if another landmark is picked mid-stride.
 let trail=[], speed=0, facing=0, dirty=true;
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 function travel(destination){
   const start=trail[0] || hero;
   const path=routeTo(start,destination);
   trail=path.length ? (trail.length ? [start,...path] : path) : [];
   speed=Math.max(.006,trail.reduce((d,p,i)=>d+distance(p,trail[i-1] || heroNow),0)/1800);
 }
 function advance(dt){
   let budget=dt*speed;
   while(trail.length){
     const next=trail[0], d=distance(heroNow,next);
     if(d>.001)facing=targetIn(heroNow,next);
     if(d>budget)return lerp(heroNow,next,budget/d);
     budget-=d;
     heroNow=trail.shift();
   }
   return hero;
 }
 function render(now){
   if(destroyed)return;
   raf=requestAnimationFrame(render);
   const {w,h,cw,ch}=resize();
   if(!dirty && frameCSS && cw===frameCSS.width && ch===frameCSS.height &&
      (reduceMotion || now-seen<1000/(cw<600?30:60)-1))return;
   dirty=false;
   const dt=Math.max(0,Math.min(100,now-(seen||now-16)));seen=now;const weight=reduceMotion?1:1-Math.exp(-dt/75);
   if(reduceMotion || exploration)trail=[];
   heroNow=routeTo ? advance(dt) : lerp(heroNow,hero,weight);
   enemyNow=exploration ? enemy : lerp(enemyNow,enemy,weight);
   if(follow&&actual(region))camera={...camera,target:lerp(camera.target,[heroNow[0],heroNow[1]+.3,heroNow[2]],reduceMotion ? 1 : trail.length ? .55 : .25)};
   let elapsed=(now-started)/360;
   if(phase==='exchange' && elapsed>=1){phase='counter';started+=360;elapsed--}
   if(elapsed>=1)phase='idle';
   const strike=phase==='strike'||phase==='exchange';const pose=battlePoseV4(heroNow,enemyNow,elapsed,strike?'strike':phase,reduceMotion);
   const frame=meadowCameraFrame(camera,w,h);frameCSS={...meadowCameraFrame(camera,cw,ch),width:cw,height:ch};
   gl.viewport(0,0,w,h);gl.clearColor(.045,.047,.046,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(program);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.uniformMatrix4fv(cameraLoc,false,frame.matrix);
   gl.uniform1f(lightLoc,1);
   if(actual(region)){
     for(const {mesh,fire,water} of environment){
       const glow=reduceMotion?1:fire?1+.16*Math.sin(now*.009)+.07*Math.sin(now*.023):water?1+.18*Math.sin(now*.003):1;
       if(fire||water)gl.uniform1f(lightLoc,glow);
       draw(mesh);
       if(fire||water)gl.uniform1f(lightLoc,1);
     }
   }else if(legacy.has(region))draw(gpu('legacy:'+region,legacy.get(region)));
   if(visible&&actual(region)){
     draw(gateRing,gate);draw(brookRing,brook);
     if(!deadHero){draw(heroRing,pose.hero);const body=[...pose.hero];
       if(trail.length)body[1]+=.055*Math.abs(Math.sin(now*.014));
       for(const mesh of heroMesh)draw(mesh,body,deadEnemy?facing:targetIn(pose.hero,pose.enemy),phase==='counter'?pose.flash:0)}
     if(!deadEnemy){draw(foeRing,pose.enemy);for(const mesh of foe)draw(mesh,pose.enemy,targetIn(pose.enemy,pose.hero),strike?pose.flash:0)}
     onFrame({hero:frameCSS.project([pose.hero[0],pose.hero[1]+2,pose.hero[2]]),enemy:frameCSS.project([pose.enemy[0],pose.enemy[1]+1.55,pose.enemy[2]]),gate:frameCSS.project([gate[0],gate[1]+1.0,gate[2]]),brook:frameCSS.project([brook[0],brook[1]+1,brook[2]])});
   }else onFrame(null);
   onProject(visible&&actual(region)&&!exploration?frameCSS.project:null,cw,ch);
 }
 const loss=e=>{e.preventDefault();dispose();onError('WebGL context lost; actual map render shown.')};canvas.addEventListener('webglcontextlost',loss);raf=requestAnimationFrame(render);
 function dispose(){if(destroyed)return;destroyed=true;cancelAnimationFrame(raf);canvas.removeEventListener('webglcontextlost',loss);for(const m of buffers.values()){gl.deleteBuffer(m.position);gl.deleteBuffer(m.color);gl.deleteBuffer(m.indices)}gl.deleteProgram(program)}
 return {
   setReducedMotion(value){reduceMotion=value;dirty=true;phase='idle'},
   setRegion(next,{inspect=false}={}){dirty=true;if(!actual(next)&&!legacy.has(next))return false;if(region!==next||inspecting!==inspect){region=next;inspecting=inspect;follow=actual(next)&&!inspect;if(inspect&&actual(next)){const target=next==='dark_forest'?world.waypoints.Waypoint_FirewatchShrine:world.waypoints.Waypoint_Spawn;camera={...meadowCamera(target),zoom:25}}else if(follow && routeTo)camera=meadowCamera(hero);else if(!actual(next))camera={...meadowCamera([0,0,0]),zoom:7};}return true},
   setCombat({show=true,heroId:nextHero='warrior',enemyId:id='meadow_rat',playerHp=1,enemyHp=1,heroPosition=null,enemyPosition=null,gatePosition=null,brookPosition=null}={}){
     dirty=true;
     if(routeTo && heroPosition && distance(hero,heroPosition)>0 && !reduceMotion && enemyHp<=0)travel(heroPosition);
     visible=show;if(heroId!==nextHero){heroId=nextHero;heroMesh=actorParts(heroId,'warden')}deadHero=playerHp<=0;deadEnemy=enemyHp<=0;if(heroPosition)hero=[...heroPosition];if(enemyPosition)enemy=[...enemyPosition];if(gatePosition)gate=[...gatePosition];if(brookPosition)brook=[...brookPosition];if(enemyId!==id){enemyId=id;foe=actorParts(id,['forest_stalker','shadow_wolf'].includes(id)?'wild_boar':id==='dark_spirit'?'brook_sprite':id==='rogue_knight'?'warden':id)}
   },
   encounter(active){
     dirty=true;
     if(active && !exploration && actual(region)){
       exploration={camera,follow,region};
       focusEncounter();
     }else if(!active && exploration){
       if(exploration.region===region)({camera,follow}=exploration);
       exploration=null;phase='idle';
     }
   },
   animate(next){if(!reduceMotion && ['strike','counter','exchange'].includes(next)){phase=next;started=performance.now()}},
   camera(action){dirty=true;if(action==='reset'&&exploration){focusEncounter()}else if(action==='overview'){follow=false;camera={...meadowCamera([0,0,-36]),zoom:72}}else if(action==='reset'){follow=actual(region);camera=follow?meadowCamera(hero):{...meadowCamera([0,0,0]),zoom:7}}else camera=adjustMeadowCamera(camera,action,hero)},
   drag(dx,dy){dirty=true;camera={...camera,yaw:camera.yaw-dx*.008,pitch:clamp(camera.pitch+dy*.006,.35,1.2)}},
   pick(x,y,routes){return frameCSS&&actual(region)?nearestRouteScreenPoint(frameCSS,routes,x,y):null},dispose
 }
}
