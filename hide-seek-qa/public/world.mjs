// Reference 3d.html: 4m cells, 3.4m walls, back-view camera. School wings with multiple exits.
export const CELL=4, WALL=3.4;
export const MAP=[
'111111111111111',
'100000300000421',
'103300304400401',
'103000000400001',
'100011010003301',
'104010000100301',
'104000330100001',
'100010000004401',
'133010401000401',
'100000403300001',
'104400000000101',
'100003304010101',
'101100004000001',
'100000100030001',
'111111111111111'
].map(r=>[...r].map(Number));
export const HEROES={donggi:'동기',hyeongon:'현곤',eunsuk:'은숙',giseop:'기섭',sanghun:'상훈',gyeongsu:'경수',jaehan:'재한',jeongyong:'정용',gyeongchan:'경찬',fallen_eunsuk:'타락 은숙',yungon:'윤곤',jiyoung:'지영',daegun:'대건'};
export const pos=(c,r)=>({x:(c+.5)*CELL,z:(r+.5)*CELL});
export const exit=pos(13,1), jail=pos(7,1);
export const lockers=[[4,2],[7,2],[3,5],[8,6],[11,5],[3,8],[5,9],[11,9],[7,11],[9,13]].map(([c,r],id)=>({...pos(c,r),id:'L'+id}));
export const crates=[[1,3],[5,1],[10,2],[13,4],[6,5],[1,7],[9,7],[13,9],[4,10],[7,10],[2,13],[12,13]].map(([c,r],id)=>({...pos(c,r),id:'B'+id}));
export const gates=[[7,3],[4,6],[11,6],[7,9],[9,12]].map(([c,r],id)=>({...pos(c,r),id:'G'+id}));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function solid(x,z,blocked=[]){const v=MAP[Math.floor(z/CELL)]?.[Math.floor(x/CELL)];return v===undefined||[1,3,4].includes(v)||blocked.some(g=>Math.abs(x-g.x)<1.9&&Math.abs(z-g.z)<1.9)}
export function clear(a,b,blocked=[]){const d=dist(a,b);for(let i=.18;i<d;i+=.18){if(solid(a.x+(b.x-a.x)*i/d,a.z+(b.z-a.z)*i/d,blocked))return false}return true}
export function canMove(x,z,blocked){return [[-.34,-.34],[-.34,.34],[.34,-.34],[.34,.34]].every(([a,b])=>!solid(x+a,z+b,blocked))}
