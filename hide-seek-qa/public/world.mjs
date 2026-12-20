// School: two classrooms (north), a connected two-cell-wide corridor, and the school shop (south).
export const CELL=4, WALL=3.4;
export const MAP=Array.from({length:13},(_,r)=>Array.from({length:13},(_,c)=>{
 if(r===0||r===12||c===0||c===12)return 1;
 if(r<=4&&c===6)return 4;
 if(r===5&&!([2,5,7,10].includes(c)))return 4;
 if(r===8&&!([3,7,10].includes(c)))return 1;
 if(r===11&&c===11)return 2;
 return 0;
}));
export const HEROES={donggi:'동기',hyeongon:'현곤',eunsuk:'은숙',giseop:'기섭',sanghun:'상훈',gyeongsu:'경수',jaehan:'재한',jeongyong:'정용',gyeongchan:'경찬',fallen_eunsuk:'타락 은숙',yungon:'윤곤',jiyoung:'지영',daegun:'대건'};
export const pos=(c,r)=>({x:(c+.5)*CELL,z:(r+.5)*CELL});
export const exit=pos(11,11),jail=pos(1,7),seekerSpawn=pos(6,7),runnerSpawns=[pos(2,4),pos(4,4),pos(8,4),pos(10,4)];
export const zones=[
 {label:'교실 1',x:14,z:5.8,c0:1,c1:5,r0:1,r1:4,color:'#3a5048'},
 {label:'교실 2',x:38,z:5.8,c0:7,c1:11,r0:1,r1:4,color:'#3c4d5c'},
 {label:'복도',x:26,z:27,c0:1,c1:11,r0:6,r1:7,color:'#29343d'},
 {label:'매점',x:26,z:36,c0:1,c1:11,r0:9,r1:11,color:'#514634'}
];
const wall=(c,r)=>[1,3,4].includes(MAP[r]?.[c]);
function prop(c,r,id,offset,yaw=null){const p=pos(c,r);const d=[[0,-1],[1,0],[0,1],[-1,0]].find(([x,z])=>wall(c+x,r+z));const [dx,dz]=d||[0,0];const a=yaw??Math.atan2(dx,dz);return {...p,x:p.x+(yaw===null?dx:Math.sin(a))*offset,z:p.z+(yaw===null?dz:Math.cos(a))*offset,yaw:a,id}}
export const LOCKER_WIDTH=.88, LOCKER_DEPTH=.74, LOCKER_SPACING=.94;
const lockerBanks=[[1,3,-Math.PI/2],[5,3,Math.PI/2],[7,3,-Math.PI/2],[11,3,Math.PI/2],[3,6,Math.PI],[6,6,Math.PI],[9,6,Math.PI],[4,7,0],[8,7,0],[11,7,0]];
export const lockers=lockerBanks.flatMap(([c,r,a],bank)=>{
 const base=prop(c,r,'L'+bank,1.45,a);
 return [-1,0,1].map(i=>({...base,id:'L'+bank+'-'+(i+2),bank,x:base.x+Math.cos(base.yaw)*i*LOCKER_SPACING,z:base.z-Math.sin(base.yaw)*i*LOCKER_SPACING}));
});
export const lockerFront=l=>({x:l.x-Math.sin(l.yaw)*.85,z:l.z-Math.cos(l.yaw)*.85});
export const lockerPeek=l=>({x:l.x-Math.sin(l.yaw)*.47,z:l.z-Math.cos(l.yaw)*.47});
export function lockerSolid(x,z,l){const dx=x-l.x,dz=z-l.z,c=Math.cos(l.yaw),s=Math.sin(l.yaw);return Math.abs(dx*c-dz*s)<LOCKER_WIDTH/2&&Math.abs(dx*s+dz*c)<LOCKER_DEPTH/2}
export function nearbyLocker(p,blocked=[]){return lockers.map(l=>({l,front:lockerFront(l)})).filter(({l,front})=>dist(p,l)<=2.1&&dist(p,front)<=1.65&&clear(p,front,blocked)).sort((a,b)=>dist(p,a.l)-dist(p,b.l))[0]?.l}
export const crates=[[1,1],[5,1],[1,4],[5,4],[7,1],[11,1],[7,4],[11,4],[1,9],[11,9],[1,11],[6,11]].map(([c,r],id)=>prop(c,r,'B'+id,1.25));
export const gates=[[2,5],[5,5],[7,5],[10,5],[3,8],[7,8],[10,8]].map(([c,r],id)=>({...pos(c,r),id:'G'+id,label:['교실 1 · 왼쪽 문','교실 1 · 오른쪽 문','교실 2 · 왼쪽 문','교실 2 · 오른쪽 문','매점 · 왼쪽 입구','매점 · 중앙 입구','매점 · 오른쪽 입구'][id]}));
const furnitureAt=(kind,c,r,w,d,h,extra={})=>({kind,...pos(c,r),w,d,h,...extra});
export const furniture=[
 furnitureAt('teacher',3,1,2.4,1.05,1.08),furnitureAt('teacher',9,1,2.4,1.05,1.08),
 ...[2,3,4,8,9,10].flatMap(c=>[1.8,2.65,3.5].map(r=>furnitureAt('desk',c,r,1.4,1.8,1.05))),
 ...[2,5,8].flatMap(c=>[9,11].map(r=>furnitureAt('shelf',c,r,2.8,.95,1.65))),
 furnitureAt('counter',10,10,2.9,1.15,1.08),furnitureAt('fridge',1,10,.95,1.1,1.9)
];
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const SPEED={runner:2.9,seeker:3.17,boost:1.6};
export function solid(x,z,blocked=[],vision=false){const v=MAP[Math.floor(z/CELL)]?.[Math.floor(x/CELL)];return v===undefined||[1,3,4].includes(v)||blocked.some(g=>Math.abs(x-g.x)<1.975&&Math.abs(z-g.z)<.14)||lockers.some(l=>lockerSolid(x,z,l))||furniture.some(f=>(!vision||f.h>=1.5)&&Math.abs(x-f.x)<f.w/2&&Math.abs(z-f.z)<f.d/2)}
export function clear(a,b,blocked=[]){const d=dist(a,b);for(let i=.12;i<d;i+=.12){if(solid(a.x+(b.x-a.x)*i/d,a.z+(b.z-a.z)*i/d,blocked,true))return false}return true}
export function canMove(x,z,blocked=[]){return [[0,0],[-.34,-.34],[-.34,.34],[.34,-.34],[.34,.34],[-.34,0],[.34,0],[0,-.34],[0,.34]].every(([a,b])=>!solid(x+a,z+b,blocked))}
