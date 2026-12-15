// QA: non-recursive weapon effects. Derived from actual basic hit damage, respects boss shield and no hard CC on bosses.
(()=>{'use strict';
const colors={quake:'#b7a075',burn:'#ef6a30',bleed:'#b93450',poison:'#83b94c',blast:'#ffac55',chain:'#7faaff',extra:'#eacbff',control:'#ae956b',freeze:'#8ce4ff',curse:'#b273e7',drain:'#6ad1a0'};
let clock=0,next=0;const dots=new Map();
const boss=d=>immune19(d)||raid16?.d===d;
function extra(d,n,key){if(!eligible(d)||enemyPause||enemyFailed)return;let amount=Math.max(1,Math.round(n));if(raid16?.d===d&&raid16.shield>0){const absorbed=Math.min(raid16.shield,amount);raid16.shield-=absorbed;amount-=absorbed;}amount=Math.min(d.hp,amount);if(amount<=0)return;d.hp=Math.max(0,d.hp-amount);d.holdHP=.1;damageTotal+=amount;lastDamage=amount;ring(d.x,d.y,19,colors[key],.24);if(enabled('damage'))window.ClassicFX35?.pop(d,amount,false);if(d.hp===0){d.dead=1.25;enemyDeath(d);}}
function hit(d,event,amount){if(!event?.gear36||!(amount>0)||enemyPause||enemyFailed||pending14)return;const e=WeaponRenew36.effect(event.gear36);if(!e)return;if(e.key==='drain'){playerHP=Math.min(maxHP14(),playerHP+amount*e.power);return;}if(event.proc36||clock<next||Math.random()>=e.chance)return;event.proc36=true;next=clock+1.25;const key=e.key;
if(['burn','bleed','poison','curse'].includes(key)){if(!eligible(d))return;const prior=dots.get(d),tick=amount*e.power;if(!prior||prior.damage<=tick)dots.set(d,{damage:tick,left:e.time,next:clock+1,key});ring(d.x,d.y,24,colors[key],.35);return;}
if(key==='control'||key==='freeze'){if(eligible(d)&&!boss(d)){d.skillSlow=Math.max(d.skillSlow||0,e.time);d.skillSlowFactor=Math.min(d.skillSlowFactor||1,key==='freeze'?.45:.75);if(key==='freeze')d.stun=Math.max(d.stun||0,.35);ring(d.x,d.y,28,colors[key],.4);}return;}
if(key==='extra'){extra(d,amount*e.power,key);return;}
const radius=key==='chain'?150:90,targets=targs.filter(t=>t!==d&&eligible(t)&&Math.hypot(t.x-d.x,t.y-d.y)<=radius&&clearLine15(d.x,d.y,t.x,t.y,2)).sort((a,b)=>Math.hypot(a.x-d.x,a.y-d.y)-Math.hypot(b.x-d.x,b.y-d.y)).slice(0,key==='chain'?2:3);
if(key==='blast'||key==='quake'){ring(d.x,d.y,radius,colors[key],.38);if(eligible(d))extra(d,amount*e.power,key);if(key==='quake'&&eligible(d)&&!boss(d)){d.skillSlow=Math.max(d.skillSlow||0,e.time);d.skillSlowFactor=Math.min(d.skillSlowFactor||1,.75);}}
for(const t of targets){if(enemyPause||enemyFailed||pending14)break;extra(t,amount*e.power,key);if(key==='quake'&&eligible(t)&&!boss(t)){t.skillSlow=Math.max(t.skillSlow||0,e.time);t.skillSlowFactor=Math.min(t.skillSlowFactor||1,.75);}}
}
function tick(dt){clock+=Math.max(0,dt);for(const [d,q] of dots){if(!eligible(d)||!targs.includes(d)){dots.delete(d);continue;}if(clock>=q.next){q.next+=1;q.left--;extra(d,q.damage,q.key);if(q.left<=0||!eligible(d))dots.delete(d);}if(enemyPause||enemyFailed||pending14)break;}}
window.WeaponProc36={hit,tick,reset(){clock=next=0;dots.clear();}};})();
