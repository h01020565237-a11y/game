// Shared v1 quote. Do not use old shards (raid fragments) as new refining currency.
function jyGearQuote1(items) {
  if (!Array.isArray(items) || !items.length || items.length>20000) throw Error('INVALID_BAG');
  const gold=[100,180,300,450,650,900,1250,1700,2300,3100], stones=[1,2,3,5,7,10,14,19,25,32];
  const result={count:items.length,baseGold:0,upgradeGold:0,stones:0,mats:[0,0,0],held:[0,0],heldExclusive:[0,0],exclusiveReview:0};
  const ids=new Set();
  for(const row of items){
    if(!Array.isArray(row)||row.length!==5)throw Error('INVALID_ITEM');
    const [id,slot,g,lv,ex]=row;
    if(typeof id!=='string'||!id||id.length>256||ids.has(id)||![slot,g,lv].every(Number.isInteger)||slot<0||slot>3||g<0||g>5||lv<0||lv>10||typeof ex!=='boolean')throw Error('INVALID_ITEM');
    ids.add(id);
    for(let l=0;l<lv;l++){result.upgradeGold+=gold[l];result.stones+=stones[l];}
    if(g>=4){result.held[g-4]++;if(ex)result.heldExclusive[g-4]++;continue}
    const mul=ex&&slot!==0&&g>=2?1.5:1;
    if(ex&&mul===1)result.exclusiveReview++;
    result.baseGold+=[300,800,2000,4500][g]*mul;
    if(g)result.mats[g-1]+=[0,6,8,10][g]*mul;
  }
  return result;
}
// Only call inside doPost after authentication and under its script lock.
function jyGearAction1(db,b){
  if(!rewardDeviceValid_(b.ticket))return fail_('BAD_TICKET');
  const key='gear-v1:'+b.playerId, ticket=hash_(b.ticket);
  const name='GearMigrationV1',head=['key','ticketHash','sourceHash','quote','reservedAt','ackAt'];
  let sheet=db.getSheetByName(name);
  if(!sheet){sheet=db.insertSheet(name);sheet.appendRow(head);SpreadsheetApp.flush();}
  if(sheet.getRange(1,1,1,6).getValues()[0].join('|')!==head.join('|'))return fail_('GEAR_SCHEMA');
  const rows=rows_(sheet);if(b.phase===2)return jyPhase2(sheet,rows,b,ticket);
  const i=rows.findIndex(r=>r[0]===key), r=rows[i];
  if(r&&r[1]!==ticket)return fail_('GEAR_RESERVED');
  if(b.action==='gear_ack_v1'){
    if(!r)return fail_('NO_RESERVATION');
    if(!r[5])sheet.getRange(i+2,6).setValue(new Date());
    return {ok:true,key};
  }
  if(r&&r[5])return fail_('GEAR_DONE');
  let quote;
  try{quote=jyGearQuote1(b.items)}catch(e){return fail_('INVALID_BAG')}
  const digest=hash_(JSON.stringify(b.items));
  if(r&&r[2]!==digest)return fail_('GEAR_CHANGED');
  if(!r)sheet.appendRow([key,ticket,digest,JSON.stringify(quote),new Date(),'']);
  return {ok:true,key,quote:r?JSON.parse(r[3]):quote};
}
// v1 already refunded every upgrade. Only the two withheld base values are due.
function jyExtra2(q){
  const [legend,raid]=q.held;
  return {gold:7000*legend+9500*raid,hero:12*legend+14*raid};
}
function jyPhase2(sheet,rows,b,ticket){
  const key='gear-v2:'+b.playerId;
  const idx=rows.findIndex(row=>row[0]===key),r=rows[idx];
  if(r&&r[1]!==ticket)return fail_('GEAR_RESERVED');
  if(b.action==='gear_ack_v1'){
    if(!r)return fail_('NO_RESERVATION');
    if(!r[5])sheet.getRange(idx+2,6).setValue(new Date());
    return {ok:true,key};
  }
  if(r&&r[5])return fail_('GEAR_DONE');
  const base=rows.find(row=>row[0]==='gear-v1:'+b.playerId);
  if(!base||!base[5]||!rewardDeviceValid_(b.previous)||hash_(b.previous)!==base[1])return fail_('NO_BASE');
  if(hash_(JSON.stringify(b.items))!==base[2])return fail_('GEAR_CHANGED');
  const extra=jyExtra2(JSON.parse(base[3]));
  if(!r)sheet.appendRow([key,ticket,base[2],JSON.stringify(extra),new Date(),'']);
  return {ok:true,key,extra:r?JSON.parse(r[3]):extra};
}
