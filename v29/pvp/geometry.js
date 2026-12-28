/* PvP-only geometry. No live globals or persistence. */
(function(root){
"use strict";
function intersects(a,b,r){
 let lo=0,hi=1;
 for(const [p,d,min,max] of [[a.x,b.x-a.x,r.x,r.x+r.w],[a.y,b.y-a.y,r.y,r.y+r.h]]){
  if(Math.abs(d)<1e-9){if(p<min||p>max)return false;continue;}
  let t=(min-p)/d,u=(max-p)/d;if(t>u)[t,u]=[u,t];
  lo=Math.max(lo,t);hi=Math.min(hi,u);if(lo>hi)return false;
 }return true;
}
function visible(a,b,walls,range){
 return Math.hypot(a.x-b.x,a.y-b.y)<=range&&!walls.some(r=>r.blocksSight!==false&&intersects(a,b,r));
}
function collides(p,radius,walls,bounds){
 if(p.x-radius<0||p.y-radius<0||p.x+radius>bounds.w||p.y+radius>bounds.h)return true;
 return walls.some(r=>{if(r.solid===false)return false;const x=Math.max(r.x,Math.min(p.x,r.x+r.w)),y=Math.max(r.y,Math.min(p.y,r.y+r.h));return Math.hypot(p.x-x,p.y-y)<radius;});
}
function move(p,dx,dy,radius,walls,bounds){
 if(!(radius>0)||![dx,dy,p.x,p.y].every(Number.isFinite))throw Error("Invalid movement");
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(1,radius/2)));
 let q={x:p.x,y:p.y};
 for(let i=0;i<steps;i++){
  const x={x:q.x+dx/steps,y:q.y};if(!collides(x,radius,walls,bounds))q=x;
  const y={x:q.x,y:q.y+dy/steps};if(!collides(y,radius,walls,bounds))q=y;
 }return q;
}
function teamVisible(target,viewer,allies,walls,range,share=false){
 return [viewer,...(share?allies.filter(a=>a.team===viewer.team&&!a.dead):[])].some(a=>!a.dead&&visible(a,target,walls,range));
}
const api=Object.freeze({intersects,visible,collides,move,teamVisible});
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.PvPGeometry=api;
})(globalThis);
