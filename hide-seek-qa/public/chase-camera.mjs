// Camera-relative input, yaw and wall-safe third-person camera geometry.
// Cam yaw 0 points toward -Z; look-back only changes view, never movement.
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const normalizeYaw=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function dragYaw(yaw,dx,hidden=false){return hidden?clamp(yaw+dx*.006,-.38,.38):normalizeYaw(yaw+dx*.008)}
export function relativeVector(x,z,yaw){const n=Math.max(1,Math.hypot(x,z)),c=Math.cos(yaw),s=Math.sin(yaw);x/=n;z/=n;return {x:x*c-z*s,z:x*s+z*c}}
export function segmentBox(a,b,box,pad=.13){
 let near=0,far=1;
 for(const [q,d,lo,hi] of [[a.x,b.x-a.x,box.x-pad,box.x+box.w+pad],[a.y,b.y-a.y,-pad,(box.height??3.04)+pad],[a.z,b.z-a.z,box.z-pad,box.z+box.h+pad]]){
  if(Math.abs(d)<1e-8){if(q<lo||q>hi)return Infinity;continue}
  let p=(lo-q)/d,r=(hi-q)/d;if(p>r)[p,r]=[r,p];near=Math.max(near,p);far=Math.min(far,r);if(near>far)return Infinity;
 }
 return far>=0?near:Infinity;
}
export function chasePose(actor,yaw,distance,obstacles,bob=0){
 const fx=Math.sin(yaw),fz=-Math.cos(yaw),a={x:actor.x,y:1.52,z:actor.z},b={x:a.x-fx*distance,y:2.46+bob,z:a.z-fz*distance};
 let hit=1;for(const r of obstacles){const t=segmentBox(a,b,r);if(t<hit)hit=t}
 const t=clamp(hit-.015,.015,1);
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,ratio:t,look:{x:a.x+fx*4.5,y:1.25+bob*.5,z:a.z+fz*4.5}};
}

