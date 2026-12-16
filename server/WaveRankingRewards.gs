// Add to the existing Apps Script project as WaveRankingRewards.gs.
// Integration: in authenticated doPost, before the submit-only check:
// if(b.action==='wave_period_status'){if(!user)return json_(fail_('NOT_REGISTERED'));return json_(wavePeriodStatus_(db,b.playerId));}
// In validated submit branch, after score validation and before returning success:
// wavePeriodRecord_(db,b); // do this for EVERY valid submit, not only a new lifetime best
// Both hooks must run under the existing script lock. Do not reset Records.
const WPR_HEADERS=['period','playerId','character','wave','time','level','kills','updatedAt','loadout'];
const WPR_REWARD_HEADERS=['id','period','playerId','rank','grade','slot','character','settledAt'];
const WPR_GEAR_CHARS=['suit','summoner','support','runner','octo','stripe','bear','soccer','fallen_support','gyeongchan','yungon','daegeon','jiyoung'];
// 2026-12-02 대건·지영 추가: 기간이 WPR_GEAR_CHARS_V2_FROM 이전인 보상 id 는 추가 전 11명 목록 (게임 index.html gearOwnerList 와 같은 규칙)
const WPR_GEAR_CHARS_V1=WPR_GEAR_CHARS.filter(k=>k!=='daegeon'&&k!=='jiyoung'),WPR_GEAR_CHARS_V2_FROM='2026-12-06';
function wprGearList_(id){const m=/^wave:(\d{4}-\d{2}-\d{2}):/.exec(String(id));return m&&m[1]>=WPR_GEAR_CHARS_V2_FROM?WPR_GEAR_CHARS:WPR_GEAR_CHARS_V1;}
function wprHash_(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}h^=h>>>16;h=Math.imul(h,0x45d9f3b)>>>0;h^=h>>>16;return h>>>0;}
function wprGearOwner_(id){const a=wprHash_('battlelab.gearOwner.v1|'+id),b=wprHash_('battlelab.gearOwnerChar.v1|'+id);const L=wprGearList_(id);return (a%100000)/100000<0.25?L[b%L.length]:'';}
const WPR_WEIGHTS=[[5,20,40,28,7],[10,25,35,25,5],[15,30,30,22,3]];
function wavePeriodBaseKey_(now){
 const k=new Date(now.getTime()+9*3600000),d=k.getUTCDay();
 k.setUTCHours(0,0,0,0);k.setUTCDate(k.getUTCDate()-(d<4?d:d-4));
 return k.toISOString().slice(0,10);
}
// 2026-12-01 웨이브 시즌 조기 초기화: WAVE_PERIOD_FLOOR(다음 기간 시작일)보다 이른 기간은 그 기간으로 합침
// → 조기 정산한 기간은 '끝난 기간'이 되어 기존 규칙으로 정산되고, 초기화 후 기록은 다음 기간에 들어감
function wavePeriodKey_(now){
 const k=wavePeriodBaseKey_(now),f=PropertiesService.getScriptProperties().getProperty('WAVE_PERIOD_FLOOR');
 return f&&k<f?f:k;
}
function wavePeriodSheets_(db){
 ensureSheet_(db,'WavePeriodRecords',WPR_HEADERS);
 ensureSheet_(db,'WavePeriodRewards',WPR_REWARD_HEADERS);
}
function wavePeriodRecord_(db,b){
 wavePeriodSheets_(db);
 if(b.wave<1)return;
 const key=wavePeriodKey_(new Date()),sh=db.getSheetByName('WavePeriodRecords'),rows=rows_(sh);
 const i=rows.findIndex(r=>raidRowDay_(r[0])===key&&String(r[1])===b.playerId);
 const old=i<0?null:{wave:Number(rows[i][3]),kills:Number(rows[i][6])};
 if(old&&cmp_(b,old)>=0)return;
 const row=[key,b.playerId,b.character,b.wave,b.time,b.level,b.kills,new Date(),waveKit32_(sh,9,b.loadout)];
 const n=i<0?sh.getLastRow()+1:i+2;
 sh.getRange(n,1).setNumberFormat('@');sh.getRange(n,1,1,row.length).setValues([row]);
}
function wavePeriodRank_(rows,key,names){
 return rows.filter(r=>raidRowDay_(r[0])===key&&names.has(String(r[1]))).map(r=>({playerId:String(r[1]),nickname:names.get(String(r[1])),character:r[2],wave:Number(r[3]),time:Number(r[4]),level:Number(r[5]),kills:Number(r[6]),loadout:readWaveKit32_(r[8])})).sort((a,b)=>cmp_(a,b)||a.playerId.localeCompare(b.playerId)).map((r,i)=>Object.assign({rank:i+1},r));
}
function wavePeriodGrade_(rank,u){
 const weights=WPR_WEIGHTS[rank===1?0:rank<=3?1:2];let sum=0;
 for(let i=0;i<weights.length;i++){sum+=weights[i];if(u*100<sum)return i;}return 4;
}
function wavePeriodStatus_(db,playerId){
 wavePeriodSheets_(db);
 const key=wavePeriodKey_(new Date()),records=rows_(db.getSheetByName('WavePeriodRecords')),sh=db.getSheetByName('WavePeriodRewards'),old=rows_(sh);
 const names=new Map(rows_(db.getSheetByName('Users')).map(r=>[String(r[0]),String(r[2])]));
 const seen=new Set(old.map(r=>String(r[0]))),added=[];
 const periods=[...new Set(records.map(r=>raidRowDay_(r[0])))].filter(k=>k<key);
 for(const period of periods){
  for(const r of wavePeriodRank_(records,period,names)){
   const id='wave:'+period+':'+r.playerId;if(seen.has(id))continue;
   const grade=wavePeriodGrade_(r.rank,Math.random()),slot=Math.floor(Math.random()*4);
   // 2026-11-29 장비 개편: 4부위 모두 공용 75% / 전용 25% (11명 균등, 순위 캐릭터 가중치 없음). character 열 = 전용 캐릭터 (공용이면 빈칸)
   // 게임(index.html gearOwnerFromId)과 같은 결정적 계산 → 서버 행과 게임 지급 결과가 항상 같음
   const owner=wprGearOwner_(id);
   added.push([id,period,r.playerId,r.rank,grade,slot,owner,new Date()]);seen.add(id);
  }
 }
 if(added.length){const n=sh.getLastRow()+1;sh.getRange(n,2,added.length,1).setNumberFormat('@');sh.getRange(n,1,added.length,WPR_REWARD_HEADERS.length).setValues(added);SpreadsheetApp.flush();}
 const rewards=old.concat(added).filter(r=>String(r[2])===playerId).map(r=>({id:String(r[0]),period:raidRowDay_(r[1]),rank:Number(r[3]),grade:Number(r[4]),slot:Number(r[5]),character:String(r[6]||''),settledAt:r[7] instanceof Date?r[7].getTime():typeof r[7]==='number'?r[7]:Date.parse(String(r[7]||''))}));
 return {ok:true,version:2,period:key,ranking:wavePeriodRank_(records,key,names).slice(0,100),rewards};
}
function refreshWavePeriodRewards(){
 const lock=LockService.getScriptLock();lock.waitLock(10000);try{wavePeriodStatus_(db_(),'');}finally{lock.releaseLock();}
}
