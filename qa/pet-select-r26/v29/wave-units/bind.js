/* Load after cards.js. Logic for the existing timed electric shield remains in tick14. */
const waveEquipment=(()=>{
 const pics={},sfx=WaveAudio.make();
 function activate(){if(sound15)sfx.unlock(false,audio15)}
 for(const key of ['pointerup','keydown'])window.addEventListener(key,activate);
 window.addEventListener('click',ev=>{if(ev.target.id==='sound15btn'){if(sound15)sfx.unlock(true,audio15);else sfx.mute()}});
 
 for(const i of [1,5,7,19,20]){let im=pics[i]=new Image();im.src='wave-units/'+i+'.webp'}
 const oldProfile=basicProfile;
 basicProfile=function(...args){const a=oldProfile(...args);return enemyMode==='wave'?WavePassives.profile(a,level14):a};
 window.waveRange=cfg=>enemyMode==='wave'&&level14('common_12')?{...cfg,range:Math.round(cfg.range*(1+.08*level14('common_12')))}:cfg;
 const poisons=new Map();
 const sim=WaveUnits.create({
 place:v=>valid14(v.x,v.y,26),
 clear:(a,b)=>clearLine15(a.x,a.y,b.x,b.y,5),
 hit(d,n,col,o){if(hit16(d,n,col,o)&&o.poison)poisons.set(d,{t:o.poison,next:.5})},
 slash(){if(sound15)sfx.play('slash')},
 sound(k){if(sound15)sfx.play(k)},
 zone(u,d,k){const ink=k==='ink';zone(ctx16(u.id,ink?'#673591':'#ff8137'),d.x,d.y,ink?46:65+u.l*4,ink?1.2:2,.5,u.n*(ink?.2:.45),{slow:.6,slowFactor:.8})}
 });
 function spec(){
 const result=[];
 for(const [id,l] of Object.entries(levels14)){
 const a=card16.get(id);if(!a||!l||!compatible16(a))continue;
 const e=a.category==='evo',base=e?a.requires.find(x=>x.startsWith('core_')):id;
 if(id!=='qa_turret'&&!base?.startsWith('core_'))continue;
 let k=id==='qa_turret'?19:+base.slice(5);if(base==='core_19')k=21;
 result.push({id,l:e?5:l,k,e})
 }
 return result
 }
 function reset(){sim.reset();poisons.clear()}
 const prevTick=cardsTick16;
 cardsTick16=function(dt){
 prevTick(dt);
 if(enemyMode!=='wave'||enemyPause||pending14||exit14||enemyFailed||pause14||ended14)return;
 for(const [d,s] of poisons){s.t-=dt;s.next-=dt;if(!eligible(d)||!targs.includes(d)){poisons.delete(d);continue}if(s.next<=0){s.next+=.5;hit16(d,5,'#89ff60')}if(s.t<=0)poisons.delete(d)}
 sim.tick(dt,p,targs,spec());
 };
 const prevDraw=drawGun15;drawGun15=function(){prevDraw();if(enemyMode==='wave'&&!exit14&&!ended14)sim.draw(c,pics)};
 const prevReset=reset14;reset14=function(){reset();return prevReset()};
 const prevMove=transition14;transition14=function(){reset();return prevMove()};
 return {sim,spec,pulse(){if(sound15)sfx.play("pulse")}}
})();
