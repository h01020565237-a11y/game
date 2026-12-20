import {W,H,walls,gates,furniture,zones,spots,rayHit,obstacleRects,VISION,exitPoint} from './world.mjs';
const S=32,K=.69,HEIGHT=1.02;
const make=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c};
const shade=(hex,n)=>{const v=parseInt(hex.slice(1),16);return '#'+[v>>16,(v>>8)&255,v&255].map(x=>Math.max(0,Math.min(255,x+n)).toString(16).padStart(2,'0')).join('')};
const line=(c,x,y,xx,yy,color,width=.025)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()};
function poly(c,ps,color,stroke=null){c.beginPath();for(let i=0;i<ps.length;i++)i?c.lineTo(...ps[i]):c.moveTo(...ps[i]);c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.028;c.stroke()}}
function rounded(c,x,y,w,h,r,color){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()}
function face(c,x,z,w,d,h,col,edge='#5b5752'){
 const y=z*K,dd=d*K,hh=h*HEIGHT;
 poly(c,[[x,y+dd],[x+w,y+dd],[x+w,y+dd-hh],[x,y+dd-hh]],shade(col,-35),edge);
 poly(c,[[x+w,y],[x+w,y+dd],[x+w,y+dd-hh],[x+w,y-hh]],shade(col,-55),edge);
 poly(c,[[x,y-hh],[x+w,y-hh],[x+w,y+dd-hh],[x,y+dd-hh]],col,edge);
 line(c,x+.025,y-hh+.025,x+w-.025,y-hh+.025,shade(col,28),.035);
}

function slab(c,x,z,w,d,h,th,col,edge='#806e58'){
 const y=z*K,dd=d*K,hh=h*HEIGHT,low=(h-th)*HEIGHT;
 poly(c,[[x,y+dd-low],[x+w,y+dd-low],[x+w,y+dd-hh],[x,y+dd-hh]],shade(col,-27),edge);
 poly(c,[[x+w,y-low],[x+w,y+dd-low],[x+w,y+dd-hh],[x+w,y-hh]],shade(col,-40),edge);
 poly(c,[[x,y-hh],[x+w,y-hh],[x+w,y+dd-hh],[x,y+dd-hh]],col,edge);
 line(c,x+.04,y-hh+.025,x+w-.04,y-hh+.025,shade(col,25),.028)
}
const floor=make(W*S,H*K*S),b=floor.getContext('2d');b.scale(S,S);b.fillStyle='#a7c2c2';b.fillRect(0,0,W,H*K);
for(let z=0;z<H;z+=1.4)for(let x=0;x<W;x+=1.4){b.fillStyle=((Math.round(x/1.4)+Math.round(z/1.4))%2)?'#b9cbc6':'#c6d6cf';b.fillRect(x,z*K,1.36,1.36*K);line(b,x+.02,z*K+.02,x+1.35,z*K+.02,'#d6e2da',.022)}
for(const z of zones){
 b.fillStyle=z.color;b.fillRect(z.x,z.z*K,z.w,z.h*K);
 if(z.floor==='wood'){for(let r=0;r<z.h;r+=.7){for(let x=-1.6;x<z.w;x+=3.2){const l=Math.max(0,x+((Math.round(r/.7)%2)*1.6)),right=Math.min(z.w,x+((Math.round(r/.7)%2)*1.6)+3.2);if(right<=l)continue;const v=((Math.round(r*17+x*19)%4)+4)%4;b.fillStyle=shade(z.color,[4,-7,10,-2][v]);b.fillRect(z.x+l,z.z*K+r*K, right-l-.02,.68*K);line(b,z.x+l+.04,(z.z+r+.11)*K,z.x+right-.06,(z.z+r+.11)*K,shade(z.color,15),.014);}}}
 else{for(let r=0;r<z.h;r+=1.5)for(let x=0;x<z.w;x+=1.5){b.fillStyle=shade(z.color,((Math.round(r/1.5)+Math.round(x/1.5))%2)?8:-5);b.fillRect(z.x+x,(z.z+r)*K,Math.min(1.46,z.w-x),Math.min(1.46,z.h-r)*K)}}
 b.strokeStyle=shade(z.color,-33);b.lineWidth=.07;b.strokeRect(z.x+.11,z.z*K+.06,z.w-.22,z.h*K-.12);
 b.fillStyle='#52696988';b.font='bold .65px sans-serif';b.textAlign='center';b.fillText(z.name,z.x+z.w/2,(z.z+z.h-.8)*K);
}
// Direction strips on the corridor, room doorway thresholds, painted floor lines.
for(const g of gates){b.fillStyle='#657f876a';b.fillRect(g.x-.08,g.z*K-.08,g.w+.16,g.h*K+.16);b.strokeStyle='#f1e4bc';b.lineWidth=.035;b.strokeRect(g.x,g.z*K,g.w,g.h*K)}
for(const x of [7,28,35,56]){b.save();b.translate(x,23*K);b.fillStyle='#749c9c80';b.font='bold .8px sans-serif';b.textAlign='center';b.fillText(x<32?'← 교실':'교실 →',0,0);b.restore()}
for(const [x,z,name] of [[3.1,11,'↕'],[61,11,'↕'],[3.2,35,'↕'],[61,35,'↕'],[31.7,23.7,'복도']]){b.fillStyle='#6b8588a0';b.font='bold .67px sans-serif';b.textAlign='center';b.fillText(name,x,z*K)}
function objectImage(o,wall=false){
 const h=wall?1.65:o.height,pad=.35,ww=o.w+pad*2,hh=o.h*K+h+pad*2+.2;
 const c=make(ww*S,hh*S),x=c.getContext('2d');x.scale(S,S);x.translate(pad,pad+h);
 const w=o.w,d=o.h,dy=d*K,kind=o.kind;
 x.fillStyle='#42545435';x.beginPath();x.ellipse(w*.54,dy*.73,w*.56,Math.max(.14,dy*.57),0,0,Math.PI*2);x.fill();
 if(wall){
  face(x,0,0,w,d,h,'#f0ece0','#88999a');const yy=dy-h,xx=w;
  x.fillStyle='#77979a';x.fillRect(.02,dy-.3,Math.max(0,w-.04),.27);
  line(x,.01,yy+.14,w-.01,yy+.14,'#fffaf0',.06);
  if(w>10&&d<1&&o.z<4&&o.z>1){
 const bx=w/2-3.2;rounded(x,bx,yy+.25,6.4,1.05,.055,'#927654');rounded(x,bx+.09,yy+.33,6.22,.86,.015,'#456e62');
 for(let j=0;j<3;j++)line(x,bx+.5,yy+.48+j*.18,bx+2.7+(j%2)*1.4,yy+.48+j*.18,'#d2e5ca',.024);
 x.fillStyle='#ecdfac';x.font='bold .23px sans-serif';x.textAlign='center';x.fillText('오늘의 수업',bx+4.68,yy+.63);x.fillStyle='#c7b08c';x.fillRect(bx+.05,yy+1.17,6.3,.07);
 }else if(w>4&&d<1&&o.z>19&&o.z<27){
 const bx=w/2-1.5;rounded(x,bx,yy+.30,3,.97,.035,'#8d7259');rounded(x,bx+.08,yy+.38,2.84,.81,.02,'#c3a87a');for(let j=0;j<4;j++){const px=bx+.24+j*.63;rounded(x,px,yy+.49,.48,.57,.018,['#fff1d0','#d7e6cb','#f8d5c1','#d1e2e3'][j]);for(let i=0;i<3;i++)line(x,px+.06,yy+.65+i*.1,px+.41,yy+.65+i*.1,'#8d9a97',.015);x.fillStyle='#bc6655';x.beginPath();x.arc(px+.24,yy+.52,.035,0,7);x.fill()}
 }else if(w>2.7&&d<1){
   const n=Math.floor(w/3.2);for(let i=0;i<n;i++){const bx=(i+.5)*w/n-1.05;rounded(x,bx,yy+.31,2.1,.99,.035,'#789ba8');rounded(x,bx+.07,yy+.37,1.96,.85,.02,'#d5e8de');line(x,bx+1.05,yy+.37,bx+1.05,yy+1.22,'#7c9aa5',.055);line(x,bx+.08,yy+.79,bx+2.02,yy+.79,'#7c9aa5',.035);line(x,bx+.12,yy+.45,bx+.72,yy+.48,'#f8ffff',.04)}
  }
 }else if(kind==='desk'||kind==='teacher'||kind==='table'){
  const top=kind==='teacher'?'#bd834a':kind==='table'?'#e8bf77':'#d8a66a',th=.13;
  const legs=kind==='teacher'?'#996d46':'#64777b';
  for(const xx of [.12,w-.2])for(const zz of [.12,d-.2])face(x,xx,zz,.09,.1,h-.12,legs,'#526568');
  if(kind==='desk'){for(const xx of [w*.31,w*.66])face(x,xx,d+.20,.055,.055,.48,'#5c7778');slab(x,w*.27,d+.06,w*.43,.52,.48,.10,'#88b0a4');slab(x,w*.27,d+.48,w*.43,.11,.76,.22,'#80a89a')}
  if(kind==='teacher'){face(x,.12,d-.19,w-.24,.13,h-.16,'#a7774c');for(let j=0;j<3;j++)line(x,w*.15,dy-h+.22+j*.19,w*.83,dy-h+.22+j*.19,'#bc9166',.026)}
  slab(x,-.03,-.02,w+.06,d+.04,h,.17,top,'#906f4e');
  // Desktop surface, shallow seam, books, notebook and pencil.
  x.fillStyle=shade(top,-28);x.fillRect(0,dy-h+.08,w,th);line(x,.07,dy-h+.04,w-.07,dy-h+.04,'#e9c595',.035);
  if(kind!=='table'){slab(x,w*.19,d*.13,w*.23,d*.38,h+.055,.055,kind==='desk'?'#8bb6af':'#658f9b');slab(x,w*.22,d*.15,w*.16,d*.32,h+.08,.035,'#f6edce');line(x,w*.29,dy*.13-h-.07,w*.29,dy*.35-h-.07,'#809599',.018);line(x,w*.62,dy*.3-h-.025,w*.81,dy*.48-h-.025,'#b56848',.046)}
  else{slab(x,w*.44,d*.37,.39,.32,h+.13,.13,'#e0e5d9');x.fillStyle='#a77854';x.beginPath();x.ellipse(w*.5,dy*.48-h-.08,.14,.08,0,0,Math.PI*2);x.fill()}
 }else if(kind==='locker'){
  face(x,0,0,w,d,h,'#8bb7a8','#4c7775');const y=dy-h;
  rounded(x,.075,y+.07,w-.15,h-.15,.04,'#77a99f');rounded(x,.1,y+.11,w-.20,h-.23,.025,'#8fbdb3');
  for(let j=0;j<4;j++)line(x,.19,y+.31+j*.075,w-.19,y+.31+j*.075,'#507b7c',.028);
  rounded(x,w-.23,y+h*.51,.10,.35,.04,'#e8dca7');
  rounded(x,.14,y+.13,.26,.12,.015,'#e9ece1');line(x,.19,y+.19,.34,y+.19,'#718487',.015);line(x,.09,y+h-.08,w-.09,y+h-.08,'#5f8d89',.04)
 }else if(kind==='shelf'){
  face(x,0,0,w,d,h,'#b49770','#6d6151');const y=dy-h;
  rounded(x,.11,y+.14,w-.22,h-.25,.025,'#644f43');
  for(let j=0;j<3;j++){const yy=y+.16+j*.51;x.fillStyle='#a78a67';x.fillRect(.12,yy+.40,w-.24,.09);for(let i=0;i<7;i++){const px=.2+i*(w-.42)/7,ww=(w-.45)/7-.055;const col=['#d8b75a','#cf8172','#8eb6aa','#e4d9ae','#8bacc5'][(i+j*3)%5];rounded(x,px,yy+.045,ww,.34,.025,col);x.fillStyle='#f7ecd0';x.fillRect(px+.02,yy+.13,ww-.04,.08);line(x,px+.025,yy+.055,px+ww-.025,yy+.055,shade(col,20),.018)}}x.fillStyle='#c9af82';x.fillRect(0,y,w,.10);
 }else if(kind==='crate'){
  face(x,0,0,w,d,h,'#c39e6d','#846e53');const y=dy-h;
  for(let j=1;j<4;j++)line(x,.03,y+j*h/4,w-.03,y+j*h/4,'#9f805a',.025);
  x.fillStyle='#a17e53';x.fillRect(.09,y,.13,h);x.fillRect(w-.22,y,.13,h);
  line(x,.17,y+.12,w-.17,dy-.12,'#8e704c',.105);rounded(x,w*.37,y+.19,w*.26,.24,.018,'#ede1bf');line(x,w*.42,y+.28,w*.58,y+.28,'#b3a18b',.025);line(x,w*.42,y+.34,w*.56,y+.34,'#b3a18b',.025);
 }else if(kind==='fridge'){
  face(x,0,0,w,d,h,'#dee9e7','#849e9e');const y=dy-h;
  rounded(x,.08,y+.13,w-.16,h-.25,.05,'#698e98');rounded(x,.15,y+.20,w-.30,h-.51,.035,'#bbdcd9');for(let j=0;j<3;j++){const yy=y+.24+j*.44;for(let i=0;i<5;i++)rounded(x,.22+i*.26,yy,.16,.3,.025,['#e4b785','#a9c996','#efd6a2'][i%3]);line(x,.13,yy+.32,w-.13,yy+.32,'#789b9c',.04)}rounded(x,w-.23,y+.7,.09,.43,.03,'#f7f3e5');
 }else if(kind==='counter'){
  face(x,0,0,w,d,h,'#e2b65a','#927a57');x.fillStyle='#c79a55';x.fillRect(.13,dy-h+.15,w-.26,h-.22);for(let i=1;i<4;i++)line(x,w*i/4,dy-h+.16,w*i/4,dy-.09,'#a78354',.035);face(x,w*.7,d*.13,.75,.59,h+.34,'#607e84');face(x,w*.67,d*.52,.82,.23,h+.08,'#d2d9c7');x.fillStyle='#f8f0d5';x.font='bold .21px sans-serif';x.textAlign='center';x.fillText('매 점',w*.4,dy-h+.56)
 }
 return {img:c,x:o.x-pad,z:o.z*K-h-pad,depth:o.z+o.h,world:o,pad};
}
const cached=[...walls.map(o=>objectImage(o,true)),...furniture.map(o=>objectImage(o))];
const spotByF=new Map(spots.map(s=>[s.fid,s]));
let lastFog=null,lastFogTime=0,lastFogKey='';
function visibility(a,blocked,range){const rects=obstacleRects(blocked).filter(r=>r.x< a.x+range&&r.x+r.w>a.x-range&&r.z<a.z+range&&r.z+r.h>a.z-range),angles=Array.from({length:88},(_,i)=>i*Math.PI*2/88);for(const r of rects)for(const x of [r.x,r.x+r.w])for(const z of [r.z,r.z+r.h]){const t=Math.atan2(z-a.z,x-a.x);angles.push(t-.001,t,t+.001)}return angles.map(t=>({t:(t+Math.PI*2)%(Math.PI*2),dx:Math.cos(t),dz:Math.sin(t)})).sort((a,b)=>a.t-b.t).map(v=>{let d=range;for(const r of rects)d=Math.min(d,rayHit(a,v.dx,v.dz,r,d));return {x:a.x+v.dx*d,z:a.z+v.dz*d}})}
// HD sprites also in the Canvas2D compatibility mode; retain a small image LRU.
const hd2d=new Map(),hdLast=new Map();
function hdImage(hero,dir){const key=hero+'-'+dir;let image=hd2d.get(key);if(image){hd2d.delete(key);hd2d.set(key,image)}else{image=new Image;image.src='/sprites-hd/'+key+'.webp'+(hero==='donggi'?'?v=10':'');hd2d.set(key,image)}
 while(hd2d.size>10){const stale=hd2d.keys().next().value,old=hd2d.get(stale);hd2d.delete(stale);for(const [h,i] of hdLast)if(i===old)hdLast.delete(h)}
 if(image.complete&&image.naturalWidth){hdLast.set(hero,image);return image}return hdLast.get(hero)}
export function renderWorld(ctx,view,scale,sw,sh,time,actors,st,sprites,focus){
 ctx.fillStyle='#829c9c';ctx.fillRect(0,0,sw,sh);ctx.save();ctx.translate(sw/2-view.x*scale,sh/2-view.z*K*scale);ctx.scale(scale,scale);
 const l=view.x-sw/2/scale-3,r=view.x+sw/2/scale+3,t=view.z-sh/2/scale/K-3,bottom=view.z+sh/2/scale/K+4;
 const fx=Math.max(0,l),fz=Math.max(0,t*K),fw=Math.min(W,r)-fx,fh=Math.min(H*K,bottom*K)-fz;if(fw>0&&fh>0)ctx.drawImage(floor,fx*S,fz*S,fw*S,fh*S,fx,fz,fw,fh);
 const blocked=gates.filter(g=>st?.gates?.includes(g.id)),visible=o=>o.x+o.w>=l&&o.x<r&&o.z+o.h>=t&&o.z<bottom;
 const doorMap=new Map((st?.doors||[]).map(d=>[d.id,d]));
 const list=cached.filter(v=>visible(v.world)).map(v=>({depth:v.depth,draw:()=>{ctx.drawImage(v.img,v.x,v.z,v.img.width/S,v.img.height/S);const s=spotByF.get(v.world.id),d=s&&doorMap.get(s.id);if(d&&s.door){const u=Math.max(0,Math.min(1,(time-d.start)/(d.until-d.start))),q=Math.sin(u*Math.PI);if(q>.02){const o=v.world,front=(o.z+o.h)*K,hh=o.height;rounded(ctx,o.x+.07,front-hh+.08,o.w-.14,hh-.17,.025,'#274e52');const w=(o.w-.14)*Math.max(.14,1-q*.85);poly(ctx,[[o.x+.07,front-hh+.08],[o.x+.07+w,front-hh+.08+q*.27],[o.x+.07+w,front-.09+q*.27],[o.x+.07,front-.09]],'#91bdae','#426d73')}}}}));
 for(const g of blocked)if(visible(g))list.push({depth:g.z+g.h,draw:()=>{face(ctx,g.x,g.z,g.w,g.h,1.65,'#d9a26b','#815648');const yy=(g.z+g.h)*K-1.65;for(let i=0;i<7;i++)line(ctx,g.x,yy+.1+i*.22,g.x+g.w,yy+.1+i*.22,'#815f60',.035);line(ctx,g.x,yy+.18,g.x+g.w,yy+.18,'#e8cd7c',.13)}});
 for(const it of st?.pickups||[])if(it.x>l&&it.x<r&&it.z>t&&it.z<bottom)list.push({depth:it.z,draw:()=>{const y=it.z*K-.44+Math.sin(time/250+it.x)*.075;ctx.fillStyle='#74492d49';ctx.beginPath();ctx.ellipse(it.x,it.z*K,.38,.15,0,0,7);ctx.fill();ctx.fillStyle='#ffd977';ctx.beginPath();ctx.arc(it.x,y,.33,0,7);ctx.fill();ctx.strokeStyle='#fff2cc';ctx.lineWidth=.04;ctx.stroke();ctx.fillStyle='#443c35';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold .36px sans-serif';ctx.fillText({shoes:'↟',chalk:'✦',decoy:'♪',breath:'◌'}[it.kind],it.x,y+.01)}});
 for(const a of actors)if(a.x>l&&a.x<r&&a.z>t&&a.z<bottom&&!a.hidden)list.push({depth:a.z,draw:()=>{
  const y=a.z*K,me=a.self;ctx.fillStyle='#233b4654';ctx.beginPath();ctx.ellipse(a.x,y,.43,.20,0,0,7);ctx.fill();if(me){ctx.strokeStyle='#fef0bb';ctx.lineWidth=.065;ctx.beginPath();ctx.ellipse(a.x,y,.52,.26,0,0,7);ctx.stroke()}
  const hd=hdImage(a.hero,(8-Math.floor((a.frame||0)/20)%8)%8),img=sprites.get(a.hero);if(hd?.complete&&hd.naturalWidth){const idx=a.hdFrame||0,col=idx%5,row=Math.floor(idx/5),h=2.65,w=h*256/320;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(hd,col*256,row*320,256,320,a.x-w/2,y-h*280/320,w,h)}else if(img?.complete&&img.naturalWidth){const idx=a.frame||0,col=idx%16,row=Math.floor(idx/16);const h=3.72,w=h*112/144;ctx.drawImage(img,col*112,row*144,112,144,a.x-w/2,y-h*116/144,w,h)}
  if(a.role==='seeker'){ctx.fillStyle='#ef6d57';poly(ctx,[[a.x-.15,y-2.55],[a.x+.15,y-2.55],[a.x,y-2.31]],'#ef6d57','#fff4dc');ctx.fillStyle='#fff4df';ctx.strokeStyle='#713e3c';ctx.lineWidth=.07;ctx.font='bold .34px sans-serif';ctx.textAlign='center';ctx.strokeText('술래',a.x,y-2.60);ctx.fillText('술래',a.x,y-2.60)}
  else if(!me){ctx.fillStyle='#fff6dc';ctx.strokeStyle='#294450';ctx.lineWidth=.075;ctx.font='bold .32px sans-serif';ctx.textAlign='center';ctx.strokeText(a.name,a.x,y-2.38);ctx.fillText(a.name,a.x,y-2.38)}
 }});
 list.sort((a,b)=>a.depth-b.depth);for(const item of list)item.draw();
 if(focus){
  const range=st?.visRange||VISION,k=(st?.gates?.join(',')||'')+'|'+range;if(!lastFog||time-lastFogTime>85||k!==lastFogKey||Math.hypot(focus.x-lastFog.at.x,focus.z-lastFog.at.z)>.26){lastFog={at:{x:focus.x,z:focus.z},poly:visibility(focus,blocked,range)};lastFogTime=time;lastFogKey=k}
  ctx.beginPath();ctx.rect(l-1,(t-1)*K,r-l+2,(bottom-t+2)*K);for(let i=0;i<lastFog.poly.length;i++){const q=lastFog.poly[i];i?ctx.lineTo(q.x,q.z*K):ctx.moveTo(q.x,q.z*K)}ctx.closePath();ctx.fillStyle='#183746a4';ctx.fill('evenodd');
 }
 ctx.restore();
}
export function drawMap(c,st,at,selection=null){const x=c.getContext('2d'),sw=c.width,sh=c.height,k=Math.min(sw/W,sh/H),ox=(sw-W*k)/2,oy=(sh-H*k)/2;x.fillStyle='#23434e';x.fillRect(0,0,sw,sh);x.save();x.translate(ox,oy);x.scale(k,k);x.fillStyle='#879f9a';x.fillRect(0,0,W,H);for(const z of zones){x.fillStyle=z.color;x.fillRect(z.x,z.z,z.w,z.h);if(selection){x.fillStyle='#253e49';x.font='bold 1.35px sans-serif';x.textAlign='center';x.fillText(z.name,z.x+z.w/2,z.z+z.h/2)}}x.fillStyle='#344d55';for(const w of walls)x.fillRect(w.x,w.z,w.w,w.h);for(const f of furniture){x.fillStyle='#59716f';x.fillRect(f.x,f.z,f.w,f.h)}for(const g of gates){const active=st?.gates?.includes(g.id),sel=selection?.has(g.id);x.fillStyle=active?'#e16e54':sel?'#ffce6c':'#84c6d8';if(selection||active)x.fillRect(g.x-.65,g.z-.65,g.w+1.3,g.h+1.3)}
 for(const m of st?.missions||[]){if(m.done)continue;x.fillStyle='#ffcc57';x.fillRect(m.x-.7,m.z-.7,1.4,1.4)}if(st?.self){x.fillStyle=st.exitOpen?'#70f4a0':'#f07877';x.fillRect(exitPoint.x-1,exitPoint.z-1,2,2)}for(const m of st?.berry||[]){x.fillStyle='#c7a1ff';x.fillRect(m.x-.35,m.z-.35,.7,.7)}
 if(at){x.fillStyle='#fff1ab';x.beginPath();x.arc(at.x,at.z,selection?.9:1.2,0,7);x.fill();x.strokeStyle='#3c6c7a';x.lineWidth=.3;x.stroke()}
 x.restore();return {k,ox,oy}}

