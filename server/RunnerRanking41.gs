// Campus Rush R41: isolated best-score leaderboard; no wave/raid/reward mutation.
// Add to the LIVE Apps Script project without replacing its existing Code.gs.
const RUNNER41_CHARACTERS=['donggi','hyeongon','eunsuk','giseop','sanghun','gyeongsu','jeongyong','jaehan','gyeongchan','daegeon','fallen','jiyoung','yungon'];
const RUNNER41_ATTEMPTS='RunnerAttempts41',RUNNER41_RECORDS='RunnerRecords41';
const RUNNER41_AHEAD=['playerId','attemptId','character','startedAt','finishedAt'];
const RUNNER41_RHEAD=['playerId','character','score','distance','pills','kills','durationMs','updatedAt'];
function runnerRows41_(db,name){const s=db.getSheetByName(name);return s?rows_(s):[];}
function runnerBoard41_(db,p){
  const names=new Map(rows_(db.getSheetByName('Users')).map(r=>[String(r[0]),String(r[2])]));
  const records=runnerRows41_(db,RUNNER41_RECORDS).filter(r=>names.has(String(r[0]))&&RUNNER41_CHARACTERS.includes(r[1])&&Number.isFinite(Number(r[2])));
  records.sort((a,b)=>Number(b[2])-Number(a[2])||Number(b[3])-Number(a[3])||new Date(a[7]).getTime()-new Date(b[7]).getTime()||String(a[0]).localeCompare(String(b[0])));
  return {ok:true,version:1,ranking:records.slice(0,100).map((r,i)=>({rank:i+1,nickname:names.get(String(r[0])),character:r[1],score:Number(r[2]),distance:Number(r[3]),mine:String(r[0])===String(p.playerId||'')}))};
}
// Must be called after existing identity/token checks, inside doPost's existing ScriptLock.
function runnerAction41_(db,b){
  if(!RUNNER41_CHARACTERS.includes(b.character))return fail_('INVALID_CHARACTER');
  ensureSheet_(db,RUNNER41_ATTEMPTS,RUNNER41_AHEAD);
  const a=db.getSheetByName(RUNNER41_ATTEMPTS),attempts=rows_(a),ai=attempts.findIndex(r=>String(r[0])===b.playerId);
  if(b.action==='runner_start'){
    const id=Utilities.getUuid(),date=new Date(),rec=[b.playerId,id,b.character,date,''];
    if(ai<0)a.appendRow(rec);else{
      if(!attempts[ai][4]&&date.getTime()-new Date(attempts[ai][3]).getTime()<1500)return fail_('RUNNER_RATE_LIMIT');
      a.getRange(ai+2,1,1,rec.length).setValues([rec]);
    }
    return {ok:true,version:1,attemptId:id};
  }
  if(b.action!=='runner_submit'||ai<0)return fail_('RUNNER_ATTEMPT_REQUIRED');
  const attempt=attempts[ai];
  if(String(attempt[1])!==b.attemptId||String(attempt[2])!==b.character)return fail_('RUNNER_ATTEMPT_INVALID');
  if(attempt[4])return {ok:true,version:1,duplicate:true};
  const nums=['score','distance','pills','kills','durationMs'];
  if(nums.some(k=>!Number.isSafeInteger(b[k])||b[k]<0))return fail_('INVALID_SCORE');
  const elapsed=Date.now()-new Date(attempt[3]).getTime(),seconds=b.durationMs/1000,d=b.distance;
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>86400000||b.durationMs>elapsed+3500||d>60*seconds+12||b.pills>Math.ceil(d*.85)+16||b.kills>Math.ceil(d/5)+10||b.score<Math.max(0,d*2)||b.score>d*2+2+10*b.pills+190*b.kills+25*(Math.ceil(d/4)+20))return fail_('INVALID_SCORE');
  ensureSheet_(db,RUNNER41_RECORDS,RUNNER41_RHEAD);
  const rs=db.getSheetByName(RUNNER41_RECORDS),records=rows_(rs),ri=records.findIndex(r=>String(r[0])===b.playerId);
  const rec=[b.playerId,b.character,b.score,b.distance,b.pills,b.kills,b.durationMs,new Date()];
  if(ri<0)rs.appendRow(rec);else if(b.score>Number(records[ri][2])||(b.score===Number(records[ri][2])&&d>Number(records[ri][3])))rs.getRange(ri+2,1,1,rec.length).setValues([rec]);
  a.getRange(ai+2,5).setValue(new Date());
  SpreadsheetApp.flush();
  return {ok:true,version:1};
}
