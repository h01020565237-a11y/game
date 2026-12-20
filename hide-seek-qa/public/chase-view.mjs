// Lightweight 3D school with the ORIGINAL 8-way character texture atlases.
// No GLB, no skeletons, no real-time shadows, no postprocessing.
import * as T from '/vendor/three.module.min.js';
import {W,H,walls,gates,furniture,zones,spots,ITEM,spotById,dist,exitPoint} from './world.mjs';
import {chasePose,clamp} from './chase-camera.mjs';
const WALL=3.22,CEIL=3.46,TAU=Math.PI*2;
const COL={plaster:0xeae4cf,lower:0x91b7b3,trim:0x507c80,wood:0xd6a46a,edge:0xac794e,steel:0x748989,locker:0x88b4a7,school:0x567d75,cream:0xf6e9cb};
const color=new T.Color(),matrix=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),size=new T.Vector3(),up=new T.Vector3(0,1,0);
const geometry=new T.BoxGeometry(1,1,1),flat=new T.PlaneGeometry(1,1),circle=new T.CircleGeometry(1,20);
function mapTexture(type){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');if(type==='wood'){x.fillStyle='#d5ae7b';x.fillRect(0,0,256,256);for(let j=0;j<4;j++){let y=j*64;for(let i=-1;i<3;i++){let a=i*128+(j%2)*64;x.fillStyle=['#ddba86','#d3a773','#e2bf8c','#d8ae79'][((i+j)%4+4)%4];x.fillRect(a+1,y+1,126,62);x.fillStyle='#98734c44';x.fillRect(a+3,y+58,122,1);for(let k=0;k<5;k++){let yy=y+9+k*9;x.strokeStyle='#92724b18';x.beginPath();x.moveTo(a+8,yy);x.bezierCurveTo(a+35,yy-3,a+68,yy+2,a+117,yy);x.stroke()}}}}else if(type==='tile'){x.fillStyle='#9aaea6';x.fillRect(0,0,256,256);for(let j=0;j<4;j++)for(let i=0;i<4;i++){x.fillStyle=(i+j)%2?'#c1d2c9':'#d1dfd7';x.fillRect(i*64+1,j*64+1,62,62);x.fillStyle='#f0f2dc66';x.fillRect(i*64+3,j*64+3,58,2)}}else{x.fillStyle='#d6dcd5';x.fillRect(0,0,256,256);x.strokeStyle='#b5c1b9';x.lineWidth=3;x.beginPath();x.moveTo(128,0);x.lineTo(128,256);x.moveTo(0,128);x.lineTo(256,128);x.stroke()}// Subtle baked wear and grain: no additional geometry or shader pass.
 for(let i=0;i<1800;i++){const a=(i*73+17)%256,b=(i*109+53)%256;x.fillStyle=i%2?'#fff7e510':'#354e4b0b';x.fillRect(a,b,1+(i%3),1)}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;return tex}
function shadowMap(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,5,32,32,32);g.addColorStop(0,'#203d3a80');g.addColorStop(.5,'#203d3a37');g.addColorStop(1,'#203d3a00');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)}
function canvasLabel(text,kind='name'){const c=document.createElement('canvas');c.width=256;c.height=72;const x=c.getContext('2d');x.clearRect(0,0,256,72);if(kind==='seeker'){x.fillStyle='#ed765f';x.beginPath();x.moveTo(109,42);x.lineTo(147,42);x.lineTo(128,66);x.closePath();x.fill();x.font='bold 30px sans-serif'}else{x.font='bold 27px sans-serif'}x.textAlign='center';x.textBaseline='middle';x.strokeStyle='#263c3f';x.lineWidth=5;x.strokeText(text.slice(0,16),128,23);x.fillStyle='#fff6db';x.fillText(text.slice(0,16),128,23);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex}
function itemMap(kind){const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');x.fillStyle='#ffdb7b';x.strokeStyle='#fff7da';x.lineWidth=6;x.beginPath();x.arc(48,48,40,0,TAU);x.fill();x.stroke();x.font='bold 43px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#394a45';x.fillText({shoes:'↟',chalk:'✦',decoy:'♪',breath:'◌'}[kind],48,49);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex}
export class ChaseView{
 constructor(canvas){
  this.canvas=canvas;this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance',precision:'mediump'});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.setClearColor(0xc4d5ce);this.renderer.shadowMap.enabled=false;
  this.scene=new T.Scene();this.scene.background=new T.Color(0xc4d5ce);this.scene.fog=new T.Fog(0xb8c9c2,13.5,31);
  this.camera=new T.PerspectiveCamera(60,1,.055,45);
  this.scene.add(new T.HemisphereLight(0xfff7e8,0x70888a,1.55));const l=new T.DirectionalLight(0xffe9c6,1.15);l.position.set(-5,10,4);this.scene.add(l);
  this.static=[];this.signs=[];this.doorEntries=[];this.doorFrames=new Map();this.gateMeshes=new Map();this.actors=Array.from({length:8},()=>this.makeActor());this.pickups=Array.from({length:24},()=>this.makePickup());this.textures=new Map();this.hdTextures=new Map();this.hdLimit=12;this.tick=0;this.labelCache=new Map();this.itemTex=new Map(Object.keys(ITEM).map(k=>[k,itemMap(k)]));this.contact=shadowMap();this.objectives=Array.from({length:6},()=>{const x=this.makePickup();x.scale.set(.85,.85,1);return x});this.objectiveTex=new Map([['mission',canvasLabel('미션','name')],['exit',canvasLabel('출구','name')],['berry',canvasLabel('🐾','name')]]);this.tracks=Array.from({length:8},()=>this.makePickup());this.chunks=[];this.dist=3.9;this.camRatio=1;this.curFov=63;this.bob=0;this.prevHidden=false;this.quality=1;this.samples=0;this.lastQualityAt=0;
  this.cameraWalls=walls.map(r=>({...r,height:WALL}));this.build();this.resize(innerWidth,innerHeight);
 }
 box(x,y,z,w,h,d,c){this.static.push({x,y,z,w,h,d,c})}
 makeBatch(entries){if(!entries.length)return null;const m=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({color:0xffffff}),entries.length);for(let i=0;i<entries.length;i++){const o=entries[i];matrix.compose(pos.set(o.x,o.y,o.z),q.identity(),size.set(o.w,o.h,o.d));m.setMatrixAt(i,matrix);m.setColorAt(i,color.setHex(o.c))}m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();this.scene.add(m);return m}
 plane(x,z,w,h,y,tex,repeat=2,shade=0xffffff){const t=tex.clone();t.repeat.set(w/repeat,h/repeat);t.needsUpdate=true;const m=new T.Mesh(flat,new T.MeshLambertMaterial({map:t,color:shade,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(x+w/2,y,z+h/2);m.scale.set(w,h,1);this.scene.add(m);return m}
 build(){
  const wood=mapTexture('wood'),tile=mapTexture('tile'),ceiling=mapTexture('ceil');
  this.plane(0,0,W,H,0,tile,5.6);for(const z of zones)this.plane(z.x,z.z,z.w,z.h,.008,z.floor==='wood'?wood:tile,z.floor==='wood'?2.8:5.8,z.floor==='wood'?0xfff4dc:0xffffff);
  this.plane(0,0,W,H,CEIL,ceiling,3.5,0xe6eee3);
  this.addWayfinding();
  // Static ceiling luminaires and school doors; baked colors instead of expensive shadows.
  for(let z=5;z<H-2;z+=6.5)for(let x=5;x<W-2;x+=7.5){this.box(x,CEIL-.065,z,2.15,.09,.38,0x91a2a0);this.box(x,CEIL-.125,z,1.94,.045,.27,0xfff3d2)}
  for(const r of walls){
   const x=r.x+r.w/2,z=r.z+r.h/2,horiz=r.w>r.h;
   this.box(x,WALL/2,z,r.w,WALL,r.h,COL.plaster);this.box(x,.51,z,r.w+.025,1.02,r.h+.025,COL.lower);
   this.box(x,1.045,z,r.w+.085,.08,r.h+.085,COL.trim);this.box(x,.075,z,r.w+.10,.15,r.h+.10,0x698e8a);
   this.box(x,WALL-.085,z,r.w+.05,.17,r.h+.05,0xd0d5c9);
   const len=horiz?r.w:r.h;
   if(len<3.4)continue;
   // Full classroom chalkboards and alternating window/corridor notice boards.
   if(horiz&&r.z>2&&r.z<4&&r.w>10){for(const side of [1]){const pz=z+side*(r.h/2+.03);this.box(x,1.96,pz,6.3,1.3,.11,0x978065);this.box(x,1.96,pz+side*.07,6.05,1.09,.04,0x486f62);this.box(x,1.32,pz+side*.10,6.22,.07,.20,0xb0a078);for(let j=0;j<3;j++)this.box(x-1.65+j*.32,2.28-j*.22,pz+side*.101,2.25-j*.23,.025,.012,0xc1d8bd)}}
   else if(horiz&&r.z>19&&r.z<27&&len>4){for(const side of [-1,1]){const pz=z+side*(r.h/2+.03);this.box(x,1.88,pz,3.0,1.12,.10,0x986e4d);this.box(x,1.88,pz+side*.065,2.78,.91,.03,0xc7ab82);for(let i=0;i<4;i++){const px=x-.96+i*.64;this.box(px,1.91,pz+side*.09,.46,.66,.022,[0xf8ecc8,0xc9e0d7,0xefd4b8,0xd4e5ea][i]);for(let j=0;j<3;j++)this.box(px,2.04-j*.14,pz+side*.107,.31,.025,.01,0x94a69e)}}}
   else if(len>4.8){let n=Math.min(7,Math.floor(len/3.6));for(let i=0;i<n;i++)for(const side of [-1,1]){const p=(i+.5)*len/n-len/2;const px=horiz?x+p:x+side*(r.w/2+.018),pz=horiz?z+side*(r.h/2+.018):z+p;const draw=(a,b,c,co,y=2.17)=>this.box(px,y,pz,horiz?a:c,b,horiz?c:a,co);draw(2.65,1.28,.06,0x6f9196);draw(2.46,1.10,.09,0x9dc4c9);draw(.065,1.13,.13,0xdce4d4);draw(2.46,.055,.13,0xdce4d4);draw(2.72,.075,.21,0x829fa0,1.48)}}
  }
  for(const r of gates){const x=r.x+r.w/2,z=r.z+r.h/2,horiz=!r.vertical,l=horiz?r.w:r.h;if(horiz){this.box(x,3.10,z,l,.24,.54,COL.trim);for(const s of [-1,1])this.box(x+s*(l/2+.05),1.54,z,.11,3.08,.55,COL.trim)}else{this.box(x,3.10,z,.54,.24,l,COL.trim);for(const s of [-1,1])this.box(x,1.54,z+s*(l/2+.05),.55,3.08,.11,COL.trim)}
   const group=new T.Group(),material=new T.MeshLambertMaterial({color:0xc99b62});const m=new T.Mesh(geometry,material);m.scale.set(r.w,2.95,r.h);m.position.set(x,1.48,z);group.add(m);for(let i=0;i<9;i++){const str=new T.Mesh(geometry,new T.MeshLambertMaterial({color:0x856b50}));str.position.set(x,.16+i*.32,z);str.scale.set(r.w+.02,.036,r.h+.02);group.add(str)}group.visible=false;this.scene.add(group);this.gateMeshes.set(r.id,group)
  }
  for(const f of furniture)this.furnish(f);
  // Spread static boxes into 16m chunks for frustum culling, with a single material per chunk.
  const parts=new Map();for(const o of this.static){const key=Math.floor(o.x/16)+','+Math.floor(o.z/16);if(!parts.has(key))parts.set(key,[]);parts.get(key).push(o)}for(const entries of parts.values())this.chunks.push(this.makeBatch(entries));this.static.length=0;
  const doors=this.doorEntries;this.doorMesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({color:0xffffff}),doors.length);for(let i=0;i<doors.length;i++)this.doorMesh.setColorAt(i,color.setHex(doors[i].c));this.doorMesh.instanceColor.needsUpdate=true;this.doorMesh.frustumCulled=false;this.scene.add(this.doorMesh);this.updateDoors([],0,true);
  // Furniture contact shadows are a single low-cost transparent instanced mesh.
  const shadows=new T.InstancedMesh(flat,new T.MeshBasicMaterial({map:this.contact,transparent:true,depthWrite:false,opacity:.40}),furniture.length);const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);for(let i=0;i<furniture.length;i++){const f=furniture[i];matrix.compose(pos.set(f.x+f.w/2,.022,f.z+f.h/2),rot,size.set(f.w*1.24,f.h*1.24,1));shadows.setMatrixAt(i,matrix)}shadows.instanceMatrix.needsUpdate=true;shadows.computeBoundingSphere();this.scene.add(shadows)
 }
 addWayfinding(){
  // Flat painted placards and floor decals, separate from authoritative collision geometry.
  const cache=new Map();
  const texFor=(name,floor=false)=>{const key=name+floor;if(cache.has(key))return cache.get(key);const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle=floor?'#e4d9b7':'#284f58';x.beginPath();x.roundRect(3,3,506,122,13);x.fill();x.strokeStyle=floor?'#b8a888':'#d8e5df';x.lineWidth=5;x.stroke();x.fillStyle=floor?'#425c5d':'#fff7db';x.font='bold 55px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(name,256,66);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;cache.set(key,t);return t};
  const sign=(name,x,y,z,w,h,angle,floor=false)=>{const m=new T.Mesh(flat,new T.MeshBasicMaterial({map:texFor(name,floor),transparent:true,depthWrite:!floor,side:T.DoubleSide}));m.position.set(x,y,z);m.scale.set(w,h,1);if(floor)m.rotation.x=-Math.PI/2;else m.rotation.y=angle;this.scene.add(m);this.signs.push(m)};
  for(const r of gates){if(r.vertical)continue;const x=r.x+r.w/2,z=r.z+r.h/2;sign(r.group,x,2.91,z+(r.z<23?.31:-.31),2.15,.45,r.z<23?0:Math.PI)}
  for(const [x,z,name] of [[7,23.3,'교실 1'],[28,23.3,'복도'],[40,23.3,'교실 2'],[54,24.2,'창고'],[21,24.6,'매점']])sign(name,x,.018,z,2.7,.67,0,true);
  // Warm corridor markings, and fixed low skirting details.
  for(let x=6;x<60;x+=3){this.box(x,.018,25.58,1.6,.012,.075,0xe1d0a6);this.box(x,.018,20.42,1.6,.012,.075,0xe1d0a6)}
 }
 furnish(f){
  const X=f.x+f.w/2,Z=f.z+f.h/2,w=f.w,d=f.h,h=f.height,B=(x,y,z,a,b,c,col)=>this.box(X+x,y,Z+z,a,b,c,col);
  if(f.kind==='desk'||f.kind==='table'||f.kind==='teacher'){
   const tc=f.kind==='teacher'?0xbc8c57:f.kind==='table'?0xe7c27a:COL.wood;
   for(const x of [-w/2+.14,w/2-.14])for(const z of [-d/2+.17,d/2-.17])B(x,(h-.14)/2,z,.10,h-.14,.10,COL.steel);
   B(0,h-.075,0,w,.15,d,tc);B(0,h-.155,d/2-.08,w-.08,.09,.12,COL.edge);
   if(f.kind==='teacher'){B(0,.48,-d/2+.12,w-.24,.75,.14,0xb48453);for(let i=0;i<3;i++)B(0,.36+i*.21,-d/2+.205,w-.30,.025,.02,0xc9a577)}
   if(f.kind==='desk'){
    // The seat is tucked UNDER the shared collision footprint, not beyond it.
    for(const x of [-.28,.28])for(const z of [d*.15,d*.38])B(x,.22,z,.06,.44,.06,COL.steel);
    B(0,.45,d*.27,.66,.09,.43,0x8aafa3);B(0,.70,d*.40,.66,.40,.09,0x80a69a)
   }
   if(f.kind!=='table'){B(-w*.25,h+.035,-d*.18,w*.24,.07,d*.34,0x719b9d);B(-w*.25,h+.078,-d*.18,w*.18,.024,d*.28,0xf6ebce);B(w*.23,h+.02,d*.14,.32,.035,.05,0xb76d49)}
  }else if(['locker','cabinet','tv'].includes(f.kind)){
   const shell=.075;B(-w/2+shell/2,h/2,0,shell,h,d,COL.locker);B(w/2-shell/2,h/2,0,shell,h,d,COL.locker);B(0,h/2,-d/2+shell/2,w-.1,h,shell,COL.locker);B(0,h-shell/2,0,w,shell,d,COL.locker);B(0,shell/2,0,w,shell,d,COL.locker);B(0,.99,-d/2+.10,w-.18,1.9,.08,0x335b59);B(0,1.78,0,w-.15,.06,d-.10,0x58867f);
   const s=spots.find(s=>s.fid===f.id);const hx=X-w/2+.065,hz=Z+d/2+.025,doorW=w-.12;
   const D=(x,y,z,a,b,c,col)=>this.doorEntries.push({spot:s.id,hx,hz,x,y,z,w:a,h:b,d:c,c:col});
   D(doorW/2,h/2,0,doorW,h-.13,.075,COL.locker);D(doorW/2,h-.26,.045,doorW-.14,.20,.018,0x95c4b4);
   for(let i=0;i<4;i++)D(doorW/2,h-.48-i*.079,.047,doorW-.22,.031,.022,0x486f70);
   D(doorW-.12,h*.5,.076,.095,.32,.065,0xe6d8a6);D(.16,h-.17,.051,.20,.10,.025,0xece8cf)
  }else if(f.kind==='shelf'){
   B(0,.86,-d/2+.06,w,h,.12,0xa58966);for(const side of [-1,1])B(side*(w/2-.065),h/2,0,.13,h,d,0xb69b76);B(0,h-.055,0,w,.11,d,0xc7ad82);
   for(let row=0;row<3;row++){const y=.11+row*.52;B(0,y,0,w,.10,d,0xb29a77);for(let i=0;i<7;i++){const a=(w-.23)/7,px=-w/2+.12+a*(i+.5),c=[0xd7b862,0xd18a7a,0x96b8a4,0xe1d5a9,0x84a7bc][(i+row*2)%5];B(px,y+.245,d*.18,a*.78,.36,d*.38,c);B(px,y+.27,d*.38,a*.61,.076,.021,0xf7eccc)}}
  }else if(f.kind==='crate'){
   B(0,h/2,0,w,h,d,0xc4a071);for(const x of [-w/2+.12,w/2-.12])B(x,h/2,d/2+.012,.16,h,.055,0x987a55);for(let j=1;j<4;j++)B(0,h*j/4,d/2+.013,w-.10,.027,.04,0x987a55);B(0,h-.08,0,w,.15,d,0xd1b085);B(.15,h*.75,d/2+.048,.55,.25,.022,0xf0e2bf);for(let i=0;i<2;i++)B(.15,h*.75+.04-i*.09,d/2+.069,.37,.022,.012,0xa6957e)
  }else if(f.kind==='fridge'){
   B(0,h/2,0,w,h,d,0xe5ede8);B(0,h/2,d/2+.013,w-.16,h-.19,.052,0x759ba2);B(0,h/2,d/2+.05,w-.29,h-.39,.042,0xc0dcdb);for(let j=0;j<3;j++){let y=.38+j*.49;for(let i=0;i<5;i++)B(-w*.31+i*.27,y,d/2+.08,.17,.31,.075,[0xdfaa70,0x9abf90,0xecd8a0][i%3]);B(0,y-.19,d/2+.13,w-.32,.045,.03,0x7ea3a4)}B(w/2-.19,1,d/2+.16,.11,.43,.06,0xfff2d3)
  }else if(f.kind==='counter'){
   B(0,h/2,0,w,h,d,0xd5ac65);B(0,h-.06,0,w,.12,d,0xe8c381);for(let i=1;i<4;i++)B(-w/2+w*i/4,.44,d/2+.013,.04,.79,.03,0xa98150);
   B(w*.31,h+.15,0,.77,.29,.54,0x587c84);B(w*.31,h+.31,-.11,.61,.29,.11,0x344f55);B(w*.31,h+.31,-.032,.51,.20,.029,0x9cc9be)
  }
 }
 updateDoors(events,time,force=false){const e=new Map(events.map(d=>[d.id,d])),angles=new Map();let changed=force;for(const d of this.doorEntries){if(angles.has(d.spot))continue;const ev=e.get(d.spot),p=ev?clamp((time-ev.start)/(ev.until-ev.start),0,1):0,a=ev?Math.sin(p*Math.PI)*1.36:0;angles.set(d.spot,a);if(Math.abs((this.doorFrames.get(d.spot)||0)-a)>.004)changed=true}if(!changed)return;this.doorFrames=angles;for(let i=0;i<this.doorEntries.length;i++){const o=this.doorEntries[i],a=angles.get(o.spot)||0,c=Math.cos(a),s=Math.sin(a);q.setFromAxisAngle(up,-a);matrix.compose(pos.set(o.hx+c*o.x-s*o.z,o.y,o.hz+s*o.x+c*o.z),q,size.set(o.w,o.h,o.d));this.doorMesh.setMatrixAt(i,matrix)}this.doorMesh.instanceMatrix.needsUpdate=true}
 makeActor(){const geom=new T.PlaneGeometry(2.95*112/144,2.95),mat=new T.MeshBasicMaterial({transparent:true,alphaTest:.22,depthWrite:true,side:T.DoubleSide}),mesh=new T.Mesh(geom,mat);mesh.visible=false;this.scene.add(mesh);const label=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:true,depthWrite:false}));label.visible=false;this.scene.add(label);const shadow=new T.Mesh(circle,new T.MeshBasicMaterial({color:0x314842,transparent:true,opacity:.23,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(.43,.35,1);shadow.visible=false;this.scene.add(shadow);return {mesh,label,shadow,id:null,hero:null,frame:-1,hd:false,hdKey:null,dir:0}}
 texture(hero){if(!this.textures.has(hero)){const t=new T.TextureLoader().load('/sprites/'+hero+'.webp'+(hero==='donggi'?'?v=10':''));t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;this.textures.set(hero,t)}return this.textures.get(hero)}
 hdTexture(hero,dir){const key=hero+'-'+dir;let e=this.hdTextures.get(key);if(!e){e={key,ready:false,used:this.tick,tex:null};this.hdTextures.set(key,e);const tex=new T.TextureLoader().load('/sprites-hd/'+key+'.webp'+(hero==='donggi'?'?v=10':''),()=>{if(this.hdTextures.get(key)!==e){tex.dispose();return}e.ready=true},undefined,()=>{if(this.hdTextures.get(key)===e)e.failed=true});tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=tex.magFilter=T.LinearFilter;e.tex=tex}e.used=this.tick;return e}
 warmHero(hero){this.hdTexture(hero,0);this.hdTexture(hero,4);this.trimHD()}
 trimHD(){const pinned=new Set(this.actors.filter(a=>a.mesh.visible&&a.hdKey).map(a=>a.hdKey));const ordered=[...this.hdTextures.values()].sort((a,b)=>a.used-b.used);for(const e of ordered){if(this.hdTextures.size<=this.hdLimit)break;if(pinned.has(e.key))continue;e.tex.dispose();this.hdTextures.delete(e.key)}const used=new Set(this.actors.filter(a=>a.mesh.visible).map(a=>a.mesh.material.map));for(const [hero,t] of this.textures)if(!used.has(t)&&t.image){t.dispose();this.textures.delete(hero)}}
 setFrame(a,idx,hd=false){if(a.frame===idx&&a.hd===hd)return;a.frame=idx;a.hd=hd;const cols=hd?5:16,rows=hd?5:10,col=idx%cols,row=Math.floor(idx/cols),u0=(col+.005)/cols,u1=(col+1-.005)/cols,v0=1-(row+1-.004)/rows,v1=1-(row+.004)/rows,uv=a.mesh.geometry.attributes.uv;uv.setXY(0,u0,v1);uv.setXY(1,u1,v1);uv.setXY(2,u0,v0);uv.setXY(3,u1,v0);uv.needsUpdate=true}
 drawActors(actors,person,hidden){this.tick++;const shown=actors.filter(a=>!a.hidden).slice(0,8);for(let i=0;i<this.actors.length;i++){const node=this.actors[i],a=shown[i];if(!a||a.id===person?.id&&(hidden||this.camRatio<.22)){node.mesh.visible=node.label.visible=node.shadow.visible=false;continue}
   const az=Math.atan2(this.camera.position.z-a.z,this.camera.position.x-a.x),dir=((Math.round(((a.visualFacing??a.facing??0)-az)/(Math.PI/4))%8)+8)%8;
   if(node.hero!==a.hero){node.hero=a.hero;node.hdKey=null;node.frame=-1}
   const hd=this.hdTexture(a.hero,(8-dir)%8),previous=node.hdKey&&this.hdTextures.get(node.hdKey),use=hd.ready?hd:previous?.ready?previous:null;
   if(use){use.used=this.tick;node.hdKey=use.key;if(node.mesh.material.map!==use.tex){node.mesh.material.map=use.tex;node.mesh.material.needsUpdate=true}this.setFrame(node,a.hdFrame||0,true);node.mesh.scale.set((2.05*256/320)/(2.95*112/144),2.05/2.95,1);node.mesh.position.set(a.x,.77,a.z)}
   else{node.hdKey=null;node.mesh.material.map=this.texture(a.hero);node.mesh.material.needsUpdate=true;this.setFrame(node,dir*20+(a.frame||0)%20);node.mesh.scale.set(1,1,1);node.mesh.position.set(a.x,.905,a.z)}
   node.mesh.material.depthTest=!a.revealed;node.mesh.material.opacity=a.revealed?.48:1;node.mesh.material.color.setHex(a.revealed?0xc89aff:0xffffff);node.mesh.renderOrder=a.revealed?5:0;node.mesh.rotation.y=Math.atan2(this.camera.position.x-a.x,this.camera.position.z-a.z);node.shadow.position.set(a.x,.029,a.z);node.mesh.visible=node.shadow.visible=true;
   const labelKey=a.role==='seeker'?'seeker':a.name;
   if(node.labelKey!==labelKey){node.labelKey=labelKey;if(!this.labelCache.has(labelKey)){if(this.labelCache.size>=32){const k=this.labelCache.keys().next().value;this.labelCache.get(k)?.dispose();this.labelCache.delete(k)}this.labelCache.set(labelKey,canvasLabel(a.role==='seeker'?'술래':a.name,a.role==='seeker'?'seeker':'name'))}node.label.material.map=this.labelCache.get(labelKey);node.label.material.needsUpdate=true}
   node.label.position.set(a.x,1.74,a.z);node.label.scale.set(a.role==='seeker'?.58:.91,.21,1);node.label.visible=!a.self&&!a.revealed;node.shadow.visible=!a.revealed;
  }this.trimHD()}
 makePickup(){const m=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:true,depthWrite:false}));m.visible=false;m.scale.set(.60,.60,1);this.scene.add(m);return m}
 resize(w,h){this.w=w;this.h=h;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25)*this.quality);this.renderer.setSize(w,h,false)}
 render({person,actors,state,yaw,lookYaw,dt,time,moving,boost,hiddenOffset=0}){
  const block=gates.filter(g=>state?.gates?.includes(g.id));for(const [id,m] of this.gateMeshes)m.visible=state?.gates?.includes(id)||false;this.updateDoors(state?.doors||[],time);
  const hidden=person?.hidden&&spotById(person.hidden);
  if(hidden){
   const look=Math.PI+hiddenOffset;const y=hidden.door?Math.min(1.42,furniture.find(f=>f.id===hidden.fid).height*.70):hidden.kind==='desk'||hidden.kind==='teacher'?.46:.85;this.camera.position.set(hidden.peek.x,y,hidden.peek.z);this.camera.lookAt(hidden.peek.x+Math.sin(look)*5,y-.07,hidden.peek.z-Math.cos(look)*5);this.camRatio=0;this.curFov=61;this.prevHidden=true;
  }else if(person){
   this.bob+=dt*(moving?boost?13:10:3);const targetDist=boost?4.0:3.55;this.dist+=(targetDist-this.dist)*Math.min(1,dt*5);
   const obs=[...this.cameraWalls,...furniture,...block.map(r=>({...r,height:3.05}))];
   const bob=moving?Math.sin(this.bob)*.025:0;const ideal=chasePose(person,lookYaw,this.dist,obs,bob);
   // Compress immediately before walls; extend gradually to avoid corner popping.
   if(this.prevHidden)this.camRatio=ideal.ratio;else this.camRatio=ideal.ratio<this.camRatio?ideal.ratio:this.camRatio+(ideal.ratio-this.camRatio)*Math.min(1,dt*12);
   const origin={x:person.x,y:1.52,z:person.z},ratio=ideal.ratio>0?this.camRatio/ideal.ratio:0;
   this.camera.position.set(origin.x+(ideal.x-origin.x)*ratio,origin.y+(ideal.y-origin.y)*ratio,origin.z+(ideal.z-origin.z)*ratio);
   this.camera.lookAt(ideal.look.x,ideal.look.y,ideal.look.z);this.curFov+=( (boost?71:moving?63:60)-this.curFov)*Math.min(1,dt*7);this.prevHidden=false;
  }else{
   this.camera.position.set(31.7,2.15,24.5);this.camera.lookAt(31.7,1.6,10);this.curFov=65;this.camRatio=1;
  }
  if(Math.abs(this.camera.fov-this.curFov)>.04){this.camera.fov=this.curFov;this.camera.updateProjectionMatrix()}
  this.scene.fog.near=state?.visRange===3.5?2.6:14;this.scene.fog.far=state?.visRange===3.5?6:30;
  this.drawActors(actors,person,hidden);
  const items=state?.pickups||[];for(let i=0;i<this.pickups.length;i++){const m=this.pickups[i],e=items[i];if(!e){m.visible=false;continue}m.visible=true;m.material.map=this.itemTex.get(e.kind);m.position.set(e.x,.48+Math.sin(time*.005+i)*.09,e.z)}
  const objectives=[...(state?.missions||[]).filter(m=>!m.done),{...exitPoint,exit:true}];for(let i=0;i<this.objectives.length;i++){const m=this.objectives[i],e=objectives[i];m.visible=!!(e&&state?.self);if(!m.visible)continue;m.material.map=this.objectiveTex.get(e.exit?'exit':'mission');m.material.color.setHex(e.exit?(state.exitOpen?0x75ff9c:0xe78c77):0xffdf8c);m.scale.set(1.65,.38,1);m.position.set(e.x,1.65,e.z)}for(let i=0;i<this.tracks.length;i++){const m=this.tracks[i],e=state?.berry?.[i];m.visible=!!e;if(e){m.material.map=this.objectiveTex.get('berry');m.position.set(e.x,.3,e.z);m.scale.set(.75,.25,1)}}this.renderer.render(this.scene,this.camera);
 }
 get stats(){return {drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,textureCount:this.renderer.info.memory.textures,hdPages:this.hdTextures.size,hdReady:[...this.hdTextures.values()].filter(e=>e.ready).length,resolution:[this.canvas.width,this.canvas.height],cameraDistance:this.camRatio*this.dist,fov:this.camera.fov}}
}

