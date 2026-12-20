import {runPractice} from './public/practice.mjs';
import {randomInt,randomBytes} from 'node:crypto';
import {HEROES,SPEED,ITEM,dist,clear,canMove,spots,nearSpot,spotById,gates,safeGates,itemPoints,seekerSpawn,runnerSpawns,VISION,missionPoints,exitPoint,nearMission} from './public/world.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), time=()=>Date.now(), token=()=>randomBytes(24).toString('hex');
const choices=Object.keys(ITEM), angle=(a,b)=>(Math.round(Math.atan2(b.z-a.z,b.x-a.x)/(Math.PI/4))+8)%8;
export class Match{
 constructor(code,clock=time){this.code=code;this.now=clock;this.players=new Map();this.phase='lobby';this.round=0;this.previousSeeker=null;this.lastActive=this.now();this.doors=new Map();this.blockedUntil=new Map();this.pickups=[];this.noises=[];this.practice=false;this.missions=[];this.exitOpen=false}
 add(name,hero,ws){if(this.phase!=='lobby'||this.players.size>=8)throw Error('입장할 수 없는 방입니다.');const p={id:randomBytes(8).toString('hex'),token:token(),name:String(name||'학생').trim().slice(0,16)||'학생',hero:Object.hasOwn(HEROES,hero)?hero:'donggi',ws,connected:true,ready:false};this.players.set(p.id,p);this.lastActive=this.now();return p}
 startPractice(p,role){this.practice=true;this.practiceRole=role==='seeker'?'seeker':'runner';p.ready=true;for(const [name,hero] of [['현곤 AI','hyeongon'],['은숙 AI','eunsuk'],['기섭 AI','giseop']]){const b=this.add(name,hero,null);b.bot=true;b.ready=true}return this.start()}
 resume(key,ws){const p=[...this.players.values()].find(p=>p.token===key);if(!p||!p.connected&&this.now()-p.disconnectedAt>60000)throw Error('재접속 시간이 만료되었습니다.');const previous=p.ws;p.ws=ws;p.connected=true;p.disconnectedAt=0;p.input={};p.lastInput=0;if(previous&&previous!==ws)previous.close(4001,'resumed');return p}
 leave(p,ws){if(p.ws!==ws)return;p.connected=false;p.ws=null;p.disconnectedAt=this.now();p.input={};if(this.phase==='lobby')p.ready=false}
 quit(p){p.connected=false;p.ws=null;p.disconnectedAt=this.now()-61000;p.input={};if(this.phase==='lobby'||this.phase==='ended')this.players.delete(p.id);else if(p.role==='seeker')this.finish('cancelled');else{p.status='caught';p.hidden=null}}
 get blocked(){const t=this.now();return gates.filter(g=>(this.blockedUntil.get(g.id)||0)>t)}
 get host(){return [...this.players.values()].find(p=>p.connected)?.id}
 ready(p,v){if(this.phase!=='lobby')return;if(Object.hasOwn(HEROES,v.hero))p.hero=v.hero;p.ready=v.ready===true}
 start(){const ps=[...this.players.values()];if(this.phase!=='lobby'||ps.length<3||ps.length>8||!ps.every(p=>p.ready&&p.connected))return false;
 const weights=ps.map(p=>p.id===this.previousSeeker?1:6),total=weights.reduce((a,b)=>a+b,0);let roll=randomInt(total),idx=0;while(roll>=weights[idx])roll-=weights[idx++];const seeker=this.practice? (this.practiceRole==='seeker'?ps.find(p=>!p.bot):ps.find(p=>p.bot)):ps[idx];this.previousSeeker=seeker.id;this.round++;
 this.doors.clear();this.blockedUntil.clear();this.pickups=[];this.noises=[];this.winner=null;this.exitOpen=false;this.missions=missionPoints.map((m,i)=>({...m,id:'M'+i,done:false,order:Array.from({length:4},()=>randomInt(4))}));for(let i=this.missions.length-1;i>0;i--){const j=randomInt(i+1);[this.missions[i],this.missions[j]]=[this.missions[j],this.missions[i]]}this.missions.length=5;let i=0;
 for(const p of ps)Object.assign(p,p===seeker?seekerSpawn:runnerSpawns[i++],{role:p===seeker?'seeker':'runner',status:'active',hidden:null,ready:false,vx:0,vz:0,facing:0,input:{},lastInput:0,lastAction:0,lockUntil:0,boostUntil:0,breathUntil:0,blindUntil:0,cool:{},items:{shoes:0,chalk:0,decoy:0,breath:0},notice:'',noticeUntil:0,lastSound:0,spectateId:null,detect:null,visionUntil:0,berryUntil:0,trail:[],challenge:null});
 this.phase='hide';this.startAt=this.now()+20000;this.endAt=this.startAt+360000;this.nextDrop=this.startAt+8000;for(let j=0;j<14;j++)this.spawn();return true}
 reset(p){if(p.id!==this.host||this.phase!=='ended')return false;for(const [id,q] of this.players){if(!q.connected||q.bot){this.players.delete(id);continue}Object.assign(q,{role:null,status:null,ready:false,hidden:null,items:null})}this.phase='lobby';this.practice=false;this.doors.clear();this.pickups=[];this.blockedUntil.clear();return true}
 spawn(){if(this.pickups.length>=24)return;let at;for(let k=0;k<30;k++){at=itemPoints[randomInt(itemPoints.length)];if(this.pickups.every(it=>dist(it,at)>2)&&[...this.players.values()].every(p=>!Number.isFinite(p.x)||dist(p,at)>1.3))break;at=null}if(at)this.pickups.push({...at,id:randomBytes(4).toString('hex'),kind:choices[randomInt(choices.length)]})}
 tell(p,s){p.notice=s;p.noticeUntil=this.now()+2100}
 input(p,v){if(p.status!=='active'||!p.connected)return;const x=Number.isFinite(v.x)?clamp(v.x,-1,1):0,z=Number.isFinite(v.z)?clamp(v.z,-1,1):0,n=Math.max(1,Math.hypot(x,z));p.input={x:x/n,z:z/n};p.lastInput=this.now()}
 sound(p,kind,at=p,r=3.4){this.noises.push({id:randomBytes(4).toString('hex'),owner:p.id,kind,x:at.x,z:at.z,r,until:this.now()+1100})}
 door(s,p,kind){const t=this.now(),ms=s.door?760:280;this.doors.set(s.id,{id:s.id,kind,owner:p.id,start:t,checkAt:t+ms*.45,until:t+ms});p.lockUntil=t+ms;p.vx=p.vz=0}
 capture(p,by){if(p.status!=='active'||p.role!=='runner')return;p.status='caught';p.hidden=null;p.vx=p.vz=0;p.input={};this.tell(by,p.name+' 검거!')}
 action(p,a,item){const t=this.now(),runner=p.role==='runner';if(a==='spectate'&&p.status==='caught'){const q=this.players.get(item);if(q?.role==='runner'&&q.status==='active')p.spectateId=q.id;return}if(!['hide','playing'].includes(this.phase)||p.status!=='active'||!p.connected||(!runner&&this.phase==='hide')||p.lockUntil>t||t-p.lastAction<180)return;p.lastAction=t;
 const blocked=this.blocked;
 if(a==='mission'&&runner&&!p.hidden&&this.phase==='playing'){
   if(this.exitOpen&&dist(p,exitPoint)<1.8&&clear(p,exitPoint,blocked)){p.status='escaped';p.input={};this.tell(p,'탈출 성공!');return}
   const task=nearMission(p,this.missions,blocked);if(task){p.challenge={id:task.id,index:0};this.tell(p,task.name);return}return
  }
 if(a==='interact'){
  if(p.hidden){const s=spotById(p.hidden);if(!s||this.doors.has(s.id)||!canMove(s.front.x,s.front.z,blocked)){this.tell(p,'잠시 후 나올 수 있습니다.');return}this.door(s,p,'exit');return}
  if(!runner){const q=[...this.players.values()].filter(q=>q.role==='runner'&&q.status==='active'&&!q.hidden&&dist(p,q)<=1.6&&clear(p,q,blocked)).sort((a,b)=>dist(p,a)-dist(p,b))[0];if(q){this.capture(q,p);return}}
  const s=nearSpot(p,blocked);if(s){if(this.doors.has(s.id)){this.tell(p,'상호작용 중');return}if(runner&&[...this.players.values()].some(q=>q.hidden===s.id)){this.tell(p,'지금 사용할 수 없는 장소');return}this.door(s,p,runner?'hide':'search');return}this.tell(p,runner?'숨을 장소에 가까이 가세요.':'수색하거나 검거할 대상이 없습니다.');return
 }
 if(runner&&a==='missionCancel'){p.challenge=null;return}
 if(runner&&a==='missionStep'&&p.challenge&&this.phase==='playing'){const task=this.missions.find(m=>m.id===p.challenge.id);if(!task||task.done||p.hidden||dist(p,task)>1.8||!clear(p,task,blocked)){p.challenge=null;return}if(item!==task.order[p.challenge.index]){p.challenge.index=0;this.tell(p,'순서가 틀렸습니다. 다시 시도하세요.');return}p.challenge.index++;if(p.challenge.index===task.order.length){task.done=true;p.challenge=null;this.exitOpen=this.missions.every(m=>m.done);for(const q of this.players.values())if(q.role==='runner')this.tell(q,this.exitOpen?'출구 개방! 정문으로 이동하세요.':task.name+' 완료!')}return}
 if(runner&&a==='use'&&Object.hasOwn(ITEM,item)&&p.items[item]>0){
  if(p.hidden&&item!=='breath'){this.tell(p,'은신 상태에서 사용할 수 없습니다.');return}p.items[item]--;
  if(item==='shoes')p.boostUntil=t+5000;
  if(item==='breath')p.breathUntil=t+12000;
  const seeker=[...this.players.values()].find(q=>q.role==='seeker'&&q.status==='active');
  if(item==='chalk'&&seeker&&dist(p,seeker)<5.5&&clear(p,seeker,blocked)){seeker.blindUntil=t+4000;this.tell(seeker,'분필 가루로 시야 제한!')}
  if(item==='decoy'){const valid=itemPoints.filter(q=>dist(p,q)>4&&dist(p,q)<10&&(!seeker||dist(seeker,q)<8));if(valid.length){const at=valid[randomInt(valid.length)];this.sound(p,'발소리',at,7);this.noises.at(-1).until=t+4000}}
  this.tell(p,ITEM[item].name+' 사용');return
 }
 if(runner||p.hidden)return;
 if(a==='vision'&&!(p.cool.vision>t)){p.visionUntil=t+3000;p.cool.vision=t+40000;this.tell(p,'투시 활성화');return}
 if(a==='berry'&&!(p.cool.berry>t)){p.berryUntil=t+10000;p.cool.berry=t+35000;this.tell(p,'베리 추적 시작');return}
 if(a==='boost'&&!(p.cool.boost>t)){p.boostUntil=t+2200;p.cool.boost=t+9000;return}
 if(a==='detect'&&!(p.cool.detect>t)){p.cool.detect=t+26000;const q=[...this.players.values()].filter(q=>q.role==='runner'&&q.status==='active'&&dist(p,q)<9.5).sort((a,b)=>dist(p,a)-dist(p,b))[0];p.detect=q?{dir:angle(p,q),until:t+2600}:null;this.tell(p,q?'근처에서 기척이 느껴집니다.':'주변에 기척이 없습니다.');return}
 if(a==='gate'&&!(p.cool.gate>t)){if(!Array.isArray(item)||item.length<1||item.length>2||new Set(item).size!==item.length||!safeGates(item,blocked.map(g=>g.id))){this.tell(p,'탈출 경로를 남기고 최대 두 곳을 선택하세요.');return}const chosen=item.map(id=>gates.find(g=>g.id===id));if(chosen.some(g=>!g||blocked.includes(g)||[...this.players.values()].some(q=>q.status==='active'&&!q.hidden&&q.x>g.x-.7&&q.x<g.x+g.w+.7&&q.z>g.z-.7&&q.z<g.z+g.h+.7))){this.tell(p,'사람이 있거나 사용할 수 없는 통로입니다.');return}for(const g of chosen)this.blockedUntil.set(g.id,t+12000);p.cool.gate=t+30000;this.tell(p,'출입구 봉쇄');return}
 }
 finish(winner){this.phase='ended';this.winner=winner;this.endedAt=this.now();for(const p of this.players.values()){p.vx=p.vz=0;p.input={}}}
 tick(dt){const t=this.now();this.lastActive=[...this.players.values()].some(p=>p.connected&&!p.bot)?t:this.lastActive;
 for(const [id,p] of this.players)if(!p.connected&&t-p.disconnectedAt>60000){if(this.phase==='lobby'||this.phase==='ended')this.players.delete(id);else if(p.status==='active'){if(p.role==='seeker')this.finish('cancelled');else{p.status='caught';p.hidden=null}}}
 if(this.phase==='hide'&&t>=this.startAt)this.phase='playing';if(!['hide','playing'].includes(this.phase))return;
 runPractice(this,t);const blocked=this.blocked;this.noises=this.noises.filter(n=>n.until>t);if(this.phase==='playing'&&t>=this.nextDrop){this.spawn();this.nextDrop=t+13000}
 for(const [id,e] of this.doors){const s=spotById(id),p=this.players.get(e.owner);
  if(e.checkAt&&t>=e.checkAt){e.checkAt=0;if(p?.status==='active'&&p.connected&&s){
   if(e.kind==='hide'&&!p.hidden&&![...this.players.values()].some(q=>q.hidden===id)){p.hidden=id;p.x=s.x;p.z=s.z;p.hiddenAt=t;this.tell(p,'은신 중')}
   else if(e.kind==='exit'&&p.hidden===id&&canMove(s.front.x,s.front.z,blocked)){p.hidden=null;Object.assign(p,s.front);this.tell(p,'은신 해제')}
   else if(e.kind==='search'){const q=[...this.players.values()].find(q=>q.hidden===id&&q.status==='active');if(q)this.capture(q,p);else this.tell(p,'비어 있습니다.')}
  }}
  if(t>=e.until)this.doors.delete(id);
 }
 for(const p of this.players.values()){p.vx=p.vz=0;if(p.status!=='active'||!p.connected)continue;if(p.challenge){const task=this.missions.find(m=>m.id===p.challenge.id);if(!task||task.done||dist(p,task)>1.8||Math.hypot(p.input.x||0,p.input.z||0)>.15)p.challenge=null}if(p.hidden){if(t>p.breathUntil&&t-p.hiddenAt>8000&&t-p.lastSound>4000){this.sound(p,'호흡',spotById(p.hidden).peek,2.3);p.lastSound=t}continue}
  if((p.role==='seeker'&&this.phase==='hide')||p.lockUntil>t)continue;
  const input=t-p.lastInput<350?p.input:{},x=input.x||0,z=input.z||0,sp=SPEED[p.role]*(p.boostUntil>t?SPEED.boost:1),ox=p.x,oz=p.z;
  // Substeps avoid crossing thin shutters at the maximum accepted tick.
  const n=Math.max(1,Math.ceil(sp*dt/.13));for(let j=0;j<n;j++){const nx=p.x+x*sp*dt/n,nz=p.z+z*sp*dt/n;if(canMove(nx,p.z,blocked))p.x=nx;if(canMove(p.x,nz,blocked))p.z=nz}
  p.vx=(p.x-ox)/Math.max(.001,dt);p.vz=(p.z-oz)/Math.max(.001,dt);if(Math.hypot(p.vx,p.vz)>.1){p.facing=Math.atan2(p.vz,p.vx);if(t-p.lastSound>(p.boostUntil>t?350:480)){this.sound(p,p.role==='seeker'?'방울':'발소리',p,p.role==='seeker'?10:p.boostUntil>t?4.8:3.1);p.lastSound=t}}
  if(p.role==='runner'){if(!p.trail.length||t-p.trail.at(-1).t>800){p.trail.push({x:p.x,z:p.z,t});if(p.trail.length>16)p.trail.shift()}const i=this.pickups.findIndex(it=>dist(p,it)<.78&&clear(p,it,blocked)&&p.items[it.kind]<2);if(i>=0){const [it]=this.pickups.splice(i,1);p.items[it.kind]++;this.tell(p,ITEM[it.kind].name+' 획득')}}
 }
 const runners=[...this.players.values()].filter(p=>p.role==='runner');if(this.phase==='playing'&&(runners.every(p=>p.status!=='active')||t>=this.endAt))this.finish(runners.some(p=>p.status==='escaped')?'runner':'seeker')
 }
 view(p){const t=this.now(),ps=[...this.players.values()],roster=ps.map(q=>({id:q.id,name:q.name,hero:q.hero,ready:q.ready,connected:q.connected,role:q.role,status:q.status}));
 const base={practice:this.practice,type:'state',serverTime:t,code:this.code,phase:this.phase,round:this.round,id:p.id,host:this.host,roster};if(this.phase==='lobby')return base;
 const target=['caught','escaped'].includes(p.status)?(ps.find(q=>q.id===p.spectateId&&q.status==='active'&&q.role==='runner')||ps.find(q=>q.status==='active'&&q.role==='runner')):p;
 const s=target?.hidden&&spotById(target.hidden),viewpoint=s?s.peek:target||p,blocked=this.blocked,visRange=target?.blindUntil>t?3.5:VISION;
 const visibleTo=q=>dist(viewpoint,q)<visRange&&clear(viewpoint,q,blocked);
 const pose=q=>({id:q.id,name:q.name,hero:q.hero,role:q.role,x:Math.round(q.x*100)/100,z:Math.round(q.z*100)/100,vx:Math.round(q.vx*100)/100,vz:Math.round(q.vz*100)/100,facing:Math.round(q.facing*100)/100,boost:q.boostUntil>t});
 const visible=target?ps.filter(q=>q!==p&&q!==target&&q.status==='active'&&!q.hidden&&!(this.phase==='hide'&&q.role==='runner'&&target.role==='seeker')&&visibleTo(q)).map(pose):[];
 const reveal=p.role==='seeker'&&p.visionUntil>t?ps.filter(q=>q.role==='runner'&&q.status==='active'&&!q.hidden&&dist(p,q)<20&&!visible.some(v=>v.id===q.id)).map(q=>({...pose(q),revealed:true})):[];
 const berry=p.role==='seeker'&&p.berryUntil>t?ps.filter(q=>q.role==='runner'&&q.status==='active').flatMap(q=>q.trail.filter(a=>t-a.t>=2800&&t-a.t<7500&&dist(p,a)<18)).sort((a,b)=>dist(p,a)-dist(p,b)).slice(0,8).map(({x,z})=>({x,z})):[];
 const task=p.challenge&&this.missions.find(m=>m.id===p.challenge.id&&!m.done);
 const own={...pose(p),status:p.status,role:p.role,hidden:p.hidden,items:p.items,cool:p.cool,lockUntil:p.lockUntil,boostUntil:p.boostUntil,breathUntil:p.breathUntil,blindUntil:p.blindUntil,notice:p.noticeUntil>t?p.notice:'',detect:p.detect?.until>t?p.detect:null,visionUntil:0,berryUntil:0,trail:[],challenge:null};
 const watched=target&&target!==p?{...pose(target),hidden:target.hidden,blindUntil:target.blindUntil}:null;
 const doors=[...this.doors.values()].filter(e=>e.owner===p.id||target&&!(this.phase==='hide'&&target.role==='seeker')&&visibleTo(spotById(e.id).peek)).map(({id,start,until})=>({id,start,until}));
 const sounds=target&&p.status==='active'&&this.phase==='playing'?this.noises.filter(n=>n.owner!==p.id&&(n.kind!=='호흡'||p.role==='seeker')&&dist(viewpoint,n)<n.r&&(n.kind==='방울'||clear(viewpoint,n,blocked))).map(n=>({id:n.id,kind:n.kind,dir:n.kind==='호흡'?null:angle(viewpoint,n),gain:Math.max(1,Math.min(3,Math.ceil((1-dist(viewpoint,n)/n.r)*3)))})):[];
 return {...base,self:own,watched,remaining:Math.max(0,Math.ceil(((this.phase==='hide'?this.startAt:this.endAt)-t)/1000)),winner:this.winner,visible:[...visible,...reveal],berry,exitOpen:this.exitOpen,missions:this.missions.map(({order,...m})=>m),challenge:task?{id:task.id,name:task.name,kind:task.kind,order:task.order,index:p.challenge.index}:null,doors,sounds,visRange,pickups:this.pickups.filter(it=>target&&target.role==='runner'&&visibleTo(it)),gates:blocked.map(g=>g.id)}
 }
}

