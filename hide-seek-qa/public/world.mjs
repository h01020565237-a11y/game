// Shared deterministic collision / line-of-sight geometry. Units are school metres.
export const W=64,H=46,RADIUS=.36,VISION=5.6;
export const HEROES={donggi:'동기',hyeongon:'현곤',eunsuk:'은숙',giseop:'기섭',sanghun:'상훈',gyeongsu:'경수',jaehan:'재한',jeongyong:'정용',gyeongchan:'경찬',fallen_eunsuk:'타락 은숙',yungon:'윤곤',jiyoung:'지영',daegun:'대건'};
export const SPEED={runner:3.97,seeker:4.40,boost:1.52};
export const ITEM={shoes:{name:'운동화',icon:'👟',seconds:5},chalk:{name:'분필 가루',icon:'☁',seconds:4},decoy:{name:'가짜 발소리',icon:'♪',seconds:4},breath:{name:'숨 참기',icon:'◌',seconds:12}};
export const zones=[
 {name:'1학년 교실',x:5,z:3,w:26,h:17,color:'#e9c99f',floor:'wood'},
 {name:'2학년 교실',x:33,z:3,w:26,h:17,color:'#d7b99b',floor:'wood'},
 {name:'매점',x:5,z:26,w:32,h:17,color:'#c9e1d3',floor:'tile'},
 {name:'창고',x:39,z:26,w:20,h:17,color:'#d3c9bd',floor:'tile'}
];
export const walls=[],gates=[];
const rect=(x,z,w,h,extra={})=>({x,z,w,h,...extra});
function boundary(from,to,at,vertical,open=[],group=''){
 let cur=from;
 for(const [a,b] of open){if(a>cur)walls.push(vertical?rect(at-.27,cur,.54,a-cur):rect(cur,at-.27,a-cur,.54));const n=gates.length;gates.push(vertical?rect(at-.17,a,.34,b-a,{id:'G'+n,group,name:group+' 측면 '+(n+1),vertical:true}):rect(a,at-.17,b-a,.34,{id:'G'+n,group,name:group+' 출입구 '+(n+1),vertical:false}));cur=b}
 if(cur<to)walls.push(vertical?rect(at-.27,cur,.54,to-cur):rect(cur,at-.27,to-cur,.54));
}
walls.push(rect(0,0,64,.65),rect(0,45.35,64,.65),rect(0,0,.65,46),rect(63.35,0,.65,46));
boundary(5,31,3,false);boundary(33,59,3,false);
boundary(5,31,20,false,[[8,11.2],[24,27.2]],'교실 1');boundary(33,59,20,false,[[36,39.2],[52,55.2]],'교실 2');
boundary(3,20,5,true,[[9,12.2]],'교실 1');boundary(3,20,31,true);boundary(3,20,33,true);boundary(3,20,59,true,[[9,12.2]],'교실 2');
boundary(5,37,26,false,[[8,11.2],[20,23.2],[32,35.2]],'매점');boundary(39,59,26,false,[[42,45.2],[53,56.2]],'창고');
boundary(5,37,43,false);boundary(39,59,43,false);
boundary(26,43,5,true,[[33,36.2]],'매점');boundary(26,43,37,true);boundary(26,43,39,true);boundary(26,43,59,true,[[33,36.2]],'창고');
// Staggered hallway baffles create corners without sealing escape routes.
walls.push(rect(.65,7.5,2.0,.62),rect(2.7,16,.55,3.4),rect(.65,29.2,2.15,.62),rect(2.65,39.5,2.35,.6),
 rect(61.35,7.8,2.0,.62),rect(60.4,15.8,.6,3.1),rect(61.3,29.4,2.05,.62),rect(59,39.5,2.35,.6),
 rect(12.4,23.9,.64,2.1),rect(28,23.8,.64,2.2),rect(40.4,20.28,.65,2.15),rect(51.6,24.1,.65,1.9),
 rect(19.9,9.1,.58,5.2),rect(47.9,12.9,.58,4.4),
 rect(22.0,31.0,.58,4.2),rect(49.8,32.0,.58,3.3));
export const furniture=[],spots=[];
function add(kind,x,z,w,h,height,hide=false,opts={}){
 const id='F'+furniture.length,f=rect(x-w/2,z-h/2,w,h,{id,kind,height,...opts});furniture.push(f);
 if(hide){const s={id:'S'+spots.length,fid:id,kind,name:({locker:'캐비닛',desk:'책상 아래',teacher:'교탁 아래',shelf:'진열대 뒤',crate:'상자 뒤',cabinet:'사물함',tv:'TV 서랍장'})[kind],x,z,door:['locker','cabinet','tv'].includes(kind),front:{x,z:z+h/2+.75},peek:{x,z:z+h/2+.09}};spots.push(s)}
 return f;
}
for(const x0 of [5,33]){
 add('teacher',x0+13,5.2,4.0,1.65,1.12,true);
 add('tv',x0+21,4.4,2.3,1.3,1.36,true);
 add('cabinet',x0+24,4.4,1.4,1.3,1.65,true);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)add('desk',x0+6+i*6,9.2+j*3.35,2.35,1.95,.94,true);
 for(let i=0;i<4;i++)add('locker',x0+3+i*1.05,4.35,1.02,1.38,2.3,true);
}
for(const x of [14,15.05,16.1,18,19.05,20.1,44,45.05,46.1,48,49.05,50.1])add('locker',x,21.1,1.02,1.38,2.3,true);
for(const x of [11.5,18.8,26.1,33.1])for(const z of [30,37.5])add('shelf',x,z,4.2,1.9,1.76,true);
add('counter',29,40.8,5.8,1.75,1.12);add('fridge',7.6,39.9,2.0,1.4,2.15);
add('table',15.2,41,3.4,1.9,.86);add('table',22.1,41,3.4,1.9,.86);
for(const x of [43,47.8,53,56])for(const z of [29.5,36.5,40.6])add('crate',x,z,2.45,1.9,1.55,true);
export const seekerSpawn={x:32,z:23.1},runnerSpawns=[{x:9,z:17.9},{x:25,z:17.8},{x:37,z:17.8},{x:53,z:17.8},{x:9.7,z:28.1},{x:34,z:28.3},{x:55,z:28.0}];
export function dist(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
const hit=(x,z,r,pad=0)=>x>r.x-pad&&x<r.x+r.w+pad&&z>r.z-pad&&z<r.z+r.h+pad;
export function canMove(x,z,blocked=[]){return x>RADIUS&&z>RADIUS&&x<W-RADIUS&&z<H-RADIUS&&!walls.some(r=>hit(x,z,r,RADIUS))&&!furniture.some(r=>hit(x,z,r,RADIUS))&&!blocked.some(r=>hit(x,z,r,RADIUS))}
export const obstacleRects=(blocked=[])=>[...walls,...furniture.filter(f=>f.height>=1.4),...blocked];
// Exact ray–AABB intersections rather than sample steps; low furniture still collides.
export function rayHit(a,dx,dz,r,limit=Infinity){
 let near=0,far=limit;
 for(const [p,d,l,h] of [[a.x,dx,r.x,r.x+r.w],[a.z,dz,r.z,r.z+r.h]]){if(Math.abs(d)<1e-9){if(p<l||p>h)return Infinity;continue}let t=(l-p)/d,u=(h-p)/d;if(t>u)[t,u]=[u,t];near=Math.max(near,t);far=Math.min(far,u);if(far<near)return Infinity}
 return far>0?near:Infinity;
}
export function clear(a,b,blocked=[],rects=obstacleRects(blocked)){const d=dist(a,b);if(d<.04)return true;return !rects.some(r=>rayHit(a,(b.x-a.x)/d,(b.z-a.z)/d,r,d-.035)<d-.035)}
export function nearSpot(p,blocked=[]){return spots.filter(s=>dist(p,s.front)<1.55&&clear(p,s.front,blocked)).sort((a,b)=>dist(p,a.front)-dist(p,b.front))[0]}
export const spotById=id=>spots.find(s=>s.id===id);
export function safeGates(ids,active=[]){const all=new Set([...ids,...active]);if(all.size>2)return false;return [...new Set(gates.map(g=>g.group))].every(group=>gates.some(g=>g.group===group&&!all.has(g.id)))}
export const itemPoints=[];for(let z=2;z<H-1;z+=2.2)for(let x=2;x<W-1;x+=2.2)if(canMove(x,z)&&!spots.some(s=>dist({x,z},s.front)<.9))itemPoints.push({x,z});


export const exitPoint={id:'exit',x:38,z:44.25,name:'정문'};
export const missionPoints=[
 {x:18,z:7.1,kind:'power',name:'교실 전원 복구'},
 {x:46,z:7.1,kind:'code',name:'칠판 암호'},
 {x:14,z:34,kind:'stock',name:'매점 물품 정리'},
 {x:30,z:23,kind:'key',name:'분실 열쇠 찾기'},
 {x:46,z:33,kind:'radio',name:'방송 장치 조정'},
 {x:56,z:23.5,kind:'power',name:'복도 전원 복구'},
 {x:24,z:34,kind:'stock',name:'매점 물품 확인'},
 {x:38,z:22.5,kind:'code',name:'교실 안내 암호'}
];
export function nearMission(p,missions,blocked=[]){return missions?.filter(m=>!m.done&&dist(p,m)<1.65&&clear(p,m,blocked)).sort((a,b)=>dist(p,a)-dist(p,b))[0]}
