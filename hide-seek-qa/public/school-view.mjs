// Original hand-drawn overhead school. One cached floor plan; dynamic actors and fog only.
import {W,H,walls,gates,furniture,zones,spots,rayHit,obstacleRects,VISION,exitPoint,dist,clear,spotById} from './world.mjs';
const R=24,TAU=Math.PI*2,INK='#35434a',BG='#182c36';
const cache=document.createElement('canvas');cache.width=W*R;cache.height=H*R;const b=cache.getContext('2d',{alpha:false});b.scale(R,R);
function box(c,x,z,w,h,color,stroke=null,r=.09){c.beginPath();c.roundRect(x,z,w,h,Math.min(r,w/2,h/2));c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.045;c.stroke()}}
function segment(c,x,z,xx,zz,color,width=.055){c.beginPath();c.moveTo(x,z);c.lineTo(xx,zz);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke()}
function oval(c,x,z,rx,rz,color){c.beginPath();c.ellipse(x,z,rx,rz,0,0,TAU);c.fillStyle=color;c.fill()}
function text(c,s,x,z,size=.42,color='#e9e7dc'){c.font='bold '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,z)}
function wall(c,r){box(c,r.x+.09,r.z+.16,r.w,r.h,'#25323874',null,.035);box(c,r.x,r.z,r.w,r.h,'#56646a',INK,.065);box(c,r.x+.055,r.z+.045,Math.max(.03,r.w-.11),Math.max(.03,r.h-.09),'#d3dbd3',null,.035);segment(c,r.x+.07,r.z+.08,r.x+r.w-.07,r.z+.08,'#eff3e5',.04)}
function furnitureArt(c,f){const {x,z,w,h,kind}=f;c.save();c.translate(x,z);box(c,.09,.12,w,h,'#162a343c',null,.12);
 if(['desk','teacher','table'].includes(kind)){const color=kind==='teacher'?'#b98959':kind==='table'?'#e8d6a3':'#f0ce95';if(kind==='desk'||kind==='table'){box(c,w*.29,h*.64,w*.42,h*.37,'#638d88',INK,.12);box(c,w*.34,h*.72,w*.32,h*.12,'#b1c9ad',null,.04)}box(c,0,0,w,h*.76,color,INK,.12);box(c,.07,.06,w-.14,h*.76-.1,kind==='teacher'?'#dfbb7e':'#f9e2ae',null,.08);segment(c,.08,h*.69,w-.08,h*.69,'#b58d62',.06);
  if(kind==='table'){oval(c,w*.5,h*.36,.20,.16,'#90b4a7');oval(c,w*.5,h*.36,.11,.09,'#e8f2d9')}else{box(c,w*.15,h*.14,w*.25,h*.23,'#6b9b9f',INK,.035);box(c,w*.17,h*.16,w*.21,h*.18,'#d4ead3',null,.025);box(c,w*.57,h*.23,w*.24,h*.22,'#fff5d9',INK,.025);segment(c,w*.6,h*.29,w*.78,h*.29,'#a4ac92',.026);segment(c,w*.6,h*.35,w*.78,h*.35,'#a4ac92',.026)}
 }else if(['locker','cabinet','tv'].includes(kind)){const col=kind==='locker'?'#6d9d9f':kind==='cabinet'?'#bc9b72':'#78999f';box(c,0,0,w,h,col,INK,.10);box(c,.07,.07,w-.14,h-.14,kind==='cabinet'?'#c9b991':'#a0bfc0',null,.055);box(c,.07,h*.64,w-.14,h*.29,col,INK,.035);segment(c,w*.82,h*.70,w*.82,h*.86,'#f6e4a8',.08);
 if(kind==='tv'){box(c,w*.18,h*.07,w*.64,h*.49,'#33474d',INK,.09);box(c,w*.24,h*.12,w*.52,h*.33,'#729397',null,.05);segment(c,w*.28,h*.16,w*.48,h*.16,'#b6d9d8',.045)}
 else if(kind==='locker'){for(let i=0;i<3;i++)segment(c,w*.25,h*.18+i*.105,w*.75,h*.18+i*.105,'#526f75',.045)}
 else {segment(c,w*.5,.10,w*.5,h*.62,'#8a775f',.045);box(c,w*.15,h*.23,w*.2,h*.13,'#e7dcb3',null,.02)}
 }else if(kind==='shelf'){box(c,0,0,w,h,'#9d886b',INK,.09);box(c,.08,.09,w-.16,h-.18,'#514f49',null,.04);for(let row=0;row<2;row++){let hh=(h-.24)/2;for(let i=0;i<9;i++){const ww=(w-.27)/9,colors=['#f6cc72','#c9827a','#8eb7b0','#cdad75','#91a5d1'];box(c,.14+i*ww,.15+row*hh,ww-.06,hh-.10,colors[(i+row*3)%5],null,.035);box(c,.17+i*ww,.18+row*hh,ww-.12,.065,'#f6efcc',null,.018)}}segment(c,.08,h/2,w-.08,h/2,'#d4b784',.09)
 }else if(kind==='crate'){box(c,0,0,w,h,'#d1ac75',INK,.09);box(c,.12,.12,w-.24,h-.24,'#b99564',null,.035);for(let i=1;i<3;i++)segment(c,.15,h*i/3,w-.15,h*i/3,'#856c52',.045);segment(c,.13,.15,w-.15,h-.15,'#ddc492',.14);box(c,w*.3,h*.28,w*.42,h*.25,'#e9dcac',null,.035)
 }else if(kind==='fridge'){box(c,0,0,w,h,'#d2e3df',INK,.13);box(c,.10,.11,w-.20,h-.22,'#7198ac',null,.08);for(let i=0;i<5;i++){box(c,.16+i*(w-.3)/5,.20,(w-.4)/5,.27,['#fdcf8c','#b8d6aa','#f2b6a2'][i%3],null,.04)}segment(c,.13,h*.65,w-.13,h*.65,'#b6d6d2',.09)
 }else if(kind==='counter'){box(c,0,0,w,h,'#c59469',INK,.10);box(c,.08,.08,w-.16,h-.16,'#e8c48e',null,.05);box(c,w*.70,.19,w*.22,h*.52,'#354d56',INK,.07);box(c,w*.74,.23,w*.14,h*.22,'#9cbfbe',null,.04);for(let i=0;i<3;i++)box(c,.24+i*.45,.22,.30,.38,'#f0dc9e',INK,.035)}
 c.restore()}
function makeFloor(){b.fillStyle=BG;b.fillRect(0,0,W,H);b.fillStyle='#b1b6a9';b.fillRect(.65,.65,W-1.3,H-1.3);
 for(let z=1;z<H-1;z+=1.45)for(let x=1;x<W-1;x+=1.45){const n=(Math.round(x/1.45)+Math.round(z/1.45))%2;box(b,x,z,Math.min(1.41,W-1-x),Math.min(1.41,H-1-z),n?'#b9c5bb':'#c7d0c3',null,.03)}
 for(const a of zones){const wood=a.floor==='wood',market=a.name==='매점';box(b,a.x,a.z,a.w,a.h,wood?'#d6b88c':market?'#8fb3a9':'#b9a99d',null,.04);
  for(let z=0;z<a.h;z+=wood?.62:1.2){for(let x=0;x<a.w;x+=wood?2.45:1.2){const odd=(Math.round(z*10)+Math.round(x*10))%3;const pal=wood?['#e6c99b','#e0be91','#eacda1']:market?['#bdd8ca','#a7c6bc','#c4decd']:['#c6b7a7','#b5aa9e','#cdbfb0'];box(b,a.x+x,a.z+z,Math.min(wood?2.41:1.16,a.w-x),Math.min(wood?.59:1.16,a.h-z),pal[odd],null,.015)}}
  box(b,a.x+.35,a.z+a.h-.83,a.w-.7,.12,wood?'#b38c66':'#799b94',null,.05);
  text(b,a.name,a.x+a.w/2,a.z+a.h-1.18,.65,'#536c69aa');
 }
 // Hallway marking and doorway thresholds.
 for(let x=5;x<59;x+=2.7){box(b,x,24.95,1.05,.15,'#f0e2b0',null,.04)}
 for(const g of gates){box(b,g.x-.10,g.z-.10,g.w+.2,g.h+.2,'#627f83',null,.02);box(b,g.x,g.z,g.w,g.h,'#eccd8a',null,.025)}
 // Classroom blackboards and window panels; unobtrusive original school details.
 for(const a of zones.filter(z=>z.floor==='wood')){box(b,a.x+9.4,a.z+.38,7.2,.73,'#47746a',INK,.10);for(let i=0;i<5;i++)segment(b,a.x+10.1+i*.95,a.z+.62,a.x+10.6+i*.95,a.z+.62,'#c6dfc7',.055);box(b,a.x+9.4,a.z+1.03,7.2,.10,'#c49c70',null,.035)}
 for(const a of zones){if(a.floor==='wood'){for(const x of [a.x+2.2,a.x+a.w-2.2]){box(b,x-.72,a.z+7,.14,3.4,'#a18e70',null,.03);for(let z=a.z+7;z<a.z+10.4;z+=.85)box(b,x-.58,z,.17,.52,'#c3b398',null,.03)}}}
 for(const r of walls)wall(b,r);
 // The whole static school is prepainted, avoiding a draw call per prop.
 for(const f of furniture)furnitureArt(b,f);
}
makeFloor();
const spotByF=new Map(spots.map(s=>[s.fid,s]));const props=new Map(furniture.map(f=>[f.id,f]));
const atlasMap=new Map(),lastHero=new Map();
function atlas(hero,dir){const key=hero+'-'+dir;let i=atlasMap.get(key);if(i){atlasMap.delete(key);atlasMap.set(key,i)}else{i=new Image();i.src='/sprites-hd/'+key+'.webp'+(hero==='donggi'?'?v=12':'');atlasMap.set(key,i)}while(atlasMap.size>10){const k=atlasMap.keys().next().value,o=atlasMap.get(k);atlasMap.delete(k);for(const [hero,im] of lastHero)if(im===o)lastHero.delete(hero)}if(i.complete&&i.naturalWidth){lastHero.set(hero,i);return i}return lastHero.get(hero)}
function actor(c,a,sprites,ghost=false){const z=a.z,x=a.x;
 if(!ghost){oval(c,x,z+.12,.42,.20,'#172b3b50');if(a.self){c.strokeStyle='#fff4bd';c.lineWidth=.09;c.beginPath();c.ellipse(x,z+.08,.49,.27,0,0,TAU);c.stroke()}}
 const dir=(8-Math.floor((a.frame||0)/20)%8)%8,im=atlas(a.hero,dir),hd=a.hdFrame||0;const h=2.05,w=h*.8;
 c.save();if(ghost)c.globalAlpha=.7;
 if(im?.complete&&im.naturalWidth)c.drawImage(im,(hd%5)*256,Math.floor(hd/5)*320,256,320,x-w/2,z-h*.875,w,h);
 else{const low=sprites.get(a.hero);if(low?.complete&&low.naturalWidth){const i=a.frame||0;c.drawImage(low,(i%16)*112,Math.floor(i/16)*144,112,144,x-w/2,z-h*.875,w,h)}}
 c.restore();
 if(a.role==='seeker'){c.beginPath();c.moveTo(x-.17,z-2.05);c.lineTo(x+.17,z-2.05);c.lineTo(x,z-1.82);c.closePath();c.fillStyle='#f56c63';c.fill();text(c,'술래',x,z-2.16,.32,'#ffcccc')}
 else if(!a.self)text(c,a.name||'',x,z-2.05,.34,'#f7f7ed');
}
function objective(c,m,time,open=false){const isExit=m.id==='exit';const col=isExit?(open?'#86e3a5':'#ef9a81'):'#f9d36b';const x=m.x,z=m.z;oval(c,x,z,.68,.68,'#18364263');c.beginPath();c.arc(x,z,.61,0,TAU);c.strokeStyle=col;c.lineWidth=.085;c.stroke();oval(c,x,z,.42,.42,isExit?'#40545a':'#e7b95f');text(c,isExit?(open?'↗':'▣'):'!',x,z,.52,isExit?col:'#463b2b');if(isExit)text(c,open?'탈출':'잠긴 출구',x,z+.97,.32,col)}
let fog=null;
function visibility(a,blocked,range){const rects=obstacleRects(blocked).filter(r=>r.x<a.x+range&&r.x+r.w>a.x-range&&r.z<a.z+range&&r.z+r.h>a.z-range),angles=Array.from({length:96},(_,i)=>i*TAU/96);for(const r of rects)for(const x of [r.x,r.x+r.w])for(const z of [r.z,r.z+r.h]){const t=Math.atan2(z-a.z,x-a.x);angles.push(t-.0009,t,t+.0009)}return angles.map(t=>({t:(t+TAU)%TAU,dx:Math.cos(t),dz:Math.sin(t)})).sort((a,b)=>a.t-b.t).map(v=>{let d=range;for(const r of rects)d=Math.min(d,rayHit(a,v.dx,v.dz,r,d));return [a.x+v.dx*d,a.z+v.dz*d]})}
export function overviewScale(sw,sh){return Math.max(23,Math.min(44,sh/12.5))}
export function renderSchool(c,view,scale,sw,sh,time,actors,st,sprites,focus,person){if(person?.hidden&&st?.self&&st.phase!=='ended'){renderPeek(c,sw,sh,time,actors,st,sprites,person);return}
 c.fillStyle=BG;c.fillRect(0,0,sw,sh);c.save();c.translate(sw/2-view.x*scale,sh/2-view.z*scale);c.scale(scale,scale);
 const l=view.x-sw/2/scale-2,r=view.x+sw/2/scale+2,t=view.z-sh/2/scale-2,bot=view.z+sh/2/scale+2;
 const visible=o=>o.x+(o.w||0)>=l&&o.x<=r&&o.z+(o.h||0)>=t&&o.z<=bot;
 const xx=Math.max(0,l),zz=Math.max(0,t),ww=Math.min(W,r)-xx,hh=Math.min(H,bot)-zz;
 if(ww>0&&hh>0)c.drawImage(cache,xx*R,zz*R,ww*R,hh*R,xx,zz,ww,hh);
 const blocked=gates.filter(g=>st?.gates?.includes(g.id));for(const g of blocked)if(visible(g)){box(c,g.x-.1,g.z-.1,g.w+.2,g.h+.2,'#a45d4d',INK,.03);for(let i=0;i<6;i++){if(g.vertical)segment(c,g.x,g.z+i*g.h/6,g.x+g.w,g.z+i*g.h/6,'#eab37b',.06);else segment(c,g.x+i*g.w/6,g.z,g.x+i*g.w/6,g.z+g.h,'#eab37b',.06)}}
 for(const ev of st?.doors||[]){const f=props.get(spotById(ev.id)?.fid);if(!f||!visible(f))continue;const a=Math.sin(Math.PI*Math.max(0,Math.min(1,(time-ev.start)/(ev.until-ev.start))));box(c,f.x+.07,f.z+.08,f.w-.14,f.h-.15,'#2b4549',INK,.04);c.save();c.translate(f.x+.06,f.z+f.h-.06);c.rotate(-a*1.25);box(c,0,-.09,f.w-.12,.18,'#88b5ac',INK,.05);c.restore()}
 const loc=focus||person;
 for(const m of st?.missions||[])if(!m.done&&visible(m)&&(!loc||dist(loc,m)<(st?.visRange||VISION)))objective(c,m,time);
 if(st?.self&&visible(exitPoint))objective(c,exitPoint,time,st.exitOpen);
 for(const it of st?.pickups||[])if(visible(it)){const z=it.z+Math.sin(time*.006+it.x)*.10;oval(c,it.x,it.z+.12,.34,.22,'#30495079');oval(c,it.x,z,.39,.39,'#f7d277');text(c,{shoes:'↟',chalk:'✦',decoy:'♪',breath:'◌'}[it.kind],it.x,z,.39,'#4d4b38')}
 for(const a of actors.filter(a=>!a.hidden&&!a.revealed&&visible(a)).sort((a,b)=>a.z-b.z))actor(c,a,sprites);
 if(focus){const range=st?.visRange||VISION,key=blocked.map(x=>x.id).join(',')+'|'+range;if(!fog||time-fog.time>70||key!==fog.key||dist(fog,focus)>.10)fog={x:focus.x,z:focus.z,time,key,p:visibility(focus,blocked,range)};c.beginPath();c.rect(l-1,t-1,r-l+2,bot-t+2);for(let i=0;i<fog.p.length;i++){const [x,z]=fog.p[i];i?c.lineTo(x,z):c.moveTo(x,z)}c.closePath();c.fillStyle='#101b28ec';c.fill('evenodd');c.beginPath();c.rect(l-1,t-1,r-l+2,bot-t+2);c.moveTo(focus.x+range,focus.z);c.arc(focus.x,focus.z,range,0,TAU);c.closePath();c.fillStyle='#101b28ed';c.fill('evenodd');}
 // Vision skill intentionally draws revealed players on top of the dark mask.
 for(const a of actors.filter(a=>a.revealed&&visible(a)))actor(c,a,sprites,true);
 for(const track of st?.berry||[])if(visible(track)){oval(c,track.x,track.z,.23,.20,'#c8adfa');text(c,'·',track.x,track.z,.45,'#635a9a')}
 c.restore();
}
// Cabinet slit: lightweight raycast from the actual server-approved peek point.
// Actor visibility is still supplied by the authoritative server.
function renderPeek(c,sw,sh,time,actors,st,sprites,person){const s=spotById(person.hidden);if(!s)return;
 const origin=s.peek,blocked=gates.filter(g=>st?.gates?.includes(g.id)),obs=obstacleRects(blocked).filter(o=>o!==props.get(s.fid));const fov=1.20,eye=s.kind==='locker'?1.3:.72,max=st?.visRange||VISION,cols=Math.min(170,Math.ceil(sw/5)),focal=sw/(2*Math.tan(fov/2)),depth=new Float32Array(cols);
 c.fillStyle='#718981';c.fillRect(0,0,sw,sh/2);c.fillStyle='#aeb5a3';c.fillRect(0,sh/2,sw,sh/2);
 for(let i=0;i<cols;i++){const a=(i+.5)/cols*fov-fov/2,dx=-Math.sin(a),dz=Math.cos(a);let hit=max,best=null;for(const o of obs){const d=rayHit(origin,dx,dz,o,hit);if(d<hit){hit=d;best=o}}const d=Math.max(.15,hit*Math.cos(a));depth[i]=d;const height=best?.height||2.5,h=height*focal/d,y=sh/2-(height-eye)*focal/d;const shade=Math.round(Math.max(30,155-d*7));c.fillStyle=best?.kind==='locker'?'rgb('+Math.round(shade*.7)+','+shade+','+Math.round(shade*.94)+')':'rgb('+shade+','+Math.round(shade*.97)+','+Math.round(shade*.84)+')';c.fillRect(i*sw/cols,y,sw/cols+1,h);}
 for(const a of actors.filter(a=>!a.hidden&&!a.self)){const dz=a.z-origin.z,dx=a.x-origin.x;if(dz<.12)continue;const sx=sw/2-dx/dz*focal,idx=Math.floor(sx/sw*cols);if(idx<0||idx>=cols||dz>depth[idx]+.15)continue;const im=atlas(a.hero,(8-Math.floor((a.frame||0)/20)%8)%8),fr=a.hdFrame||0;if(!im?.naturalWidth)continue;const h=1.7*focal/dz,w=h*.8;c.drawImage(im,(fr%5)*256,Math.floor(fr/5)*320,256,320,sx-w/2,sh/2+eye*focal/dz-h*.875,w,h)}
 // Dark cabinet frame and slit retain the visible hallway.
 c.fillStyle='#101a21';c.fillRect(0,0,sw,sh*.20);c.fillRect(0,sh*.80,sw,sh*.20);c.fillRect(0,0,sw*.12,sh);c.fillRect(sw*.88,0,sw*.12,sh);c.fillStyle='#24373c';c.fillRect(sw*.12,sh*.25,sw*.76,Math.max(4,sh*.018));c.fillRect(sw*.12,sh*.72,sw*.76,Math.max(4,sh*.018));
 const grad=c.createRadialGradient(sw/2,sh/2,sh*.14,sw/2,sh/2,sw*.55);grad.addColorStop(0,'#09151b00');grad.addColorStop(1,'#09151bee');c.fillStyle=grad;c.fillRect(0,0,sw,sh);c.font='bold 15px system-ui';c.fillStyle='#e6ece0';c.textAlign='center';c.fillText(s.name+' 안에서 보는 중',sw/2,sh*.16);
}
