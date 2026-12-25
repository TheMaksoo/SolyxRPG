/** Native WebGL 1.0 renderer for the authored GLB. No external assets or network.
 * Renderer owns camera, GPU buffers and display-only animation, never game state.
 */
import {cameraFrame,defaultCamera,adjustCamera,clamp,actorMesh,ringMesh,combatPose,initialActors,meadowSurroundMesh,bridgeMesh} from './scene-core.mjs';
export function createExpeditionRenderer(canvas,terrain,{onFrame=()=>{},reduceMotion=false,onError=()=>{}}={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,stencil:false,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL unavailable');
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e)}return s};
 const vs=shader(gl.VERTEX_SHADER,'attribute vec3 aPosition; attribute vec4 aColor; uniform mat4 uCamera; uniform vec3 uTranslate; uniform float uYaw; uniform float uFlash; varying vec3 vColor; void main(){float c=cos(uYaw),s=sin(uYaw);vec3 q=vec3(aPosition.x*c-aPosition.z*s,aPosition.y,aPosition.x*s+aPosition.z*c)+uTranslate;gl_Position=uCamera*vec4(q,1.0);vColor=mix(aColor.rgb,vec3(1.0,0.30,0.16),uFlash*0.50);}');
 const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec3 vColor; void main(){vec3 c=clamp(vColor,0.0,1.0);gl_FragColor=vec4(pow(c,vec3(0.454545)),1.0);}');
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){const e=gl.getProgramInfoLog(program);gl.deleteProgram(program);throw Error(e)}
 const pos=gl.getAttribLocation(program,'aPosition'),col=gl.getAttribLocation(program,'aColor'),cameraLoc=gl.getUniformLocation(program,'uCamera'),translate=gl.getUniformLocation(program,'uTranslate'),yawLoc=gl.getUniformLocation(program,'uYaw'),flashLoc=gl.getUniformLocation(program,'uFlash');
 const buffers=new Map(),gpu=(id,mesh)=>{if(buffers.has(id))return buffers.get(id);const make=(target,data)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b};const o={position:make(gl.ARRAY_BUFFER,mesh.position),color:make(gl.ARRAY_BUFFER,mesh.color),indices:make(gl.ELEMENT_ARRAY_BUFFER,mesh.indices),count:mesh.indices.length};buffers.set(id,o);return o};
 const draw=(m,t=[0,0,0],yaw=0,flash=0)=>{gl.uniform3fv(translate,t);gl.uniform1f(yawLoc,yaw);gl.uniform1f(flashLoc,flash);gl.bindBuffer(gl.ARRAY_BUFFER,m.position);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,m.color);gl.vertexAttribPointer(col,4,gl.UNSIGNED_BYTE,true,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indices);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0)};
 let key='whispering_meadows',hero=gpu('actor:warden',actorMesh('warden')),enemyKey='meadow_rat',enemy=gpu('actor:'+enemyKey,actorMesh(enemyKey));
 const meadowSurround=gpu('terrain:meadow-surround',meadowSurroundMesh()),bridge=gpu('terrain:bridge',bridgeMesh());
 const heroRing=gpu('ring:hero',ringMesh('#5cc7f5')),enemyRing=gpu('ring:enemy',ringMesh('#e8482f')),gateRing=gpu('ring:gate',ringMesh('#eab308'));
 let camera=defaultCamera(),actors=initialActors(),visibleActors=true,phase='idle',started=0,raf=0,deadHero=false,deadEnemy=false,destroyed=false;
 const resize=()=>{const rect=canvas.getBoundingClientRect();const dpr=Math.min(2,Math.max(1,globalThis.devicePixelRatio||1)),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}return {w,h,cw:rect.width,ch:rect.height}};
 const render=now=>{if(destroyed)return;const {w,h,cw,ch}=resize();const elapsed=(now-started)/420;if(elapsed>=1)phase='idle';const pose=combatPose(elapsed,phase,reduceMotion,actors);const frame=cameraFrame(camera,w,h);const labels=cameraFrame(camera,cw,ch);
   gl.viewport(0,0,w,h);gl.clearColor(.043,.043,.047,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(program);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.uniformMatrix4fv(cameraLoc,false,frame.matrix);const mesh=terrain.get(key);if(key==='whispering_meadows')draw(meadowSurround);if(mesh)draw(gpu('terrain:'+key,mesh));if(key==='whispering_meadows')draw(bridge);
   if(visibleActors){
     if(key==='whispering_meadows')draw(gateRing,[4.05,.14,-4.05]);
     if(!deadHero){draw(heroRing,pose.hero);draw(hero,pose.hero,pose.enemy[0]>=pose.hero[0]?Math.PI/4:-3*Math.PI/4,phase==='counter'?pose.flash:0)}
     if(!deadEnemy){draw(enemyRing,pose.enemy);draw(enemy,pose.enemy,-Math.PI/4,phase==='strike'?pose.flash:0)}
     onFrame({hero:labels.project([pose.hero[0],pose.hero[1]+1.9,pose.hero[2]]),enemy:labels.project([pose.enemy[0],pose.enemy[1]+1.4,pose.enemy[2]]),gate:key==='whispering_meadows'?labels.project([4.05,.9,-4.05]):null});
   }else onFrame(null);
   raf=requestAnimationFrame(render);
 };
 const loss=e=>{e.preventDefault();dispose();onError('WebGL context was lost; 2D fallback shown.')};
 canvas.addEventListener('webglcontextlost',loss);raf=requestAnimationFrame(render);
 function dispose(){if(destroyed)return;destroyed=true;cancelAnimationFrame(raf);canvas.removeEventListener('webglcontextlost',loss);for(const b of buffers.values()){gl.deleteBuffer(b.position);gl.deleteBuffer(b.color);gl.deleteBuffer(b.indices)}gl.deleteProgram(program)}
 return {setRegion(next){if(terrain.has(next)){key=next;return true}return false},setCombat({show=true,enemyId='meadow_rat',playerHp=1,enemyHp=1,heroPosition=null,enemyPosition=null}={}){visibleActors=show;if(heroPosition)actors.hero=[...heroPosition];if(enemyPosition)actors.enemy=[...enemyPosition];deadHero=playerHp<=0;deadEnemy=enemyHp<=0;if(enemyKey!==enemyId){enemyKey=enemyId;enemy=gpu('actor:'+enemyKey,actorMesh(enemyKey))}},animate(next){if(next==='strike'||next==='counter'){phase=next;started=performance.now()}},camera(action){camera=adjustCamera(camera,action)},drag(dx,dy){camera={...camera,yaw:camera.yaw-dx*.008,pitch:clamp(camera.pitch+dy*.006,.35,1.2)}},dispose};
}
