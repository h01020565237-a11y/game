import {randomInt,randomBytes} from 'node:crypto';
import {MAP,HEROES,pos,exit,jail,lockers,lockerFront,lockerPeek,nearbyLocker,crates,gates,dist,clear,canMove,seekerSpawn,runnerSpawns,SPEED} from './public/world.mjs';
export const recipes={scan:2,smoke:2,decoy:1,light:1,key:4};
const now=()=>Date.now(), near=(p,arr,r=2.1)=>arr.filter(q=>dist(p,q)<=r).sort((a,b)=>dist(p,a)-dist(p,b))[0];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class Match{
 constructor(code){this.code=code;this.players=new Map;this.phase='lobby';this.boxes=crates.map(c=>({...c,hp:2}));this.gates=gates.map(g=>({...g,until:0}));this.smokes=[];this.noises=[];this.lockerEvents=new Map;}
 add(name,hero,ws){if(this.phase!=='lobby'||this.players.size>=5)throw Error('입장 불가');let p={id:randomBytes(6).toString('hex'),name:String(name||'학생').slice(0,16),hero:HEROES[hero]?hero:'donggi',ws,ready:false};this.players.set(p.id,p);return p}
 get blocked(){return this.gates.filter(g=>g.until>now())}
 start(){const ps=[...this.players.values()];if(this.phase!=='lobby'||ps.length<2||!ps.every(p=>p.ready))return false;const seeker=ps[randomInt(ps.length)];let i=0;for(const p of ps){Object.assign(p,p===seeker?seekerSpawn:runnerSpawns[i++],{role:p===seeker?'seeker':'runner',status:'active',yaw:p===seeker?-Math.PI/2:0,moveYaw:p===seeker?-Math.PI/2:0,vx:0,vz:0,input:{},lastInput:0,hidden:null,breath:0,stamina:100,materials:0,items:{scan:0,smoke:0,decoy:0,light:0,key:0},cool:{},notice:'',lightUntil:0,scanUntil:0,lockUntil:0,boostUntil:0,gateUntil:0,smokeUntil:0,decoyUntil:0,fx:null});}this.phase='hide';this.startAt=now()+15000;this.endAt=this.startAt+300000;return true}
 door(l,kind,p){p.fx=null;const t=now();const event={id:l.id,kind,start:t,until:t+950,owner:p.id,checkAt:t+340};this.lockerEvents.set(l.id,event);return event}
 effect(p,kind,duration=650){p.fx={kind,start:now(),until:now()+duration}}
 tell(p,s){p.notice=s;p.noticeUntil=now()+2500}
 sound(p,kind,r=18,at=p){this.noises.push({x:at.x,z:at.z,kind,owner:p.id,r,until:now()+1000})}
 input(p,v){if(!v||typeof v!=='object'||p.status!=='active')return;const num=k=>Number.isFinite(v[k])?v[k]:0;p.input={x:clamp(num('x'),-1,1),z:clamp(num('z'),-1,1),yaw:clamp(num('yaw'),-10000,10000),run:v.run===true,hold:v.hold===true};p.lastInput=now()}
 action(p,a,item){const t=now();if(!['hide','playing'].includes(this.phase)||p.status!=='active'||(p.role==='seeker'&&this.phase==='hide')||p.lockUntil>t)return;if(t-(p.lastAction||0)<250)return;p.lastAction=t;const runner=p.role==='runner', other=[...this.players.values()].filter(q=>q!==p),los=q=>clear(p,q,this.blocked);
 if(a==='boost'&&!p.hidden&&!(p.cool.boost>t)&&!(p.role==='seeker'&&p.scanUntil>t)){p.boostUntil=t+2000;p.cool.boost=t+7000;this.effect(p,'boost',400);return}
 if(p.hidden){if(a==='interact'){const l=lockers.find(l=>l.id===p.hidden);const f=l&&lockerFront(l);if(f&&canMove(f.x,f.z,this.blocked)){if(this.lockerEvents.get(l.id)?.until>t){this.tell(p,'문이 움직이는 중');return}this.door(l,'exit',p);p.lockUntil=t+950;this.tell(p,'캐비넷 나가는 중')}else this.tell(p,'출구가 막혔습니다')}return}
 if(a==='interact'){
  if(runner){const l=nearbyLocker(p,this.blocked);if(l){if(this.lockerEvents.get(l.id)?.until>t){this.tell(p,'문이 움직이는 중');return}if(other.some(q=>q.hidden===l.id)){this.tell(p,'사용할 수 없는 캐비넷');return}this.door(l,'hide',p);p.lockUntil=t+950;this.tell(p,'캐비넷 진입 중');return}
   if(dist(p,jail)<2.5&&los(jail)){const q=other.find(q=>q.status==='caught');if(q){Object.assign(q,{status:'active',...jail,lockUntil:t+800,immuneUntil:t+3000});this.tell(p,'아군 구출!');return}}
   if(dist(p,exit)<2.5&&los(exit)){if(!p.items.key){this.tell(p,'비상구 카드 필요 · 제작 메뉴에서 만들기');return}p.items.key--;p.status='escaped';this.tell(p,'탈출 성공');return}
   const b=near(p,this.boxes.filter(b=>b.hp>0));if(b&&los(b)){this.effect(p,'attack');b.hp--;this.sound(p,'상자',25);if(!b.hp){p.materials+=2;this.tell(p,'제작 재료 +2')}return}
  }else{const l=nearbyLocker(p,this.blocked);if(l){if(this.lockerEvents.get(l.id)?.until>t){this.tell(p,'문이 움직이는 중');return}this.door(l,'search',p);p.lockUntil=t+950;this.tell(p,'캐비넷 수색 중');return}
   this.effect(p,'attack');const q=near(p,other.filter(q=>q.role==='runner'&&q.status==='active'&&!q.hidden&&!(q.immuneUntil>t)&&los(q)),2);if(q)this.capture(q,p);else this.tell(p,'검거 거리 밖')
  }
 }
 if(runner&&a==='craft'&&Object.hasOwn(recipes,item)&&p.materials>=recipes[item]){p.materials-=recipes[item];p.items[item]++;this.tell(p,'제작 완료');return}
 if(runner&&a==='use'&&Object.hasOwn(recipes,item)&&p.items[item]>0&&item!=='key'){
 p.items[item]--;this.effect(p,item);if(item==='scan')p.scanUntil=t+3000;if(item==='light')p.lightUntil=t+25000;if(item==='smoke'){p.smokeUntil=t+7000;this.smokes.push({x:p.x,z:p.z,until:p.smokeUntil})}if(item==='decoy'){p.decoyUntil=t+1000;const dx=Math.sin(p.yaw)*-6,dz=Math.cos(p.yaw)*-6;let at={x:p.x+dx,z:p.z+dz};if(!los(at))at=p;this.sound(p,'미끼',25,at)}this.tell(p,'아이템 사용');return}
 if(!runner&&a==='scan'&&!(p.cool.scan>t)){p.cool.scan=t+25000;p.scanUntil=t+3000;this.effect(p,'scan');return}
 if(!runner&&a==='gate'&&!(p.cool.gate>t)){
  if(!Array.isArray(item)||item.length<1||item.length>2||new Set(item).size!==item.length||item.some(id=>typeof id!=='string')){this.tell(p,'미니맵에서 통로 1~2개를 선택하세요');return}
  const selected=item.map(id=>this.gates.find(g=>g.id===id));if(selected.some(g=>!g||g.until>t)){this.tell(p,'선택한 통로를 봉쇄할 수 없습니다');return}
  if(selected.some(g=>[...this.players.values()].some(q=>q.status==='active'&&Math.abs(q.x-g.x)<2.35&&Math.abs(q.z-g.z)<.6))){this.tell(p,'플레이어가 있는 통로는 봉쇄할 수 없습니다');return}
  for(const g of selected)g.until=t+7000;p.gateUntil=t+7000;p.cool.gate=t+30000;this.effect(p,'gate');this.tell(p,'통로 '+selected.length+'개 봉쇄');return
 }
 }
 capture(q,p){q.status='caught';q.hidden=null;q.vx=q.vz=0;Object.assign(q,jail);this.tell(p,q.name+' 검거')}
 tick(dt){const t=now();if(this.phase==='hide'&&t>=this.startAt)this.phase='playing';if(!['hide','playing'].includes(this.phase))return;this.smokes=this.smokes.filter(s=>s.until>t);this.noises=this.noises.filter(n=>n.until>t);
 for(const [id,e] of this.lockerEvents){
  if(e.checkAt&&e.checkAt<=t){e.checkAt=0;const owner=this.players.get(e.owner),l=lockers.find(l=>l.id===id);
   if(owner?.status==='active'&&l){
    if(e.kind==='search'&&owner.role==='seeker'){const q=[...this.players.values()].find(q=>q.hidden===id&&q.status==='active');if(q)this.capture(q,owner);else{owner.lockUntil=Math.max(owner.lockUntil,t+750);this.tell(owner,'빈 캐비넷')}}
    else if(e.kind==='hide'&&!owner.hidden&&!([...this.players.values()].some(q=>q!==owner&&q.hidden===id))){Object.assign(owner,{x:l.x,z:l.z,hidden:id,breath:0,vx:0,vz:0});this.tell(owner,'은신 중 · 호흡 조절')}
    else if(e.kind==='exit'&&owner.hidden===id){const f=lockerFront(l);if(canMove(f.x,f.z,this.blocked)){Object.assign(owner,f,{hidden:null,vx:0,vz:0});this.tell(owner,'은신 해제')}else this.tell(owner,'출구가 막혔습니다')}
   }
  }
  if(e.until<=t)this.lockerEvents.delete(id)
 }

 for(const p of this.players.values()){p.vx=p.vz=0;if(p.status!=='active')continue;const v=t-p.lastInput<350?p.input:{};if(Number.isFinite(v.yaw))p.yaw=v.yaw;const held=v.hold&&p.stamina>0;if(p.hidden){p.breath=clamp(p.breath+dt*(held?-9:4),0,100);p.stamina=clamp(p.stamina+dt*(held?-18:8),0,100);if(p.breath>=75&&t-(p.lastNoise||0)>3000){const l=lockers.find(l=>l.id===p.hidden);if(l)this.sound(p,'호흡',2.5,lockerPeek(l));p.lastNoise=t}}else if(!(p.role==='seeker'&&this.phase==='hide')&&p.lockUntil<=t){let x=v.x||0,z=v.z||0,n=Math.hypot(x,z);if(n>1){x/=n;z/=n}const run=p.boostUntil>t&&!(p.role==='seeker'&&p.scanUntil>t);p.stamina=clamp(p.stamina+dt*(run&&n>.1?-22:12),0,100);const speed=SPEED[p.role]*(run?SPEED.boost:1);const ox=p.x,oz=p.z,nx=p.x+x*speed*dt,nz=p.z+z*speed*dt;if(canMove(nx,p.z,this.blocked))p.x=nx;if(canMove(p.x,nz,this.blocked))p.z=nz;p.vx=(p.x-ox)/Math.max(.001,dt);p.vz=(p.z-oz)/Math.max(.001,dt);if(Math.hypot(p.vx,p.vz)>.1)p.moveYaw=Math.atan2(-p.vx,-p.vz);if(Math.hypot(p.vx,p.vz)>.1&&t-(p.lastNoise||0)>(run?350:650)){this.sound(p,'발자국',run?13:6);p.lastNoise=t}}
 }
 const runners=[...this.players.values()].filter(p=>p.role==='runner');if(this.phase==='playing'&&(t>=this.endAt||runners.every(p=>p.status!=='active'))){this.phase='ended';this.winner=runners.some(p=>p.status==='escaped'||p.status==='active')?'runner':'seeker';this.endedAt=t}
 }
 view(p){const t=now(),ps=[...this.players.values()],row=q=>({id:q.id,name:q.name,hero:q.hero,role:q.role,status:q.status});if(this.phase==='lobby')return {type:'state',phase:this.phase,code:this.code,id:p.id,roster:ps.map(q=>({...row(q),ready:q.ready})),host:ps[0].id};
 const smoke=q=>this.smokes.some(s=>dist(q,s)<3.5);
 const pose=q=>({...row(q),x:q.x,z:q.z,yaw:q.yaw,moveYaw:q.moveYaw,vx:q.vx,vz:q.vz,fx:q.fx?.until>t?q.fx:null,boostUntil:q.boostUntil});
 const hiddenLocker=p.hidden&&lockers.find(l=>l.id===p.hidden);const viewpoint=hiddenLocker?lockerPeek(hiddenLocker):p;
 const visible=ps.filter(q=>q!==p&&p.status==='active'&&q.status==='active'&&!q.hidden&&dist(viewpoint,q)<(p.lightUntil>t?25:16)&&clear(viewpoint,q,this.blocked)&&!smoke(q)&&!smoke(p)).map(pose);
 const scan=p.status==='active'&&p.scanUntil>t?ps.filter(q=>q!==p&&q.status==='active'&&q.role!==p.role).map(pose):[];
 const sounds=this.noises.filter(n=>n.owner!==p.id&&dist(viewpoint,n)<=n.r&&(n.kind!=='호흡'||(p.role==='seeker'&&clear(viewpoint,n,this.blocked)))).map(n=>({kind:n.kind,angle:n.kind==='호흡'?null:Math.atan2(n.x-p.x,n.z-p.z),strength:1-dist(viewpoint,n)/n.r}));
 const doors=[...this.lockerEvents.values()].filter(e=>{const l=lockers.find(l=>l.id===e.id);return e.owner===p.id||p.hidden===e.id||(p.status==='active'&&dist(viewpoint,l)<16&&clear(viewpoint,lockerPeek(l),this.blocked))}).map(({id,start,until})=>({id,start,until}));

 return {type:'state',serverTime:t,phase:this.phase,code:this.code,remaining:Math.max(0,Math.ceil(((this.phase==='hide'?this.startAt:this.endAt)-t)/1000)),winner:this.winner,roster:ps.map(row),self:{...row(p),x:p.x,z:p.z,yaw:p.yaw,moveYaw:p.moveYaw,vx:p.vx,vz:p.vz,hidden:p.hidden,breath:p.breath,stamina:p.stamina,materials:p.materials,items:p.items,cool:p.cool,boostUntil:p.boostUntil,scanUntil:p.scanUntil,gateUntil:p.gateUntil,lightUntil:p.lightUntil,smokeUntil:p.smokeUntil,decoyUntil:p.decoyUntil,fx:p.fx?.until>t?p.fx:null,lockUntil:p.lockUntil,light:p.lightUntil>t,notice:p.noticeUntil>t?p.notice:'',scan: p.scanUntil>t},visible,scan,sounds,doors,boxes:this.boxes.map(b=>({id:b.id,hp:b.hp})),gates:this.blocked.map(g=>g.id),smokes:this.smokes.filter(s=>dist(viewpoint,s)<16&&clear(viewpoint,s,this.blocked)).map(s=>({x:s.x,z:s.z}))}
 }
}

