from pathlib import Path
import re,json,base64,gzip,os
os.chdir(Path(__file__).resolve().parent.parent)
s=Path('../play-v29-r2.html').read_text()
pre=s[s.index('<main>'):s.index('const SOURCES=')]
pre=re.sub(r'const currentRole6=.*?;\n','',pre)
pre=re.sub('<script src="([^"?]+).*?</script>',lambda m:'' if m[1] in ('cartoon-enemies.js','boss-sprites.js','boss-data.js','boss-temp-motions.js','boss-speech.js') else '<script src="'+m[1]+'"></script>',pre)
pre=pre.replace('<script src="enemy-art.js">','<script>for(let k in EnemyArtData)if(!["yakuza_gunner","yakuza_captain"].includes(k))delete EnemyArtData[k]</script><script src="enemy-art.js">')
core=s[s.index('const SOURCES='):s.index('</script><script src="wave-ui')]
# Keep only the equipped weapon in each renderer's GPU cache.
renderer=Path('renderer.js').read_text()
renderer=renderer.replace("Object.entries(window.QAWeapons)){try", "Object.entries(window.QAWeapons)){if(k!==window.pvpWeapon&&k!==window.WeaponRenew36?.variants?.[window.pvpWeapon]?.base)continue;try").replace(")),110);",")),42);").replace("cache.size>180","cache.size>44").replace("remember(key,cv,180)","remember(key,cv,44)")
renderer=renderer.replace('if(cache.has(key))return cache.get(key);','if(cache.has(key)){const im=cache.get(key);cache.delete(key);cache.set(key,im);return im;}')
renderer=renderer.replace('function cpuSprite(state,dir,frame)', 'function cpuSprite(state,dir,frame,pixels=false)')
renderer=renderer.replace("const cv=document.createElement('canvas');cv.width=cv.height=size;const cx=cv.getContext('2d'),im=cx.createImageData(size,size),out=im.data,", "const cv=pixels?null:document.createElement('canvas');if(cv)cv.width=cv.height=size;const cx=cv?.getContext('2d'),im=cx?.createImageData(size,size),out=pixels?new Uint8ClampedArray(size*size*4):im.data,")
renderer=renderer.replace('}}cx.putImageData(im,0,0);return cv;', '}}if(pixels)return out;cx.putImageData(im,0,0);return cv;')
renderer=renderer.replace('gripHammers36(a.mesh);','gripHammers36(a.mesh);stopPainter();startPainter();')
renderer=renderer.replace('function sprite(state,dir,frame)', 'function renderPose(state,dir,frame)')
renderer=renderer.replace('select.onchange=',Path('pvp/sprite-queue.js').read_text()+'\nselect.onchange=')
assert 'if(pixels)return out' in renderer and 'function renderPose(' in renderer
Path("pvp/render.js").write_text(renderer)
pre=pre.replace('src="renderer.js"','src="pvp/render.js"')
def patch(a,b):
 global core
 assert a in core,a
 core=core.replace(a,b)
patch("c=canvas.getContext('2d')","c=parent.ctx")
patch("function drawPose(pose){","function drawPose(pose,c=parent.ctx){")
patch("drawPose(currentPose());","window.paintPvPBody(currentPose());")
patch("let loaded=0;Promise.all", "let loaded=0;false&&Promise.all")
patch("const enemyLoad=Promise.all(enemyKinds.flatMap","const enemyLoad=Promise.all([].flatMap")
patch("localStorage.","memoryStore.")
# Proxy targets must receive the full hit before applying defense or shields.
assert core.count('d.hp=Math.max(0,d.hp-amount)')==3
patch('d.hp=Math.max(0,d.hp-amount)','d.hp=d.hp-amount')
# The PvP host already sets the same base values in tune.
patch('*currentRole6().attackSpeed','')
patch('*currentRole6().attack*','*tune.attack*')
patch('*currentRole6().speed','')
patch('amount*=1-currentRole6().defense;','')
patch('currentRole6().hp*(window.Classic35','tune.hp*(window.Classic35')
patch('const worldW=()=>window','const worldW=()=>parent.field.w||window') # replaced below
core=re.sub(r'const worldW=.*','const worldW=()=>parent.field.w,worldH=()=>parent.field.h;',core)
patch("*(1+.08*level14(\"stat_aspd\"))","*tune.attackSpeed")
patch("*(1+.08*level14(\"stat_cool\"))","/tune.cooldown")
patch("205)*skillMoveSpeed()","205)*tune.speed*skillMoveSpeed()")
patch('function heal(frac){','function heal(frac){frac*=tune.heal;')
patch('CartoonEnemies.update(targs,dt);','')
patch("BossSprites.update(targs,dt,enemyMode==='wave'?refWave17(waveNo):0);","")
patch("for(const d of targs){if(immune19(d))","for(const d of []){if(immune19(d))")
patch("for(const d of targs){for(const k of ['stun'","for(const d of []){for(const k of ['stun'")
patch("const visible38=quotaWave38()?targs.filter(inView38):targs;","const visible38=[];")
patch("c.imageSmoothingEnabled=false;c.fillStyle=\"#35483d\";c.fillRect(0,0,960,600);camera();camera14();c.save();c.translate(cam.x,cam.y);c.scale(cam.z,cam.z);drawMap14();","c.save();")
patch('BossSpeech.draw(c,targs,p,speechView);','')
patch("drawSkillDialogue();","")
patch("if(aimAuto&&targetLock&&!targetLock.dead)","if(false)")
patch('for(const m of allies)actors.push','for(const m of allies)if(parent.inSight(m))actors.push')
patch("let step=Math.min(b.left,b.speed*dt),ox=b.x,oy=b.y;b.x+=", "let step=Math.min(b.left,b.speed*dt),ox=b.x,oy=b.y;if(!parent.clear(b,{x:b.x+b.dx*step,y:b.y+b.dy*step})){b.left=0;continue}b.x+=")
patch("const step=Math.min(b.left,dt*440),ox=", "const step=Math.min(b.left,dt*440);if(!parent.clear(b,{x:b.x+b.dx*step,y:b.y+b.dy*step})){b.left=0;continue}const ox=")
patch("for(const f of familyKeys16)for(const name of families16[f].names)","for(const f of defaultTeam16)for(const name of families16[f].names.slice(0,1))")
patch("for(const role of ['thunder','element0','element1','element2'])","for(const role of [])")
patch("i.src='assets/backgrounds/individual/'+m.src;","")
patch("im.src=src;propImages19","propImages19")
patch('const maps14=', 'const maps14=')
patch("WavePassives.hit(","window.WavePassives?.hit(")
patch("if(CartoonDonggi.draw","if(pose.armed&&!QAActor.cartoon){const img=QAActor.sprite(pose.state,pose.dir,pose.frame);if(img){c.drawImage(img,pose.x-112*z,pose.y-167*z,224*z,224*z);return}}if(CartoonDonggi.draw")
patch("absorbed=Math.min(d,shield14);shield14-=absorbed","absorbed=Math.min(d,shield14*tune.shield);shield14-=absorbed/tune.shield")
post=''.join('<script src="'+k+'.js"></script>' for k in 'skill-fx skill-rework sfx-engine33 combat-audio31 classic-fx35 classic35 pvp/bridge'.split())
template='<!doctype html><meta charset=utf-8><script>const memoryStore={getItem:()=>null,setItem(){}},tune={hp:2900};window.onerror=(m,u,l,col,e)=>parent.fault(e||m)</script>'+pre+core+'</script>'+post
html=Path('pvp/ui.html').read_text().replace('/*ENGINE*/',json.dumps(template,ensure_ascii=False).replace('</','<\\/'))
Path('../pvp-qa.html').write_text(html)
