import {randomInt} from 'node:crypto';
export const defaults=Object.freeze({duration:300,scoreLimit:20,respawn:5,assistWindow:10,share:false,camps:true,normalization:'pvp-role'});
export const neutral=()=>({x:0,y:0,fire:false,skill:-1,dash:false,drag:[0,0]});
export function sanitizeInput(v){
 if(!v||!Number.isSafeInteger(v.seq)||v.seq<0)return null;
 const finite=x=>typeof x==='number'&&Number.isFinite(x)?x:0;
 let x=finite(v.x),y=finite(v.y),len=Math.max(1,Math.hypot(x,y));x/=len;y/=len;
 return {seq:v.seq,x,y,fire:v.fire===true,skill:[0,1,2].includes(v.skill)?v.skill:-1,dash:v.dash===true,drag:Array.isArray(v.drag)?v.drag.slice(0,2).map(n=>Math.max(-160,Math.min(160,finite(n)))):[0,0]};
}
export const nickname=v=>String(v??'').trim().replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,12)||'게스트';
export function makeCode(existing){let code;do{code=String(randomInt(100000,1000000))}while(existing.has(code));return code}
export function teamRoster(players,size){
 if(players.length!==size*2||players.some(p=>!p.ready))throw Error('정원과 준비 상태 확인 필요');
 const count=[0,0];for(const p of players)if(p.team!==null)count[p.team]++;
 if(count.some(n=>n>size))throw Error('팀 인원 초과');
 const random=players.filter(p=>p.team===null);
 // Randomize only open seats; explicit choices remain stable.
 for(let i=random.length-1;i>0;i--){let j=randomInt(i+1);[random[i],random[j]]=[random[j],random[i]]}
 let seats=[0,0];
 for(const p of random){let t=count[0]===size?1:count[1]===size?0:randomInt(2);p.team=t;count[t]++;}
 return players.map(p=>({id:p.team*3+seats[p.team]++,team:p.team,hero:p.hero,weapon:p.weapon,name:p.name,human:true,sessionId:p.sessionId}));
}
