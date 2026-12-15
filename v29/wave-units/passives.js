const WavePassives={
 profile(a,level){
 const pierce=level('common_13'),extra=a.mode==='ray'||a.mode==='projectile'?pierce:0;
 const cap=a.maxTargets+extra,falloff=Array.from({length:cap},(_,i)=>i<a.maxTargets?a.falloff[i]??1:Math.max(.25,(a.falloff[a.maxTargets-1]??1)*.75**(i-a.maxTargets+1)));
 return {...a,range:Math.round(a.range*(1+.08*level('common_12'))),maxTargets:cap,falloff}
 },
 hit(d,e,dx,dy,damage){
 if(!eligible(d))return;
 const l=level14;
 if(l('common_07')&&!immune19(d)){for(let i=0;i<l('common_07');i++)move14(d,dx*7,dy*7)}
 if(l('common_01')){d.burn16=2.05;d.burnDamage16=4*l('common_01')}
 if(l('common_02')){d.skillSlow=Math.max(d.skillSlow||0,.6);d.skillSlowFactor=1-.08*l('common_02')}
 if(l('common_06'))d.vulnerable=Math.max(d.vulnerable||0,.15*l('common_06'));
 if(l('common_05')){d.burn16=Math.max(d.burn16||0,3.05);d.burnDamage16=4*l('common_01')+3*l('common_05')}
 if(l('common_03')&&e.ids.length===1&&e.serial%3===0){
 let other=near(d.x,d.y,135).find(v=>v!==d&&clearLine15(d.x,d.y,v.x,v.y,4));
 if(other){WaveUI.bolt(d,other);hit16(other,damage*.12*l('common_03'),'#86dfff')}
 }
 }
};
