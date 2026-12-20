// Reference 3d.html: 4m cells, 3.4m walls, back-view camera. School wings with multiple exits.
export const CELL=4, WALL=3.4;
export const MAP=[[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],[1,0,0,0,0,0,3,0,0,0,0,0,4,2,1],[1,0,3,3,0,0,3,0,4,4,0,0,4,0,1],[1,0,3,0,0,0,0,0,0,4,0,0,0,0,1],[1,0,0,0,1,1,0,1,0,0,0,3,3,0,1],[1,0,4,0,1,0,0,0,0,1,0,0,3,0,1],[1,0,4,0,0,0,3,3,0,1,0,0,0,0,1],[1,0,0,0,1,0,0,0,0,0,0,4,4,0,1],[1,3,3,0,1,0,4,0,1,0,0,0,4,0,1],[1,0,0,0,0,0,4,0,1,3,3,0,0,0,1],[1,0,4,4,0,0,0,0,0,0,0,0,1,0,1],[1,0,0,0,0,3,3,0,4,0,1,0,1,0,1],[1,0,1,1,0,0,0,0,4,0,0,0,0,0,1],[1,0,0,0,0,0,1,0,0,0,3,0,0,0,1],[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]];
export const HEROES={donggi:'동기',hyeongon:'현곤',eunsuk:'은숙',giseop:'기섭',sanghun:'상훈',gyeongsu:'경수',jaehan:'재한',jeongyong:'정용',gyeongchan:'경찬',fallen_eunsuk:'타락 은숙',yungon:'윤곤',jiyoung:'지영',daegun:'대건'};
export const pos=(c,r)=>({x:(c+.5)*CELL,z:(r+.5)*CELL});
export const exit=pos(13,1), jail=pos(7,1);
const wall=(c,r)=>[1,3,4].includes(MAP[r]?.[c]);
function prop(c,r,id,offset){let p=pos(c,r);const d=[[0,-1],[1,0],[0,1],[-1,0]].find(([x,z])=>wall(c+x,r+z));const [dx,dz]=d||[0,0];return {...p,x:p.x+dx*offset,z:p.z+dz*offset,yaw:Math.atan2(dx,dz),id};}
export const lockers=[[4,2],[7,2],[3,5],[8,6],[11,5],[3,8],[5,9],[11,9],[7,11],[9,13]].filter(([c,r])=>!wall(c,r)).map(([c,r],id)=>prop(c,r,'L'+id,1.45));
export const crates=[[1,3],[5,1],[10,2],[13,4],[6,5],[1,7],[9,7],[13,9],[4,10],[7,10],[2,13],[12,13]].filter(([c,r])=>!wall(c,r)).map(([c,r],id)=>prop(c,r,'B'+id,1.25));
export const gates=[[7,3],[4,6],[11,6],[7,9],[9,12]].filter(([c,r])=>!wall(c,r)).map(([c,r],id)=>({...pos(c,r),id:'G'+id}));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function solid(x,z,blocked=[]){const v=MAP[Math.floor(z/CELL)]?.[Math.floor(x/CELL)];return v===undefined||[1,3,4].includes(v)||blocked.some(g=>Math.abs(x-g.x)<1.9&&Math.abs(z-g.z)<1.9)}
export function clear(a,b,blocked=[]){const d=dist(a,b);for(let i=.18;i<d;i+=.18){if(solid(a.x+(b.x-a.x)*i/d,a.z+(b.z-a.z)*i/d,blocked))return false}return true}
export function canMove(x,z,blocked){return [[-.34,-.34],[-.34,.34],[.34,-.34],[.34,.34]].every(([a,b])=>!solid(x+a,z+b,blocked))}
