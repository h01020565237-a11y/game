const {makeEnv}=require('./gas_mock');
const out=[];const ok=(n,c,i='')=>out.push((c?'PASS':'FAIL')+' | '+n+(i!==''?' — '+i:''));
const K=s=>Date.parse(s+'+09:00');
const uid=i=>('00000000-0000-0000-0000-'+String(i).padStart(12,'0'));
function play(env,now,user,ch,dmg,shield){now.t=now.t;const a=uid(++play.n);const st=env.api.raidAction_(env.ss,{action:'raid_start',playerId:user,attemptId:a,character:ch});if(!st.ok)return st;const sb={action:'raid_submit',playerId:user,attemptId:a,damage:dmg};if(shield!=null)sb.shieldDamage=shield;return env.api.raidAction_(env.ss,sb);}
play.n=0;
const users=e=>{const u=e.ss.getSheetByName('Users');u.appendRow(['u1','h','철수','k',new Date()]);u.appendRow(['u2','h','영희','k',new Date()]);};
// 1) 회귀: 지찬 전용 데이터에서 구/신 서버 결과 동일 (JIYOUNG_RAID_FROM 미설정)
for(const day of ['2026-11-30T10:00','2026-12-01T10:00','2026-12-03T10:00']){
  const nO={t:K(day)},nN={t:K(day)},O=makeEnv(__dirname+'/old_Code.gs.txt',{},nO),N=makeEnv(__dirname+'/../../server/Code.gs',{},nN);users(O);users(N);
  const seq=[['u1','suit',12000],['u2','octo',5000],['u1','suit',800]];const rO=[],rN=[];play.n=0;for(const s of seq)rO.push(play(O,nO,...s));play.n=0;for(const s of seq)rN.push(play(N,nN,...s));
  const strip=x=>JSON.stringify(x,(k,v)=>['previousRaidId','previousMaxHP','previousKilled','settledAt'].includes(k)?undefined:v);
  ok(`회귀(${day.slice(0,10)}): 속성 미설정 시 신·구 서버 응답 동일 (지찬 고정)`,strip(rO)===strip(rN)&&rN[2].state.raidId==='jichan-1',rN[2].state.raidId);
}
// 2) 활성화 후 요일별 보스
{const now={t:K('2026-12-01T10:00')},E=makeEnv(__dirname+'/../../server/Code.gs',{JIYOUNG_RAID_FROM:'2026-12-01'},now);users(E);
 const s=E.api.raidSnapshot_(E.ss,'u1');ok('활성화 후 화요일 → 지영',s.raidId==='jiyoung-1'&&s.maxHP===3000000);
 now.t=K('2026-11-30T10:00');ok('활성 시작일 이전(월) → 지찬',E.api.raidSnapshot_(E.ss,'u1').raidId==='jichan-1');
 now.t=K('2026-12-02T10:00');ok('수요일 → 지찬',E.api.raidSnapshot_(E.ss,'u1').raidId==='jichan-1');
 now.t=K('2026-12-05T10:00');ok('토요일 → 지영',E.api.raidSnapshot_(E.ss,'u1').raidId==='jiyoung-1');}
// 3) 보호막 기여도는 HP 미차감, 기여도에는 포함
{const now={t:K('2026-12-01T10:00')},E=makeEnv(__dirname+'/../../server/Code.gs',{JIYOUNG_RAID_FROM:'2026-12-01'},now);users(E);play.n=0;
 const r=play(E,now,'u1','suit',5000,3000);
 ok('보호막 3000: 공유 HP는 HP 피해 5000만 차감',r.ok&&r.state.remainingHP===3000000-5000,r.state&&r.state.remainingHP);
 ok('기여도 = HP 5000 + 보호막 3000 = 8000',r.state.myDamage===8000,r.state.myDamage);
 const r2=play(E,now,'u2','octo',0,900);ok('HP 0 + 보호막 900만 해도 기여 기록 (1000 미만)',r2.ok&&r2.state.contributors.find(q=>q.id==='u2').damage===900);
 const bad=play(E,now,'u1','suit',100,18001);ok('보호막 상한(18000) 초과 제출 거부',!bad.ok&&bad.error==='INVALID_SHIELD_DAMAGE'||bad.code==='INVALID_SHIELD_DAMAGE'||JSON.stringify(bad).includes('INVALID_SHIELD_DAMAGE'),JSON.stringify(bad).slice(0,80));
 now.t=K('2026-12-02T10:00');const jc=play(E,now,'u1','suit',100,500);ok('지찬 날 보호막 값 제출은 거부 (상한 0)',JSON.stringify(jc).includes('INVALID_SHIELD_DAMAGE'));
 const ok2=play(E,now,'u1','suit',100);ok('지찬 날 정상 제출 + 전날(지영) 기여는 지찬 HP에 영향 없음',ok2.ok&&ok2.state.remainingHP===3000000-100&&ok2.state.previousRaidId==='jiyoung-1',ok2.state&&ok2.state.remainingHP);}
// 4) 자정 경계: 화요일 23:56 시작 → 수요일 00:01 제출 = 만료(전날 귀속, 새 보스 미전달)
{const now={t:K('2026-12-01T23:56')},E=makeEnv(__dirname+'/../../server/Code.gs',{JIYOUNG_RAID_FROM:'2026-12-01'},now);users(E);
 const a=uid(900);E.api.raidAction_(E.ss,{action:'raid_start',playerId:'u1',attemptId:a,character:'suit'});now.t=K('2026-12-02T00:01');
 const r=E.api.raidAction_(E.ss,{action:'raid_submit',playerId:'u1',attemptId:a,damage:5000,shieldDamage:3000});
 ok('자정 넘긴 지영 결과는 만료, 수요일 지찬 HP 그대로',r.expired&&r.state.raidId==='jichan-1'&&r.state.remainingHP===3000000);
 const again=E.api.raidAction_(E.ss,{action:'raid_submit',playerId:'u1',attemptId:a,damage:5000});ok('같은 결과 재제출 중복 반영 없음',again.state.remainingHP===3000000);}
// 5) 토벌·전날 판정
{const now={t:K('2026-12-01T10:00')},E=makeEnv(__dirname+'/../../server/Code.gs',{JIYOUNG_RAID_FROM:'2026-12-01'},now);users(E);
 // 3회 제한이 있으므로 u1·u2 로 나눠 토벌
 play(E,now,'u1','suit',1500000,3000);play(E,now,'u1','suit',1000000,0);const k=play(E,now,'u2','octo',500000,0);
 ok('지영 토벌: 남은 HP 0, killed',k.state.remainingHP===0&&k.killed===true,k.state.remainingHP);
 const blocked=play(E,now,'u1','suit',10);ok('토벌 후 입장 차단',JSON.stringify(blocked).includes('RAID_DEFEATED'));
 now.t=K('2026-12-02T10:00');const s=E.api.raidSnapshot_(E.ss,'u1');
 ok('다음날 previousKilled=true, previousMaxHP 제공',s.previousKilled===true&&s.previousMaxHP===3000000&&s.previousRaidId==='jiyoung-1');
 ok('전날 순위 보상 정산: 기여도(HP+보호막) 기준 1위',s.rewards.some(r=>r.rank===1&&r.damage===2503000),JSON.stringify(s.rewards.map(r=>[r.rank,r.damage])));}
// 6) 기존 12열 행(구 데이터)과 섞여도 동작
{const now={t:K('2026-11-30T10:00')},E=makeEnv(__dirname+'/old_Code.gs.txt',{},now);users(E);play.n=500;play(E,now,'u1','suit',7000);
 const N=require('./gas_mock').makeEnv(__dirname+'/../../server/Code.gs',{JIYOUNG_RAID_FROM:'2026-12-01'},now);
 // 구 서버 시트를 그대로 새 서버로 이관
 for(const n of ['Users','RaidAttempts','RaidDailyRewards'])N.ss.getSheetByName(n).rows=JSON.parse(JSON.stringify(E.ss.getSheetByName(n).rows));
 const s=N.api.raidSnapshot_(N.ss,'u1');ok('구 서버 기록(12열) 그대로 읽힘: 지찬 HP·내 기여 유지',s.remainingHP===3000000-7000&&s.myDamage===7000,s.remainingHP);}
console.log(out.join('\n'));console.log(out.filter(x=>x.startsWith('PASS')).length+'/'+out.length+' 통과');
