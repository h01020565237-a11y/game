// ===== 웨이브 랭킹 시즌 초기화 (전투 개편, 2026-12-03 00:00 KST) =====
// 같은 Apps Script 프로젝트에 WaveSeasonReset.gs 로 추가. 게임(index.html)의 WAVE_RESET_AT·WAVE_EPOCH_NEW 와 같은 값이어야 함.
//
// 순서 (runWaveSeasonReset 한 번에, 스크립트 잠금 안에서 실행 → 도중에 기록 등록이 끼어들지 않음)
//   1) 백업: 스프레드시트 전체를 Drive 에 사본으로 복사하고 시트별 행 수가 같은지 확인
//   2) 정산: 기존 규칙 그대로 wavePeriodStatus_ 를 호출해 끝난 기간 랭킹 보상(장비 상자)을 지급
//   3) 검증: 끝난 기간에 기록이 있는 모든 등록 유저에게 보상 행이 있고, 같은 보상 id 가 두 번 없는지 확인
//   4) 초기화: Records(역대·캐릭터별 랭킹)와 끝난 기간의 WavePeriodRecords 만 비움. RANKING_EPOCH 를 새 시즌으로
// 검증이 하나라도 실패하면 아무것도 지우지 않고 에러로 멈춤 (보상은 이미 지급된 상태로 남고, 다시 실행해도 중복 지급 없음)
//
// 건드리지 않는 시트: Users, WavePeriodRewards, RaidDailyRewards, RewardClaims, Raid* (레이드 기록·보상·미수령 보상 전부)
// 영입·업적·장비·골드·스킬 강화는 서버가 아니라 각 기기 저장이라 이 스크립트와 무관
//
// 기록 등록 차단: doPost 의 submit 처리에서 RANKING_EPOCH 확인 바로 앞에 아래 한 줄을 넣을 것
//   if(wsrResetPending_())return json_(fail_('RANKING_RESET_PENDING'));
// → 기준 시각 ~ 초기화 완료 사이에 들어온 기록은 거절되고, 새 게임은 대기열에 보관했다가 초기화 후 다시 보냄
const WSR_CUTOFF = new Date('2026-12-03T00:00:00+09:00');
const WSR_NEW_EPOCH = 'season3-1203';
const WSR_DONE_KEY = 'WAVE_RESET_DONE:' + WSR_NEW_EPOCH;
const WSR_SHEETS = ['Users','Records','WavePeriodRecords','WavePeriodRewards','RaidDailyRewards','RewardClaims','RaidAttempts'];

function wsrResetPending_(){
  return Date.now() >= WSR_CUTOFF.getTime() && PropertiesService.getScriptProperties().getProperty(WSR_DONE_KEY) !== '1';
}
function wsrCounts_(ss){
  const out = {};
  for (const n of WSR_SHEETS){ const s = ss.getSheetByName(n); out[n] = s ? Math.max(0, s.getLastRow() - 1) : null; }
  return out;
}
// 끝난 기간(currentKey 이전)의 기록 → 받아야 할 보상 id 목록 (등록 유저만, 기존 규칙과 같음)
function wsrExpected_(db, currentKey){
  const names = new Set(rows_(db.getSheetByName('Users')).map(r => String(r[0])));
  const ids = new Set();
  for (const r of rows_(db.getSheetByName('WavePeriodRecords'))){
    const p = raidRowDay_(r[0]), id = String(r[1]);
    if (p < currentKey && names.has(id)) ids.add('wave:' + p + ':' + id);
  }
  return ids;
}
function wsrRewardIds_(db){ return rows_(db.getSheetByName('WavePeriodRewards')).map(r => String(r[0])); }
function wsrUnclaimed_(db){
  const acked = new Set(rows_(db.getSheetByName('RewardClaims')).filter(r => r[5]).map(r => String(r[0])));
  const ids = wsrRewardIds_(db).concat(rows_(db.getSheetByName('RaidDailyRewards')).map(r => String(r[0])));
  return ids.filter(id => !acked.has(id)).length;
}

// 1단계: 미리보기 (아무것도 쓰지 않음). 실행 로그를 그대로 복사해 전달하면 됨
function waveResetDryRun(){
  const db = db_(), now = new Date();
  const keyAtCutoff = wavePeriodKey_(new Date(Math.max(now.getTime(), WSR_CUTOFF.getTime()) + 60000));
  const rec = rows_(db.getSheetByName('Records'));
  const byChar = {}; rec.forEach(r => byChar[r[1]] = (byChar[r[1]] || 0) + 1);
  const expected = wsrExpected_(db, keyAtCutoff), have = new Set(wsrRewardIds_(db));
  const toSettle = [...expected].filter(id => !have.has(id));
  const periods = {}; rows_(db.getSheetByName('WavePeriodRecords')).forEach(r => { const p = raidRowDay_(r[0]); periods[p] = (periods[p] || 0) + 1; });
  const props = PropertiesService.getScriptProperties();
  console.log(JSON.stringify({
    now: now.toISOString(), cutoff: WSR_CUTOFF.toISOString(), alreadyDone: props.getProperty(WSR_DONE_KEY) === '1',
    currentEpoch: props.getProperty('RANKING_EPOCH'), newEpoch: WSR_NEW_EPOCH,
    currentPeriodKey: wavePeriodKey_(now), periodKeyAfterCutoff: keyAtCutoff,
    sheetRows: wsrCounts_(db),
    recordsToClear: rec.length, recordPlayers: new Set(rec.map(r => String(r[0]))).size, recordsByCharacter: byChar,
    periodRecordsByPeriod: periods,
    rewardsExpectedForEndedPeriods: expected.size, rewardsAlreadyPaid: expected.size - toSettle.length, rewardsToPayAtReset: toSettle.length,
    toPaySample: toSettle.slice(0, 20), unclaimedRewardsKept: wsrUnclaimed_(db)
  }, null, 1));
}

// 2단계: 실제 실행 (기준 시각 이후에만 동작). 직접 실행하거나 scheduleWaveSeasonReset 으로 예약
function runWaveSeasonReset(){
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty(WSR_DONE_KEY) === '1') { console.log('이미 초기화 완료: ' + WSR_NEW_EPOCH); return; }
    if (Date.now() < WSR_CUTOFF.getTime()) throw new Error('아직 기준 시각 전: ' + WSR_CUTOFF.toISOString());
    if (wavePeriodKey_(new Date(WSR_CUTOFF.getTime() - 60000)) === wavePeriodKey_(new Date(WSR_CUTOFF.getTime() + 60000))) throw new Error('기준 시각이 랭킹 기간 경계가 아님, 중단');
    const db = db_(), before = wsrCounts_(db), stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd-HHmm');

    // 1) 백업
    const copy = db.copy('Juyeop ranking 백업 ' + stamp + ' (' + WSR_NEW_EPOCH + ' 초기화 전)'), copied = wsrCounts_(copy);
    for (const n of WSR_SHEETS) if (copied[n] !== before[n]) throw new Error('백업 행 수 불일치 ' + n + ': ' + before[n] + ' → ' + copied[n]);
    props.setProperty('WAVE_RESET_BACKUP:' + WSR_NEW_EPOCH, copy.getId());
    console.log('1) 백업 완료: ' + copy.getUrl());

    // 2) 정산 (기존 규칙 그대로. 이미 지급된 id 는 건너뛰므로 다시 실행해도 중복 없음)
    wavePeriodStatus_(db, ''); SpreadsheetApp.flush();
    const key = wavePeriodKey_(new Date());

    // 3) 검증
    const ids = wsrRewardIds_(db), have = new Set(ids), expected = wsrExpected_(db, key);
    const missing = [...expected].filter(id => !have.has(id));
    if (missing.length) throw new Error('보상 지급 검증 실패, 초기화 중단. 누락 ' + missing.length + '건: ' + missing.slice(0, 20).join(', '));
    if (ids.length !== have.size) throw new Error('중복 보상 id 발견, 초기화 중단 (' + (ids.length - have.size) + '건)');
    const after = wsrCounts_(db);
    for (const n of ['WavePeriodRewards','RaidDailyRewards','RewardClaims']) if (after[n] < before[n]) throw new Error('보상 시트 행 감소 ' + n + ', 초기화 중단');
    console.log('2·3) 정산·검증 완료: 끝난 기간 보상 ' + expected.size + '건 확인 (이번 지급 ' + (after.WavePeriodRewards - before.WavePeriodRewards) + '건)');

    // 4) 초기화
    const rs = db.getSheetByName('Records'), rc = Math.max(0, rs.getLastRow() - 1);
    if (rc) rs.getRange(2, 1, rc, rs.getLastColumn()).clearContent();
    const ps = db.getSheetByName('WavePeriodRecords'), all = rows_(ps), keep = all.filter(r => raidRowDay_(r[0]) >= key);
    if (all.length) ps.getRange(2, 1, all.length, ps.getLastColumn()).clearContent();
    if (keep.length) { ps.getRange(2, 1, keep.length, 1).setNumberFormat('@'); ps.getRange(2, 1, keep.length, keep[0].length).setValues(keep.map(r => [raidRowDay_(r[0])].concat(r.slice(1)))); }
    props.setProperty('RANKING_EPOCH', WSR_NEW_EPOCH);
    props.setProperty(WSR_DONE_KEY, '1');
    SpreadsheetApp.flush();
    console.log('4) 초기화 완료: 역대 기록 ' + rc + '건, 기간 기록 ' + (all.length - keep.length) + '건 삭제. 새 시즌 ' + WSR_NEW_EPOCH + ' 집계 시작. 미수령 보상 ' + wsrUnclaimed_(db) + '건 유지');
  } finally { lock.releaseLock(); }
}

// 기준 시각 1분 뒤 자동 실행 예약 (실패하면 Google 이 스크립트 소유자에게 오류 메일을 보냄)
function scheduleWaveSeasonReset(){
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'runWaveSeasonReset').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('runWaveSeasonReset').timeBased().at(new Date(WSR_CUTOFF.getTime() + 60000)).create();
  console.log('예약 완료: ' + Utilities.formatDate(new Date(WSR_CUTOFF.getTime() + 60000), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') + ' KST 이후 실행');
}
