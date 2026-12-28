// Juyeop ranking + world raid API v3 - daily KST raid
const CHARACTERS = ['suit','summoner','support','runner','octo','stripe','soccer','bear','fallen_support','gyeongchan','yungon','jiyoung','daegeon']; // 2026-11-29 윤곤 추가 (웨이브 기록·레이드 입장) · 2026-12-01 지영 추가 · 2026-12-02 대건 추가
const USER_HEADERS = ['playerId','tokenHash','nickname','nicknameKey','createdAt'];
const SCORE_HEADERS = ['playerId','character','wave','time','level','kills','updatedAt','loadout'];
const RANKING_EPOCH = 'season2-1127';
const RAID_ID = 'jichan-1', RAID_MAX_HP = 2000000, RAID_DAILY_LIMIT = 3; // 2026-11-30 지찬 체력 100만 → 300만 → 200만
// 2026-12-01 요일 교대: 월·수·금·일 지찬, 화·목·토 지영 (KST 날짜 기준). 날짜마다 보스 하나 → 체력·기여도·정산은 날짜별로 독립
const RAID_BOSSES = {'jichan-1':{boss:'jichan',maxHP:2000000},'jiyoung-1':{boss:'jiyoung',maxHP:2000000}};
function raidIdFor_(day){const w=new Date(day+'T12:00:00+09:00').getUTCDay();return w===2||w===4||w===6?'jiyoung-1':RAID_ID;}
function raidMaxHP_(rid){return (RAID_BOSSES[rid]||RAID_BOSSES[RAID_ID]).maxHP;}
const RAID_BOSS_HEADERS = ['raidId','maxHP','remainingHP','updatedAt'];
const RAID_REWARD_HEADERS = ['rewardId','dayKST','playerId','rank','damage','shards','stones','killBonus','settledAt'];
const RAID_CONTRIB_HEADERS = ['raidId','playerId','nickname','character','damage','updatedAt'];
const RAID_ATTEMPT_HEADERS = ['attemptId','raidId','playerId','dayKST','character','startedAt','startHP','finishedAt','reportedDamage','creditedDamage','shards','killed'];
function setupRanking() {
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const props=PropertiesService.getScriptProperties();
    const id=props.getProperty('RANKING_SHEET_ID');
    const ss=id?SpreadsheetApp.openById(id):SpreadsheetApp.create('Juyeop ranking');
    if(!id)props.setProperty('RANKING_SHEET_ID',ss.getId());
    ensureSheet_(ss,'Users',USER_HEADERS);ensureSheet_(ss,'Records',SCORE_HEADERS);
    setupRaid_(ss); wavePeriodSheets_(ss); rewardClaimSetup_(ss); raidPublish_(ss,raidSnapshot_(ss,'')); SpreadsheetApp.flush();console.log(ss.getUrl());
  }finally{lock.releaseLock();}
}
// Run once manually from the editor to reset only the wave leaderboard.
function resetWaveRanking(){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const rs=db_().getSheetByName('Records');
    const count=Math.max(0,rs.getLastRow()-1);
    if(count)rs.getRange(2,1,count,rs.getLastColumn()).clearContent();
    PropertiesService.getScriptProperties().setProperty('RANKING_EPOCH',RANKING_EPOCH);
    SpreadsheetApp.flush();console.log('Wave ranking reset: '+count+' records removed. Users and raid data preserved.');
  }finally{lock.releaseLock();}
}
function setupRaid(){const lock=LockService.getScriptLock();lock.waitLock(10000);try{const db=db_();setupRaid_(db);raidMirror_(db,raidSnapshot_(db,''));SpreadsheetApp.flush();console.log(db.getUrl());}finally{lock.releaseLock();}}
function setupRaid_(db){ensureSheet_(db,'RaidBoss',RAID_BOSS_HEADERS);ensureSheet_(db,'RaidContributions',RAID_CONTRIB_HEADERS);ensureSheet_(db,'RaidAttempts',RAID_ATTEMPT_HEADERS);ensureSheet_(db,'RaidDailyRewards',RAID_REWARD_HEADERS);const props=PropertiesService.getScriptProperties();if(!props.getProperty('RAID_DAILY_FROM'))props.setProperty('RAID_DAILY_FROM',raidDay_());}
function ensureSheet_(ss,name,headers){const s=ss.getSheetByName(name)||ss.insertSheet(name);if(s.getLastRow()===0){s.appendRow(headers);s.setFrozenRows(1);s.getRange(1,1,1,headers.length).setFontWeight('bold');}}
function db_(){const id=PropertiesService.getScriptProperties().getProperty('RANKING_SHEET_ID');if(!id)throw new Error('NOT_SETUP');return SpreadsheetApp.openById(id);}
function rows_(s){return s.getLastRow()>1?s.getRange(2,1,s.getLastRow()-1,s.getLastColumn()).getValues():[];}
function json_(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);}
function fail_(code){return {ok:false,error:code};}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>('0'+(x&255).toString(16)).slice(-2)).join('');}
function identity_(b){return typeof b.playerId==='string'&&/^[a-f0-9-]{36}$/i.test(b.playerId)&&typeof b.token==='string'&&/^[a-f0-9-]{72}$/i.test(b.token);}
function nick_(value){if(typeof value!=='string')return null;const n=value.normalize('NFKC').trim();return /^[A-Za-z0-9\uAC00-\uD7A3][A-Za-z0-9\uAC00-\uD7A3 _-]{1,11}$/.test(n)?n:null;}
function int_(n,min,max){return typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max;}
function cmp_(a,b){return b.wave-a.wave||b.kills-a.kills;}
function record_(r){return {character:r[1],wave:Number(r[2]),time:Number(r[3]),level:Number(r[4]),kills:Number(r[5]),loadout:readWaveKit32_(r[7])};}
function raidDay_(){return Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd');}
function raidRowDay_(v){return v instanceof Date?Utilities.formatDate(v,'Asia/Seoul','yyyy-MM-dd'):String(v);}
function raidYesterday_(day){const d=new Date(day+'T12:00:00+09:00');return Utilities.formatDate(new Date(d.getTime()-86400000),'Asia/Seoul','yyyy-MM-dd');}
function raidTotals_(records,names){
  const totals=new Map();let damage=0;
  for(const r of records){if(!r[7])continue;const d=Number(r[9])||0;if(d<=0)continue;damage+=d;const id=String(r[2]);const q=totals.get(id)||{id,name:names.get(id)||'Player',character:r[4],damage:0};q.damage+=d;q.character=r[4];totals.set(id,q);}
  const contributors=[...totals.values()].sort((a,b)=>b.damage-a.damage||a.id.localeCompare(b.id));
  contributors.forEach((q,i)=>q.rank=i&&q.damage===contributors[i-1].damage?contributors[i-1].rank:i+1);
  return {damage,contributors};
}
function raidRankReward_(rank){return rank===1?[15,5]:rank===2?[12,4]:rank===3?[10,3]:rank<=5?[7,2]:[5,1];}
// Settlement is deterministic and retry-safe: daily reward IDs are unique under script lock.
// No old round can change after midnight. Never settle dates before this version was enabled.
function raidSettle_(db,all,names,day){
  const sh=db.getSheetByName('RaidDailyRewards');if(!sh)throw new Error('RAID_NOT_SETUP');
  const from=PropertiesService.getScriptProperties().getProperty('RAID_DAILY_FROM')||day;
  const existing=rows_(sh),seen=new Set(existing.map(r=>String(r[0]))),groups=new Map(),added=[];
  for(const r of all){const date=raidRowDay_(r[3]);if(date<from||date>=day||!r[7])continue;if(!groups.has(date))groups.set(date,[]);groups.get(date).push(r);}
  // New settlements contain rank rewards only. Keep previously settled rows unchanged.
  // The current client handles the separate raid defeat bonus (2000 gold, 10 shards, 5 stones; RAID_KILL_BONUS in index.html).
  // Keep the killBonus column for compatibility with existing ledgers and claim receipts.
  for(const [date,records] of groups){const t=raidTotals_(records,names);
    for(const q of t.contributors){
      const id='daily:'+date+':'+q.id;
      if(seen.has(id)||q.damage<1000)continue;
      const reward=raidRankReward_(q.rank);
      seen.add(id);added.push([id,date,q.id,q.rank,q.damage,reward[0],reward[1],0,new Date()]);
    }
  }
  if(added.length){const row=sh.getLastRow()+1;sh.getRange(row,2,added.length,1).setNumberFormat('@');sh.getRange(row,1,added.length,RAID_REWARD_HEADERS.length).setValues(added);SpreadsheetApp.flush();}
  return existing.concat(added);
}
function raidSnapshot_(db,playerId,attemptRows=null,userRows=null){
  const day=raidDay_(),names=new Map((userRows||rows_(db.getSheetByName('Users'))).map(r=>[String(r[0]),String(r[2])]));
  // 날짜별 보스: 그날 보스의 기록만 그날 집계 (지찬·지영 기록이 섞이지 않음). 정산은 두 보스 기록 모두 날짜별로
  const rid=raidIdFor_(day),maxHP=raidMaxHP_(rid),all=(attemptRows||rows_(db.getSheetByName('RaidAttempts'))).filter(r=>!!RAID_BOSSES[r[1]]);
  const prevDay=raidYesterday_(day),prevRid=raidIdFor_(prevDay);
  const current=all.filter(r=>r[1]===rid&&raidRowDay_(r[3])===day),t=raidTotals_(current,names),prev=raidTotals_(all.filter(r=>r[1]===prevRid&&raidRowDay_(r[3])===prevDay),names);
  const rewards=raidSettle_(db,all,names,day).filter(r=>playerId&&String(r[2])===playerId).map(r=>({id:String(r[0]),day:raidRowDay_(r[1]),rank:Number(r[3]),damage:Number(r[4]),shards:Number(r[5]),stones:Number(r[6]),killBonus:Number(r[7]),settledAt:new Date(r[8]).getTime()}));
  // 참여 횟수 초기화(관리자 지급)가 있으면 그 시각 이후 입장만 횟수로 셈. 피해·기여도·보스 체력은 기존 기록 그대로
  const resetAt=raidAttemptResetAt_(day,rid);
  return {raidId:rid,boss:RAID_BOSSES[rid].boss,dailyVersion:2,maxHP,damage:t.damage,remainingHP:Math.max(0,maxHP-t.damage),day,attempts:current.filter(r=>r[2]===playerId&&new Date(r[5]).getTime()>resetAt).length,contributors:t.contributors,myDamage:t.contributors.find(q=>q.id===playerId)?.damage||0,previousDay:prevDay,previousRaidId:prevRid,previousBoss:RAID_BOSSES[prevRid].boss,previousMaxHP:raidMaxHP_(prevRid),previousContributors:prev.contributors,rewards};
}
function raidAttemptResetKey_(day,rid){return 'RAID_ATTEMPT_RESET:'+day+':'+rid;}
function raidAttemptResetAt_(day,rid){const v=Number(PropertiesService.getScriptProperties().getProperty(raidAttemptResetKey_(day,rid)));return Number.isFinite(v)&&v>0?v:0;}
// ADMIN ONLY (편집기에서 1회 실행): 2026-12-01 지영 기본 공격 밸런스 패치 보상 — 오늘 지영 참여 횟수 초기화.
// RaidAttempts 행은 지우지 않음 → 누적 피해·기여도·보스 체력·보상 기록 유지. 다른 날짜·지찬 레이드는 키가 달라 영향 없음.
// 스크립트 속성에 실행 시각을 기록하므로 여러 번 실행해도 두 번째부터는 아무것도 바꾸지 않음.
function grantJiyoungRetry20261201(){
  const DAY='2026-12-01',RID='jiyoung-1';
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const props=PropertiesService.getScriptProperties(),key=raidAttemptResetKey_(DAY,RID);
    if(props.getProperty(key)){console.log('이미 실행됨 ('+new Date(Number(props.getProperty(key))).toISOString()+'). 변경 없음.');return;}
    if(raidDay_()!==DAY)throw new Error('오늘(KST)이 '+DAY+'가 아님: '+raidDay_()+' — 실행 중단');
    if(raidIdFor_(DAY)!==RID)throw new Error(DAY+' 보스가 '+RID+'가 아님 — 실행 중단');
    const db=db_(),all=rows_(db.getSheetByName('RaidAttempts')).filter(r=>r[1]===RID&&raidRowDay_(r[3])===DAY);
    props.setProperty(key,String(Date.now()));
    console.log('지영 참여 횟수 초기화 완료: 대상 '+new Set(all.map(r=>String(r[2]))).size+'명, 기존 입장 '+all.length+'건(피해 기록 유지).');
    raidPublish_(db,raidSnapshot_(db,''));SpreadsheetApp.flush();
  }finally{lock.releaseLock();}
}
// Optional manual refresh; date rollover is always enforced on the next server request.
function refreshDailyRaid(){const lock=LockService.getScriptLock();lock.waitLock(10000);try{const db=db_();raidPublish_(db,raidSnapshot_(db,''));SpreadsheetApp.flush();}finally{lock.releaseLock();}}
// The attempts ledger is authoritative. These two sheets are human-readable projections.
function raidMirror_(db,state){const now=new Date(),bs=db.getSheetByName('RaidBoss'),cs=db.getSheetByName('RaidContributions');bs.getRange(2,1,1,4).setValues([[state.raidId,state.maxHP,state.remainingHP,now]]);if(cs.getLastRow()>1)cs.getRange(2,1,cs.getLastRow()-1,RAID_CONTRIB_HEADERS.length).clearContent();if(state.contributors.length)cs.getRange(2,1,state.contributors.length,6).setValues(state.contributors.map(q=>[state.raidId,q.id,q.name,q.character,q.damage,now]));}
function raidPublish_(db,state){try{raidMirror_(db,state);}catch(e){console.error(e);}return state;}
function raidShards_(d,killed){return (d<=0?0:d<1000?1:d<5000?2:d<10000?3:d<20000?4:d<30000?5:6);}
function raidAction_(db,b,userRows=null){
  const sh=db.getSheetByName('RaidAttempts');if(!sh)return fail_('RAID_NOT_SETUP');
  const all=rows_(sh),state=raidSnapshot_(db,b.playerId,all,userRows);
  if(b.action==='raid_status')return {ok:true,state};
  if(typeof b.attemptId!=='string'||!/^[a-f0-9-]{36}$/i.test(b.attemptId))return fail_('INVALID_ATTEMPT');
  const i=all.findIndex(r=>r[0]===b.attemptId),r=all[i];
  if(r&&(r[2]!==b.playerId||!RAID_BOSSES[r[1]]))return fail_('ATTEMPT_AUTH_FAILED');
  if(r&&r[1]!==state.raidId&&b.action==='raid_start')return fail_('ATTEMPT_CLOSED');
  if(b.action==='raid_start'){
    if(!CHARACTERS.includes(b.character))return fail_('INVALID_CHARACTER');
    if(r){if(raidRowDay_(r[3])!==state.day||r[4]!==b.character||r[7]||Date.now()-new Date(r[5]).getTime()>180000)return fail_('ATTEMPT_CLOSED');return {ok:true,attemptId:r[0],startedHP:Number(r[6]),state};}
    if(state.remainingHP<=0)return fail_('RAID_DEFEATED');if(state.attempts>=RAID_DAILY_LIMIT)return fail_('RAID_DAILY_LIMIT');
    const day=state.day;const hhmm=Utilities.formatDate(new Date(),'Asia/Seoul','HHmm');if(hhmm>='2357'||raidDay_()!==day)return fail_('RAID_RESET_SOON');sh.getRange(sh.getLastRow()+1,4).setNumberFormat('@');
    sh.appendRow([b.attemptId,state.raidId,b.playerId,day,b.character,new Date(),state.remainingHP,'','','','','']);SpreadsheetApp.flush();
    return {ok:true,attemptId:b.attemptId,startedHP:state.remainingHP,state:Object.assign({},state,{attempts:state.attempts+1})};
  }
  if(b.action!=='raid_submit')return fail_('UNKNOWN_ACTION');if(!r)return fail_('ATTEMPT_NOT_FOUND');
  if(r[7])return {ok:true,attemptId:r[0],credited:Number(r[9]),shards:Number(r[10]),killed:r[11]===true,state:raidPublish_(db,state)};
  if(raidRowDay_(r[3])!==state.day||raidDay_()!==state.day){return {ok:true,attemptId:r[0],credited:0,shards:0,killed:false,expired:true,state:raidPublish_(db,raidSnapshot_(db,b.playerId))};}
  if(!int_(b.damage,0,Number(r[6])))return fail_('INVALID_DAMAGE');
  // Same-day retries only; previously committed receipts remain recoverable after midnight.
  const credited=Math.min(b.damage,state.remainingHP),killed=credited>0&&credited===state.remainingHP,shards=raidShards_(credited,killed);
  sh.getRange(i+2,8,1,5).setValues([[new Date(),b.damage,credited,shards,killed]]);SpreadsheetApp.flush();
  return {ok:true,attemptId:r[0],credited,shards,killed,state:raidPublish_(db,raidSnapshot_(db,b.playerId))};
}
function doGet(e){try{const p=(e&&e.parameter)||{};if(!p.action||p.action==='health'){db_();return json_({ok:true,service:'juyeop-ranking',version:3,gearMigration:2,waveHistory:36});}const db=db_();if(p.action==='runner_board')return json_(runnerBoard41_(db,p));if(p.action==='defense_board')return json_(defenseBoard42_(db,p));if(p.action==='raid_board'){const lock=LockService.getScriptLock();if(!lock.tryLock(10000))return json_(fail_('SERVER_BUSY'));try{return json_({ok:true,state:raidSnapshot_(db,'')});}finally{lock.releaseLock();}}
  if(p.action!=='ranking')return json_(fail_('UNKNOWN_ACTION'));const ch=p.character||'all';if(ch!=='all'&&!CHARACTERS.includes(ch))return json_(fail_('INVALID_CHARACTER'));
  const users=rows_(db.getSheetByName('Users')),records=rows_(db.getSheetByName('Records')),names=new Map(users.map(r=>[String(r[0]),String(r[2])])),best=new Map();
  records.forEach(r=>{if(!names.has(String(r[0]))||(ch!=='all'&&r[1]!==ch))return;const item=Object.assign({playerId:String(r[0]),nickname:names.get(String(r[0]))},record_(r));const old=best.get(r[0]);if(!old||cmp_(item,old)<0)best.set(r[0],item);});
  const sorted=[...best.values()].sort(cmp_).slice(0,100);return json_({ok:true,character:ch,ranking:sorted.map((r,i)=>Object.assign({rank:i+1},r))});
}catch(err){console.error(err);return json_(fail_('SERVER_ERROR'));}}
function doPost(e){let b;try{b=JSON.parse(e.postData.contents);}catch(err){return json_(fail_('INVALID_JSON'));}if(!b||!identity_(b))return json_(fail_('INVALID_IDENTITY'));const lock=LockService.getScriptLock();try{if(!lock.tryLock(10000))return json_(fail_('SERVER_BUSY'));const db=db_(),us=db.getSheetByName('Users'),rs=db.getSheetByName('Records'),users=rows_(us),idx=users.findIndex(r=>r[0]===b.playerId),user=users[idx],hash=hash_(b.token);if(user&&user[1]!==hash)return json_(fail_('AUTH_FAILED'));
  if(b.action==='runner_start'||b.action==='runner_submit'){if(!user)return json_(fail_('NOT_REGISTERED'));return json_(runnerAction41_(db,b));}
  if(b.action==='defense_start'||b.action==='defense_submit'){if(!user)return json_(fail_('NOT_REGISTERED'));return json_(defenseAction42_(db,b));}
  if(b.action==='gear_claim_v1'||b.action==='gear_ack_v1'){
    if(!user)return json_(fail_('NOT_REGISTERED'));
    return json_(jyGearAction1(db,b));
  }
  if(b.action==='register'||b.action==='rename'){if(b.action==='rename'&&!user)return json_(fail_('NOT_REGISTERED'));if(b.action==='register'&&user)return json_({ok:true,nickname:user[2]});const n=nick_(b.nickname);if(!n)return json_(fail_('INVALID_NICKNAME'));const key=n.toLowerCase();if(users.some(r=>r[0]!==b.playerId&&r[3]===key))return json_(fail_('NICKNAME_TAKEN'));if(user)us.getRange(idx+2,3,1,2).setValues([[n,key]]);else us.appendRow([b.playerId,hash,n,key,new Date()]);return json_({ok:true,nickname:n});}
  if(b.action==='attendance_checkin'){
    if(!user)return json_(fail_('NOT_REGISTERED'));
    const day=raidDay_();
    if(us.getMaxColumns()<7)us.insertColumnsAfter(us.getMaxColumns(),7-us.getMaxColumns());
    const headers=us.getRange(1,6,1,2);const h=headers.getValues()[0];
    if((h[0]&&h[0]!=='lastAttendanceKST')||(h[1]&&h[1]!=='lastAttendanceAt'))return json_(fail_('ATTENDANCE_COLUMNS_CONFLICT'));
    if(!h[0]||!h[1])headers.setValues([['lastAttendanceKST','lastAttendanceAt']]).setFontWeight('bold');
    if(raidRowDay_(user[5])!==day){us.getRange(idx+2,6).setNumberFormat('@').setValue(day);us.getRange(idx+2,7).setValue(new Date());SpreadsheetApp.flush();}
    return json_({ok:true,day,completed:true});
  }
  if(['wave_period_status','reward_claim','reward_ack','raid_status','raid_start','raid_submit'].includes(b.action)){
    if(!user)return json_(fail_('NOT_REGISTERED'));
    if(b.rewardVersion!==2||!rewardDeviceValid_(b.deviceId))return json_(fail_('CLIENT_UPDATE_REQUIRED'));
    rewardClaimSetup_(db);
    if(b.action==='reward_claim'||b.action==='reward_ack')return json_(rewardClaimAction_(db,b));
    if(b.action==='wave_period_status'){
      const v=wavePeriodStatus_(db,b.playerId);rewardImportLegacy_(db,b,v.rewards);v.rewards=rewardDecorate_(db,b,v.rewards);return json_(v);
    }
    const out=raidAction_(db,b,users);if(out.ok&&out.state){rewardImportLegacy_(db,b,out.state.rewards);out.state.rewards=rewardDecorate_(db,b,out.state.rewards);}return json_(out);
  }
  if(b.action!=='submit')return json_(fail_('UNKNOWN_ACTION'));if(!user)return json_(fail_('NOT_REGISTERED'));const epoch=PropertiesService.getScriptProperties().getProperty('RANKING_EPOCH');if(epoch&&b.rankingEpoch!==epoch)return json_(fail_('RANKING_VERSION_EXPIRED'));if(!CHARACTERS.includes(b.character)||!int_(b.wave,1,10000)||!int_(b.time,0,864000)||!int_(b.level,1,100000)||!int_(b.kills,0,10000000))return json_(fail_('INVALID_SCORE'));
  wavePeriodRecord_(db,b);
  const scores=rows_(rs),ri=scores.findIndex(r=>r[0]===b.playerId&&r[1]===b.character),prev=ri<0?null:record_(scores[ri]),better=!prev||cmp_(b,prev)<0;waveRunHistory36_(db,b,user[2],better);if(better){const row=[b.playerId,b.character,b.wave,b.time,b.level,b.kills,new Date(),waveKit32_(rs,8,b.loadout)];if(ri<0)rs.appendRow(row);else rs.getRange(ri+2,1,1,row.length).setValues([row]);}return json_({ok:true,newBest:better});
}catch(err){console.error(err);return json_(fail_('SERVER_ERROR'));}finally{if(lock.hasLock()){try{SpreadsheetApp.flush();}finally{lock.releaseLock();}}}}

// Restore ONLY the three reported failed entry attempts, if still unfinished.
function recoverFailedRaidEntries(){
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{const sh=db_().getSheetByName('RaidAttempts'),all=rows_(sh),prefixes=['35ccb5b0-888b-','8b7db98e-eedc-','fd6f022b-a8ea-'];
 const hits=all.map((r,i)=>({r,i})).filter(x=>prefixes.some(p=>String(x.r[0]).startsWith(p))&&raidRowDay_(x.r[3])==='2026-11-27'&&String(x.r[2]).startsWith('0106e56c-33ce-')&&!x.r[7]&&Date.now()-new Date(x.r[5]).getTime()>180000);
 for(const x of hits.reverse())sh.deleteRow(x.i+2);
 SpreadsheetApp.flush();console.log('Recovered failed entries: '+hits.length);
 }finally{lock.releaseLock();}
}

function recoverRaidToday() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = db_().getSheetByName('RaidAttempts');
    const all = rows_(sh);
    let count = 0;

    for (let i = all.length - 1; i >= 0; i--) {
      const r = all[i];

      if (
        r[1] === raidIdFor_(raidDay_()) &&
        raidRowDay_(r[3]) === raidDay_() &&
        String(r[2]).startsWith('0106e56c-33ce-') &&
        !r[7] &&
        Date.now() - new Date(r[5]).getTime() > 180000
      ) {
        sh.deleteRow(i + 2);
        count++;
      }
    }

    SpreadsheetApp.flush();
    console.log('Recovered: ' + count);
  } finally {
    lock.releaseLock();
  }
}


// ===== Account-level reward claims v2 =====
// Only rank chest / daily raid rank rewards. All calls run under doPost's script lock.
const REWARD_CLAIM_HEADERS=['rewardId','playerId','deviceId','payload','reservedAt','ackAt'];
function rewardClaimSetup_(db){
  ensureSheet_(db,'RewardClaims',REWARD_CLAIM_HEADERS);
  const p=PropertiesService.getScriptProperties();
  if(!p.getProperty('REWARD_CLAIM_CUTOVER'))p.setProperty('REWARD_CLAIM_CUTOVER',String(Date.now()));
}
function setupRewardClaims(){const lock=LockService.getScriptLock();lock.waitLock(10000);try{const db=db_();wavePeriodSheets_(db);rewardClaimSetup_(db);SpreadsheetApp.flush();console.log('Reward claims v2 ready. Existing unverified rewards held.');}finally{lock.releaseLock();}}
function rewardDeviceValid_(id){return typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);}
function rewardClaims_(db){return rows_(db.getSheetByName('RewardClaims'));}
function rewardSources_(db,playerId){
  const w=wavePeriodStatus_(db,playerId).rewards, r=raidSnapshot_(db,playerId).rewards;
  return w.concat(r);
}
function rewardLookup_(db,playerId,id){
  const rewards=id.startsWith('daily:')?raidSnapshot_(db,playerId).rewards:id.startsWith('wave:')?wavePeriodStatus_(db,playerId).rewards:[];
  return rewards.find(r=>r.id===id)||null;
}
function rewardWasLegacy_(r){const cutoff=Number(PropertiesService.getScriptProperties().getProperty('REWARD_CLAIM_CUTOVER'));const t=Number(r.settledAt);return !Number.isFinite(t)||t<=0||t<cutoff;}
function rewardOld_(r){return rewardWasLegacy_(r)&&PropertiesService.getScriptProperties().getProperty('REWARD_LEGACY_APPROVED:'+r.id)!=='1';}
function rewardAppend_(db,b,r,device,payload,done){
  const sh=db.getSheetByName('RewardClaims'),now=new Date();
  sh.appendRow([r.id,b.playerId,device,JSON.stringify(payload),now,done?now:'']);SpreadsheetApp.flush();
}
// Old client receipts are accepted only for this authenticated owner's reward IDs.
// They can mark a reward consumed, never generate equipment or currency.
function rewardImportLegacy_(db,b,rewards){
  const ids=new Set(Array.isArray(b.legacyReceipts)?b.legacyReceipts.filter(x=>typeof x==='string').slice(0,2000):[]);
  if(!ids.size)return;
  const seen=new Set(rewardClaims_(db).map(r=>String(r[0])));
  for(const r of rewards){if(ids.has(r.id)&&rewardWasLegacy_(r)&&!seen.has(r.id)){rewardAppend_(db,b,r,'legacy',null,true);seen.add(r.id);}}
}
function rewardDecorate_(db,b,rewards){
  const m=new Map(rewardClaims_(db).map(r=>[String(r[0]),r]));
  return rewards.map(r=>{const c=m.get(r.id);const claimState=c?(c[5]?'claimed':String(c[2])===b.deviceId?'reserved':'other_device'):rewardOld_(r)?'legacy_hold':'available';return {...r,claimState};});
}
function rewardPayload_(r){
  if(r.id.startsWith('daily:'))return {kind:'raid',shards:r.shards,stones:r.stones};
  const pool=['crit','def','reload','ult'],options=[];
  for(let i=0;i<Math.max(0,r.grade-1);i++){const key=pool.splice(Math.floor(Math.random()*pool.length),1)[0];options.push({key,value:Math.round(1+r.grade*.5+Math.random()*2)*.01});}
  // 2026-11-29 장비 개편: 4부위 모두 공용 75% / 전용 25% (11명 균등). 전용 캐릭터는 보상 id 로 결정 → 게임(gearOwnerFromId)·WavePeriodRewards 행과 항상 같음
  const owner=wprGearOwner_(r.id);
  return {kind:'wave',item:{id:'reward:'+r.id,slot:r.slot,grade:r.grade,lv:0,options,gv:2,...(owner?{weaponChar:owner}:{})}};
}
function rewardClaimAction_(db,b){
  if(typeof b.rewardId!=='string'||b.rewardId.length>120)return fail_('INVALID_REWARD');
  const r=rewardLookup_(db,b.playerId,b.rewardId);if(!r)return fail_('REWARD_NOT_FOUND');
  rewardImportLegacy_(db,b,[r]);
  const sh=db.getSheetByName('RewardClaims'),all=rewardClaims_(db),i=all.findIndex(x=>String(x[0])===r.id),c=all[i];
  if(c){
    if(String(c[1])!==b.playerId)return fail_('REWARD_NOT_FOUND');
    if(c[5])return {ok:true,claimState:'claimed'};
    if(String(c[2])!==b.deviceId)return fail_('REWARD_OTHER_DEVICE');
    if(b.action==='reward_ack'){sh.getRange(i+2,6).setValue(new Date());SpreadsheetApp.flush();return {ok:true,claimState:'claimed'};}
    return {ok:true,claimState:'reserved',payload:JSON.parse(c[3])};
  }
  if(b.action==='reward_ack')return fail_('REWARD_NOT_RESERVED');
  if(rewardOld_(r))return fail_('REWARD_LEGACY_HOLD');
  const payload=rewardPayload_(r);rewardAppend_(db,b,r,b.deviceId,payload,false);
  return {ok:true,claimState:'reserved',payload};
}
// ADMIN ONLY: release a specific legacy reward after verifying it was never received on any device.
// Run from editor through a temporary wrapper with the exact reward ID; never expose via doPost.
function releaseVerifiedLegacyReward_(rewardId){
 const lock=LockService.getScriptLock();lock.waitLock(10000);try{
  const db=db_();rewardClaimSetup_(db);if(rewardClaims_(db).some(r=>String(r[0])===rewardId))throw new Error('ALREADY_RESERVED_OR_CLAIMED');
  const wave=rewardId.startsWith('wave:'),sh=db.getSheetByName(wave?'WavePeriodRewards':'RaidDailyRewards'),a=rows_(sh),i=a.findIndex(r=>String(r[0])===rewardId);if(i<0)throw new Error('REWARD_NOT_FOUND');
  // Keep original settlement timestamp: use a separate approval property.
  PropertiesService.getScriptProperties().setProperty('REWARD_LEGACY_APPROVED:'+rewardId,'1');
 }finally{lock.releaseLock();}
}






// ADMIN ONLY: run once from the Apps Script editor. No public API route.
function grantTongkwiShards20261201(){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const db=db_(), users=rows_(db.getSheetByName('Users'));
    const matches=users.filter(r=>String(r[2]).normalize('NFKC').trim()==='통퀴');
    if(matches.length!==1)throw new Error('EXPECTED_ONE_TONGKWI_ACCOUNT: '+matches.length);
    const id=String(matches[0][0]),rewardId='daily:admin:2026-12-01:tongkwi-shards100:'+id;
    const sh=db.getSheetByName('RaidDailyRewards');
    if(!sh)throw new Error('RAID_NOT_SETUP');
    if(rows_(sh).some(r=>String(r[0])===rewardId)){console.log('이미 지급 등록됨');return;}
    sh.appendRow([rewardId,'2026-12-01',id,0,0,100,0,0,new Date()]);
    SpreadsheetApp.flush();console.log('통퀴: 조각 100개 보상 등록 완료');
  }finally{lock.releaseLock();}
}

// Explicit admin-only editor operation. Does not expose a public destructive endpoint.
function resetRenewalWaveRanking20261215(){
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  const db=db_(),props=PropertiesService.getScriptProperties(),marker='RENEWAL_WAVE_RESET_20261215';
  if(props.getProperty(marker))throw Error('Already reset; refusing a second reset');
  wavePeriodSheets_(db);wavePeriodStatus_(db,''); // settle earlier periods before clearing anything
  const rs=db.getSheetByName('Records'),ps=db.getSheetByName('WavePeriodRecords'),current=wavePeriodKey_(new Date());
  const stamp=Utilities.formatDate(new Date(),'Asia/Seoul','yyyyMMdd_HHmmss');
  rs.copyTo(db).setName('Archive_Records_'+stamp);ps.copyTo(db).setName('Archive_WavePeriod_'+stamp);
  const n=Math.max(0,rs.getLastRow()-1);if(n)rs.getRange(2,1,n,rs.getLastColumn()).clearContent();
  const rows=rows_(ps);let removed=0;for(let i=rows.length-1;i>=0;i--)if(raidRowDay_(rows[i][0])===current){ps.deleteRow(i+2);removed++;}
  // Match currently deployed client epoch. Separate epoch migration needs coordinated client/server release.
  props.setProperty('RANKING_EPOCH','season3-1201');props.setProperty(marker,new Date().toISOString());SpreadsheetApp.flush();
  console.log(JSON.stringify({ok:true,recordsRemoved:n,currentPeriodRecordsRemoved:removed,period:current,epoch:'season3-1201',usersRaidAndRewardHistoryPreserved:true}));
 }finally{lock.releaseLock();}
}

// Store the exact best score kit, and keep all accepted normal runs in a separate private sheet.
function cleanWaveKit36_(kit){
 const clean=v=>typeof v==='string'?v.replace(/[^가-힣ㄱ-ㅎa-zA-Z0-9 +·()._-]/g,'').trim().slice(0,80):'';
 const list=(v,n)=>Array.isArray(v)?v.slice(0,n).map(clean).filter(Boolean):[];
 if(!kit||typeof kit!=='object')return null;
 const weapon=clean(kit.weapon);
 if(!weapon||!Array.isArray(kit.aux))return null;
 const out={weapon,aux:list(kit.aux,24)};
 if(kit.v===35&&int_(kit.level,1,100000)&&int_(kit.stage,1,10000)&&int_(kit.ms,0,864000000)&&Array.isArray(kit.gear)&&kit.gear.length===4){
  const slots=['무기','방어구','신발','장신구'];
  const gear=kit.gear.map((g,i)=>({slot:slots[i],name:clean(g&&g.name),grade:clean(g&&g.grade),plus:g&&int_(g.plus,0,1000)?g.plus:null}));
  if(gear.every(g=>g.name))Object.assign(out,{v:35,actor:clean(kit.actor),level:kit.level,stage:kit.stage,ms:kit.ms,gear,cards:list(kit.cards,120)});
 }
 return out;
}
function waveKit32_(sheet,col,kit){
 const cell=sheet.getRange(1,col);
 if(cell.isBlank())cell.setValue('loadout');
 else if(cell.getValue()!=='loadout')throw Error('Unexpected wave header');
 const out=cleanWaveKit36_(kit);
 return out?JSON.stringify(out):'';
}
function readWaveKit32_(v){try{return v?JSON.parse(v):null;}catch(e){return null;}}
// NOT returned by either public ranking endpoint. Called under the existing script lock.
function waveRunHistory36_(db,b,nickname,newBest){
 const headers=['runId','receivedAt','playedAt','epoch','playerId','nickname','character','wave','timeSeconds','level','kills','newBest','weapon','armor','shoes','accessory','aux','loadout'];
 const name='WaveRunHistory';
 ensureSheet_(db,name,headers);
 const sh=db.getSheetByName(name), at=int_(b.at,1000000000000,4102444800000)?b.at:null;
 const id=b.playerId+':'+b.character+':'+(at===null?Utilities.getUuid():at);
 const count=sh.getLastRow()-1;
 if(count>0&&sh.getRange(2,1,count,1).createTextFinder(id).matchEntireCell(true).findNext())return;
 const kit=cleanWaveKit36_(b.kit35)||cleanWaveKit36_(b.loadout);
 const label=i=>{const g=kit&&kit.gear&&kit.gear[i];return g?g.name+(g.plus===null?'':' · '+g.grade+' +'+g.plus):i===0&&kit?kit.weapon:'';};
 sh.appendRow([id,new Date(),at===null?'':new Date(at),String(b.rankingEpoch||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64),b.playerId,nickname,b.character,b.wave,b.time,b.level,b.kills,!!newBest,label(0),label(1),label(2),label(3),kit?kit.aux.join(' / '):'',kit?JSON.stringify(kit):'']);
}

