const WaveUI=(()=>{
 const css=document.createElement('link');css.rel='stylesheet';css.href='wave-ui/cards.css';document.head.append(css);
 const tones={core:['보조 무기','#ffba55'],attack:['공격','#ff9172'],strike:['지원 공격','#8fd0ff'],support:['지원','#60edbc'],summon:['소환','#9cadff'],stat:['능력치','#69ccff'],evo:['진화','#e8a4ff']};
 const art={},events=[],note=document.createElement('div');note.id='waveNote';note.hidden=true;stage14.append(note);
 for(const id of [...cards14.map(a=>a.id).filter(k=>/^(common_|stat_|evo_01$)/.test(k)),'gold','material']){
  const im=art[id]=new Image(),a=card16.get(id),old=a?.icon;
  im.onerror=()=>{if(a)a.icon=old};im.src='wave-ui/'+id+'.webp';if(a)a.icon=im.src;
 }
 function decorate(b,a){
  const [title,color]=tones[a.category],lv=level14(a.id),cap=a.maxLevel||5,e=a.category==='evo';
  b.className='wavePick';b.style.setProperty('--ink',color);b.dataset.card=a.id;
  const passive=a.category==='stat'&&a.id.startsWith('common_');const txt=e?a.requires.map(k=>card16.get(k).name).join(' + ')+' 소비':(effect14[a.id]||a.description).replace(' (QA)','');
  b.innerHTML='<header>'+(passive?'공격 효과':title)+'<em>'+(e?'조합':lv?'강화':'신규')+'</em></header><img alt="" src="'+a.icon+'"><strong>'+a.name+'</strong><b>'+(e?'조합 진화':lv?'Lv.'+lv+' → Lv.'+(lv+1):'Lv.1')+'</b><i>'+Array.from({length:cap},(_,i)=>'<u class="'+(i<=lv?'on':'')+'"></u>').join('')+'</i><small>'+txt+'</small>';
  if(passive){const tag=document.createElement('div');tag.className='passive';tag.textContent=({common_12:'+'+8*(lv+1)+'%',common_13:'+'+(lv+1)+'명',common_07:'+'+7*(lv+1)+'px'})[a.id]||a.name;b.querySelector('img').replaceWith(tag)}
  if(e)b.querySelector('b').textContent=(effect14[a.id]||a.description).replace(' (QA)','');
 }
 const show=show14;show14=function(){show();if(!offer14.length)return;
  ui('title14').dataset.wave='WAVE '+String(waveNo).padStart(2,'0')+' CLEAR';ui('title14').textContent='카드 한 장을 선택하세요';
  offer14.forEach((a,i)=>decorate(ui('choices14').children[i],a));
 };
 let timer;
 const choose=select14;select14=function(id){if(!choose(id))return false;
  updateEnemyHUD();const a=card16.get(id);note.replaceChildren();let im=new Image();im.src=a.icon;note.append(im,a.name+'  Lv.'+level14(id));note.hidden=ended14;clearTimeout(timer);timer=setTimeout(()=>note.hidden=true,1450);return true};
 const resetOld=reset14;reset14=function(){events.length=0;note.hidden=true;resetOld()};
 const hud=updateEnemyHUD;let key;
 updateEnemyHUD=function(){hud();const box=ui('inventory14'),sig=JSON.stringify(levels14);
 if(key===sig&&box.dataset.sig===sig)return;
 key=sig;box.dataset.sig=sig;box.replaceChildren();
 for(const [id,l] of Object.entries(levels14)){let a=card16.get(id);if(!l||!a)continue;
 let b=document.createElement('span'),im=new Image();im.src=a.icon;im.alt=a.name;b.dataset.lv=l;b.title=a.name+' Lv.'+l;b.style.setProperty('--ink',tones[a.category][1]);b.append(im);box.append(b)}
 };
 function push(v){if(enemyMode!=='wave')return;if(events.length>=48)events.shift();events.push({...v,t:elapsed14})}
 function trigger(id,x,y,r){if(id==='common_04'&&level14('evo_03'))id='evo_03';push({id,x,y,r,life:.43})}
 const pulse=pulse16;pulse16=function(id,x,y,r,...rest){trigger(id,x,y,r);return pulse(id,x,y,r,...rest)};
 function bolt(a,b){push({id:'zap',x:a.x,y:a.y-30,x2:b.x,y2:b.y-25,life:.26})}
 const line=line16;line16=function(id,x,y,d,...args){if(d)trigger(id,x,y,30);return line(id,x,y,d,...args)};
 const shotOld=shoot16;shoot16=function(id,...args){if(id==='common_10'&&near(p.x,p.y,350).length)trigger(id,p.x,p.y,42);return shotOld(id,...args)};
 const palette={gold:'#ffd05b',고급:'#63f689',희귀:'#4cbaff',영웅:'#cf7eff'};
 function stamp(id,x,y,size){let im=art[id];if(!im?.naturalWidth)return;c.save();c.globalCompositeOperation='screen';c.drawImage(im,x-size/2,y-size/2,size,size);c.restore()}
 function loot(d){const id=d.type==='gold'?'gold':'material';if(!art[id].naturalWidth)return false;
 c.save();c.translate(d.x,d.y-9+Math.sin(elapsed14*4+d.x)*1.6);c.fillStyle='#091225';c.strokeStyle=palette[d.type];c.lineWidth=2;c.beginPath();c.arc(0,0,11,0,7);c.fill();c.stroke();c.clip();if(d.type==='희귀'||d.type==='영웅')c.filter=d.type==='희귀'?'hue-rotate(100deg)':'hue-rotate(165deg)';c.drawImage(art[id],-10,-10,20,20);c.restore();return true}
 function pickup(d){push({id:'collect',x:d.x,y:d.y,life:.3,color:palette[d.type]})}
 function stroke(x,y,X,Y,col,w){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
 const top=drawGun15;drawGun15=function(){top();if(enemyMode!=='wave'||exit14)return;
 c.save();c.imageSmoothingEnabled=true;
 if(shield14>0){c.strokeStyle='#7ce8ffbb';c.lineWidth=2.5;c.beginPath();c.ellipse(p.x,p.y-37,43,53,0,0,7);c.stroke()}
 for(let j=events.length-1;j>=0;j--){let v=events[j],u=(elapsed14-v.t)/v.life;if(u>=1||u<0){events.splice(j,1);continue}
 c.save();c.globalAlpha=Math.min(1,(1-u)*1.6);c.translate(v.x,v.y);
 if(v.id==='zap'){let x=0,y=0;for(let k=1;k<=7;k++){let X=(v.x2-v.x)*k/7+(k===7?0:Math.sin(k*8+Math.floor(u*4))*11),Y=(v.y2-v.y)*k/7+(k===7?0:Math.cos(k*5)*10);stroke(x,y,X,Y,'#3185ec',6);stroke(x,y,X,Y,'#fffad7',2);x=X;y=Y}}
 else if(v.id==='collect'){c.translate((p.x-v.x)*u,(p.y-v.y-35)*u);stroke(-6,0,6,0,v.color,3);stroke(0,-6,0,6,'white',2)}
 else{let col=({common_01:'#ffad37',common_02:'#83ebff',common_06:'#c281ff',common_07:'#f7bd75',common_09:'#ff673a',common_19:'#63ffb1',common_20:'#63ffb1',common_21:'#74ffdd'})[v.id]||'#92dcff';
 
 for(let k=0;k<10;k++){c.rotate(Math.PI/5);let r=v.r*(v.id==='common_06'?1-u:.35+.65*u);stroke(r-10,0,r,0,col,4);stroke(r-5,0,r+2,0,'white',1.6)}}
 c.restore()}
 c.restore()};
 return {trigger,bolt,loot,pickup};
})();
