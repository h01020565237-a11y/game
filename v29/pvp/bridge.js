// Each frame owns one Wave runtime. Shared coordinates and damage go through the match.
(()=>{
 const G=parent.PvPGeometry,F=parent.field;
 let me;
 // Reuse one local sprite-sized buffer. Never tint the scene or the HUD.
 let mask,ctx,light=0
 window.paintPvPBody=pose=>{
  if(light<=0)return drawPose(pose)
  if(!mask){
   mask=document.createElement('canvas');mask.width=mask.height=384
   ctx=mask.getContext('2d')
  }
  ctx.clearRect(0,0,384,384)
  const scale=384/224
  ctx.save();ctx.scale(scale,scale)
  drawPose({...pose,x:112,y:167,scale:1},ctx)
  ctx.restore()
  ctx.save();ctx.globalCompositeOperation='source-atop'
  ctx.globalAlpha=Math.min(.93,light*1.65);ctx.fillStyle='#fffdf3';ctx.fillRect(0,0,384,384);ctx.restore()
  const z=pose.scale
  c.save();c.imageSmoothingEnabled=true
  c.drawImage(mask,pose.x-112*z,pose.y-167*z,224*z,224*z);c.restore()
 }
 const paintAlly=drawAlly15
 drawAlly15=function(m){
 const height=parent.walkHeight
 if(!height)return paintAlly(m)
 c.save();c.translate(0,height(me.x,me.y)-height(m.x,m.y))
 try{return paintAlly(m)}finally{c.restore()}
 }
 valid14=(x,y,r=16)=>Number.isFinite(x+y)&&!G.collides({x,y},r,F.solid||F.walls,F)
 move14=(o,x,y)=>Object.assign(o,G.move(o,x,y,16,F.solid||F.walls,F))
 clearLine15=(x,y,u,v)=>parent.clear({x,y},{x:u,y:v})
 enemyStep=enemyDeath=updateEnemyHUD=skillHUD=()=>{}
 tick14=dt=>{tickThrows15(dt);dash14=Math.max(0,dash14-dt);evade14=Math.max(0,evade14-dt)}
 const profile=basicProfile
 basicProfile=(w=weapon,actor=QAActor.active)=>{const a=profile(w,actor);return {...a,range:a.range*(tune.ranges?.[w]||1)}}
 window.waveRange=cfg=>({...cfg,range:cfg.range*(tune.ranges?.[weapon]||1)})
 
 const contactSkills=new Set(['돌진권','권폭풍','회전 베기','돌진 베기','태클','돌격','강습','로우킥','공중 회전','초승달','촉수 난무'])
 const rangedSkills=new Set(['충격권','검기 폭풍','빛의 구체','매혹탄','위압','지원 사격','먹물탄','촉수 포박','숨긴 표창','감아차기','필살 슈팅','열창','암흑탄','암흑 낙인','암흑 폭발','화염 분사','나베 폭발','교차 광선'])
 let recovery=0,awayX=0,awayY=0
 const contact=d=>!parent.canContact||parent.canContact(me,d)
 const waveStrike=strike
 strike=function(...args){
  parent.reveal(me)
  if(!me.melee)return waveStrike.apply(this,args)
  const all=targs
  try{targs=all.filter(contact);return waveStrike.apply(this,args)}
  finally{targs=all}
 }
 let petHit=false,source=''
 const hit=skillHit
 skillHit=function(d,num,a,o={}){
  if(contactSkills.has(a?.s?.name)&&!contact(d))return false
  const previous=source
  source=a?.s?.name||'스킬'
  petHit=!!(a?.pet16||a?.summon30)
  if(petHit)source='소환수'
  try{return hit(d,num,a,{...o,stun:(o.stun||0)*tune.stun,slow:(o.slow||0)*tune.slow,fear:(o.fear||0)*tune.fear})}finally{petHit=false;source=previous}
 }
 // Wave damage labels originate in the attacker's frame. Use actual HP lost.
 const pop=ClassicFX35.pop
 ClassicFX35.pop=function(d,value,aux){
  if(d?.pvpLoss!==undefined){
   value=d.pvpLoss;d.pvpLoss=0
   if(value<=0)return
   value=Math.max(1,Math.round(value))
  }
  return pop(d,value,aux)
 }
 const proxies=new WeakMap()
 function target(b){
  if(proxies.has(b))return proxies.get(b)
  const d={id:b.id,kind:'bully',phase:'idle',t:0,runT:0,whiteHP:b.max,holdHP:0,squash:0,squashLife:1,squashAmp:0,dir:0,angle:0}
  for(const k of ['x','y','vx','vy','stun','stop','flash','fear','charm','skillSlow','skillSlowFactor','bleed','bleedTick','vulnerable','bleedActor','hammerPush36'])Object.defineProperty(d,k,{get:()=>b[k]??0,set:v=>{if(b.crystal||b.neutral)return;
  if(k==='x'||k==='y'){Object.assign(b,G.move(b,k==='x'?v-b.x:0,k==='y'?v-b.y:0,16,F.solid||F.walls,F));return}b[k]=v;if(k==='bleedActor')b.bleeder=me}})
  Object.defineProperties(d,{max:{get:()=>b.max},dead:{get:()=>+!!b.dead,set:()=>{}},hp:{get:()=>b.hp,set:n=>{const old=b.hp;if(n<b.hp&&!b.dead&&parent.clear(me,b))parent.damage(me,b,(b.hp-n)*tune.damage*(petHit?tune.petDamage:1),source||'기본 공격');d.pvpLoss=Math.max(0,old-b.hp)}}})
  d.pvpLoss=0
  Object.defineProperty(d,'headOff',{get:()=> (b.neutral?b.def.size*2+32:151)+(parent.walkHeight?.(b.x,b.y)||0)-(parent.walkHeight?.(me.x,me.y)||0)})
  proxies.set(b,d);return d
 }
 window.unit={
  list:()=>Object.entries(QAActor.names).filter(([id])=>id!=='jichan').map(([id,name])=>({id,name:name.split(' (')[0],gear:[...equipmentRules[id].flatMap(f=>weaponFamily30[f]).filter(k=>canEquip(id,k)),'fist'].map(k=>[k,names[k]])})),
  async init(b){
   me=b;window.pvpWeapon=b.weapon;Object.assign(tune,b.tune)
   if(!await QAActor.change(b.hero))throw Error(b.name+' 모델 로드 실패')
   if(b.hero==='donggi'){await CartoonDonggi.ready;if(b.weapon!=='fist'&&!await QAActor.armDonggi())throw Error('동기 무기 모델 로드 실패')}
   await Promise.all([EnemyArt.ready,summonLoad])
   if(b.hero==='giseop'&&EnemyArt.status().loaded.length!==2)throw Error('지원 사격 원본 누락')
   this.reset()
   if(b.weapon!=='fist'||b.hero!=='donggi')QAActor.sprite(b.weapon==='fist'?'idle':b.weapon+'_idle',p.dir,0)
  },
  reset(){enemyMode='wave';SkillRework.reset();reset();targs=[];enemyReady=true;enemyPause=enemyFailed=pause14=false;last=1;setWeapon(me.weapon);playerHP=me.hp;Object.assign(p,{x:me.x,y:me.y,dir:me.team?6:2});aimX=me.team?-1:1;aimY=0;me.range=cfgFor().range;
  me.melee=basicProfile().mode==='melee';recovery=0;me.retreating=false
  tune.attack=me.tune.attack??1
  me.icons=currentSkillPresentation().map(v=>v?.icon);me.skills=activeSkills().map(s=>s.name);me.shake=me.zoom=0;me.pets=[];me.hidden=false},
  wake:()=>Sfx33.wake(),
  syncHealth(){playerHP=me.hp},
  receive(n,bonus=0){const v=skillDamageToPlayer(n*(1-tune.defense-bonus));playerHP=me.hp=Math.max(0,me.hp-v);return v},
  bleed:b=>skillHit(target(b),50,b.bleedActor),
  paint(flash=0){cam=parent.view;light=flash;c.save();try{draw20()}finally{light=0;c.restore()}},
  lastPose(flash){light=flash;try{window.paintPvPBody(currentPose())}finally{light=0}},
  tick(dt,targets,input,audible){
    sound15=audible;playerHP=me.hp;p.x=me.x;p.y=me.y
    targs=targets.map(target);if(!targs.includes(targetLock))targetLock=null
    joy14.x=input.x;joy14.y=input.y;auto=input.fire
    playerStun19=Math.max(me.stun,me.stop)
    recovery=Math.max(0,recovery-dt)
    if(input.dash)startDash15()
    if(input.skill>=0){
      const [x,y]=input.drag||[0,0],len=Math.hypot(x,y),meta=SkillRework.AIM[me.skills[input.skill]]
      if(meta&&meta[0]!=='self'&&len>14){
       const dx=x/len,dy=y/len,d=meta[1]*Math.max(.15,Math.min(1,len/80))
       SkillRework.aim({dx,dy,pt:meta[0]==='point'?{x:p.x+dx*d,y:p.y+dy*d}:null,auto:false})
      }
      if(castSkill(input.skill)){
       me.casts[input.skill]++;parent.reveal(me)
       if(rangedSkills.has(me.skills[input.skill])){
        const enemy=targets.find(t=>!t.master&&!t.neutral&&!t.crystal&&!t.dead)
        if(enemy){
         const dx=enemy.x-me.x,dy=enemy.y-me.y,len=Math.hypot(dx,dy)||1
         awayX=-dx/len;awayY=-dy/len;recovery=.65
        }
       }
      }
      SkillRework.aim(null)
    }
    // Scale only the retreat component. A sideways dodge retains its speed.
    const away=recovery>0?Math.max(0,joy14.x*awayX+joy14.y*awayY)/(Math.hypot(joy14.x,joy14.y)||1):0
    me.retreating=away>.01
    tune.speed=me.tune.speed*(me.speedFactor||1)*(me.skillSlow>0?me.skillSlowFactor:1)*(1-.40*away*away)
    step(dt)
    const q=G.move(me,p.x-me.x,p.y-me.y,16,F.solid||F.walls,F);Object.assign(p,q);Object.assign(me,q)
    me.hp=playerHP=me.dead?0:Math.max(0,Math.min(me.max,playerHP));me.hidden=!!buffs.stealth;me.cd=[...cooldowns,dash14];me.shake=shakeT>0?shakeAmp:0;me.zoom=zoomT>0?zoomAmp:0
    me.pets=allies.filter(m=>m.hp>0&&m.t>0&&!m.o.ghost&&m.role!=='healer')
    for(const m of me.pets)if(!m.master){m.side=1;if(!valid14(m.x,m.y)){m.x=p.x;m.y=p.y}Object.defineProperty(m,"master",{value:me});m.hp*=tune.petHP;m.max=m.hp;m.id=parent.nextId();m.vx=m.vy=0}
    me.bros=allies.filter(m=>m.o.bro).map(m=>m.bro.kind)
  }
 }
})()
