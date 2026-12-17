(() => {
 if(!window.localQA36)return;
 const panel=document.createElement('details');panel.style.cssText='position:fixed;right:8px;top:8px;z-index:2147483000;background:#18251fee;color:white;border:1px solid #809e85;padding:7px 9px;border-radius:6px;font:12px system-ui;max-width:260px';
 panel.innerHTML='<summary>QA r29 · 공격 검수</summary><div style="display:grid;gap:6px;margin-top:8px"><select aria-label="검수 대상" id="arenaCase29"><option value="arena_scientist">과학자</option><option value="arena_card_fan">카드 덕후</option><option value="arena_snake_trainer">로사</option><option value="arena_gas_trainer">로이</option><option value="arena_bug_catcher">곤충 채집 소년</option></select><button id="arenaSolo29">선택 적 1명과 전투</button><button id="arenaWave29">17웨이브 정상 진행</button><output id="arenaStatus29">대기 중</output></div>';
 document.body.append(panel);
 let focus=null,report=document.getElementById('arenaStatus29'),stats={attack1:0,attack2:0,shots:0,throws:0,summons:0};
 async function run(kind){
  if(!window.menuQA21||!window.qa14?.setTestWave){report.textContent='리소스 로딩 중';return;}
  if(menuQA21.get().open&&!await menuQA21.close('wave')){report.textContent='전투 입장 실패';return;}
  if(!qa14.setTestWave(17)){report.textContent='웨이브 전환 실패';return;}
  focus=null;stats={attack1:0,attack2:0,shots:0,throws:0,summons:0};
  if(!kind){report.textContent='17웨이브 일반 플레이';return;}
  let pos=null;
  for(let y=worldH()*.35;y<worldH()*.78&&!pos;y+=28)for(let x=worldW()*.25;x<worldW()*.70&&!pos;x+=28){
    const gap=kind==='arena_bug_catcher'?75:235;
    if(valid14(x,y,26)&&valid14(x+gap,y,26)&&clearLine15(x,y,x+gap,y,5))pos=[x,y,x+gap,y];
  }
  if(!pos){report.textContent='유효한 검수 위치 없음';return;}
  p.x=pos[0];p.y=pos[1];spawnClock=1e6;targs=[];targetLock=null;
  focus=spawnEnemy(kind,pos[2],pos[3]);if(focus){focus.special20=0;focus.cool=0;}
  report.textContent=focus?'준비: '+ECFG[kind].name:'생성 실패';updateEnemyHUD();
 }
 document.getElementById('arenaSolo29').onclick=()=>run(document.getElementById('arenaCase29').value).catch(e=>report.textContent=e.message);
 document.getElementById('arenaWave29').onclick=()=>run(null).catch(e=>report.textContent=e.message);
 let previous='',prevShots=0,prevThrows=0,prevOrbs=0;
 setInterval(()=>{if(!focus||!targs.includes(focus))return;const pose=EnemyArt.poseOf(focus),a=focus.arena20||focus.sm||focus.basic29;
   if(pose!==previous&&pose in stats)stats[pose]++;previous=pose;
   const shots=arenaShots20.length,throws=arenaThrows20.length,orbs=window.qaSummoner?.state().orbs||0;
   if(shots>prevShots)stats.shots+=shots-prevShots;if(throws>prevThrows)stats.throws+=throws-prevThrows;if(orbs>prevOrbs)stats.summons+=orbs-prevOrbs;
   prevShots=shots;prevThrows=throws;prevOrbs=orbs;
   report.textContent=ECFG[focus.kind].name+' · '+pose+' · 준비 '+stats.attack1+' / 투척 '+stats.attack2+' · 탄 '+stats.shots+' / 약병 '+stats.throws+' / 소환 '+stats.summons+' · 오류 '+(window.qaLoopErrors?.().length||0);
 },50);
})();
