const clamp4=(x,a,b)=>Math.max(a,Math.min(b,x));
export const meadowCamera=(target=[0,0,0])=>({yaw:.73,pitch:.70,zoom:10.8,target:[...target]});
export function meadowCameraFrame(camera,width,height){
 const a=camera.yaw,b=camera.pitch,aspect=Math.max(1,width)/Math.max(1,height),hw=Math.max(camera.zoom*aspect,camera.zoom*.70),hh=hw/aspect,range=120;
 const right=[Math.cos(a),0,-Math.sin(a)],forward=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)],up=[-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b)];
 const dot=(v,w)=>v.reduce((sum,x,i)=>sum+x*w[i],0),t=camera.target;
 const matrix=new Float32Array([right[0]/hw,up[0]/hh,-forward[0]/range,0,right[1]/hw,up[1]/hh,-forward[1]/range,0,right[2]/hw,up[2]/hh,-forward[2]/range,0,-dot(right,t)/hw,-dot(up,t)/hh,dot(forward,t)/range,1]);
 return {matrix,project(p){const d=p.map((x,i)=>x-t[i]),px=dot(right,d)/hw,py=dot(up,d)/hh;return{x:(px*.5+.5)*width,y:(.5-py*.5)*height,visible:Math.abs(px)<1&&Math.abs(py)<1}}};
}
export function adjustMeadowCamera(camera,action,target){
 const c={...camera,target:[...camera.target]};
 switch(action){case 'left':c.yaw-=Math.PI/8;break;case 'right':c.yaw+=Math.PI/8;break;case 'in':c.zoom=clamp4(c.zoom*.84,4,48);break;case 'out':c.zoom=clamp4(c.zoom*1.19,4,48);break;case 'overview':return {...meadowCamera([0,0,0]),zoom:38};case 'reset':return meadowCamera(target);}
 return c;
}
export function nearestRouteScreenPoint(frame,routes,x,y,maxDistance=40){
 let best=null;for(const [lane,points] of Object.entries(routes))for(let i=0;i<points.length;i++){const p=frame.project(points[i]);if(!p.visible)continue;const d=Math.hypot(p.x-x,p.y-y);if(d<=maxDistance&&(!best||d<best.distance))best={lane,index:i,distance:d}}return best
}
export function battlePoseV4(hero,enemy,t,phase,reduce=false){
 if(reduce||phase==='idle')return {hero:[...hero],enemy:[...enemy],flash:0};const k=Math.sin(Math.PI*clamp4(t,0,1)),d=Math.hypot(enemy[0]-hero[0],enemy[2]-hero[2])||1,dx=(enemy[0]-hero[0])/d,dz=(enemy[2]-hero[2])/d,step=Math.min(d*.28,.36)*k,h=[...hero],e=[...enemy];
 if(phase==='strike'){h[0]+=dx*step;h[2]+=dz*step}else if(phase==='counter'){e[0]-=dx*step;e[2]-=dz*step}
 return {hero:h,enemy:e,flash:k}
}
