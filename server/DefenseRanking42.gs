// Pokemon Defense R42: isolated best-score leaderboard; no wave/raid/runner mutation.
// Add to the LIVE Apps Script project alongside Code.gs and RunnerRanking41.gs.
const DEFENSE42_MODES=['path','loop','coop'];
const DEFENSE42_ATTEMPTS='DefenseAttempts42',DEFENSE42_RECORDS='DefenseRecords42';
const DEFENSE42_AHEAD=['playerId','attemptId','mode','startedAt','finishedAt'];
const DEFENSE42_RHEAD=['playerId','mode','wave','kills','score','durationMs','updatedAt'];

function defenseRows42_(db,name){const s=db.getSheetByName(name);return s?rows_(s):[];}

function defenseBoard42_(db,p){
  const names=new Map(rows_(db.getSheetByName('Users')).map(r=>[String(r[0]),String(r[2])]));
  const records=defenseRows42_(db,DEFENSE42_RECORDS).filter(r=>names.has(String(r[0]))&&DEFENSE42_MODES.includes(r[1])&&Number.isFinite(Number(r[4])));
  records.sort((a,b)=>Number(b[4])-Number(a[4])||Number(b[2])-Number(a[2])||Number(b[3])-Number(a[3])||new Date(a[6]).getTime()-new Date(b[6]).getTime()||String(a[0]).localeCompare(String(b[0])));
  return {
    ok:true,
    version:1,
    ranking:records.slice(0,100).map((r,i)=>({
      rank:i+1,
      nickname:names.get(String(r[0])),
      mode:r[1],
      wave:Number(r[2]),
      kills:Number(r[3]),
      score:Number(r[4]),
      mine:String(r[0])===String(p.playerId||'')
    }))
  };
}

// Must be called after existing identity/token checks, inside doPost's existing ScriptLock.
function defenseAction42_(db,b){
  const mode=DEFENSE42_MODES.includes(b.mode)?b.mode:'path';
  ensureSheet_(db,DEFENSE42_ATTEMPTS,DEFENSE42_AHEAD);
  const a=db.getSheetByName(DEFENSE42_ATTEMPTS),attempts=rows_(a),ai=attempts.findIndex(r=>String(r[0])===b.playerId);
  if(b.action==='defense_start'){
    const id=Utilities.getUuid(),date=new Date(),rec=[b.playerId,id,mode,date,''];
    if(ai<0)a.appendRow(rec);else{
      if(!attempts[ai][4]&&date.getTime()-new Date(attempts[ai][3]).getTime()<1500)return fail_('DEFENSE_RATE_LIMIT');
      a.getRange(ai+2,1,1,rec.length).setValues([rec]);
    }
    return {ok:true,version:1,attemptId:id};
  }
  if(b.action!=='defense_submit'||ai<0)return fail_('DEFENSE_ATTEMPT_REQUIRED');
  const attempt=attempts[ai];
  if(String(attempt[1])!==b.attemptId)return fail_('DEFENSE_ATTEMPT_INVALID');
  if(attempt[4])return {ok:true,version:1,duplicate:true};
  const wave=Number(b.wave),kills=Number(b.kills),durationMs=Number(b.durationMs);
  if(![wave,kills,durationMs].every(v=>Number.isSafeInteger(v)&&v>=0)||wave<1||wave>200||kills>50000)return fail_('INVALID_SCORE');
  const elapsed=Date.now()-new Date(attempt[3]).getTime();
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>86400000||durationMs>elapsed+5000)return fail_('INVALID_SCORE');
  const score=wave*1000+kills*10;
  ensureSheet_(db,DEFENSE42_RECORDS,DEFENSE42_RHEAD);
  const rs=db.getSheetByName(DEFENSE42_RECORDS),records=rows_(rs),ri=records.findIndex(r=>String(r[0])===b.playerId);
  const rec=[b.playerId,mode,wave,kills,score,durationMs,new Date()];
  if(ri<0)rs.appendRow(rec);
  else if(score>Number(records[ri][4])||(score===Number(records[ri][4])&&wave>Number(records[ri][2])))rs.getRange(ri+2,1,1,rec.length).setValues([rec]);
  a.getRange(ai+2,5).setValue(new Date());
  SpreadsheetApp.flush();
  return {ok:true,version:1,score};
}
