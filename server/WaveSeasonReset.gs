// ===== 웨이브 랭킹 시즌 조기 정산·초기화 (전투 개편, 2026-12-01) =====
// 같은 Apps Script 프로젝트에 WaveSeasonReset.gs 로 추가. 게임(index.html)의 WAVE_EPOCH_NEW 와 같은 값이어야 함.
// 필요 조건: WaveRankingRewards.gs 의 wavePeriodKey_ 가 WAVE_PERIOD_FLOOR 속성을 따를 것 (이 저장소 버전 참고)
//
// runWaveSeasonReset 한 번에, 스크립트 잠금 안에서 실행 (도중에 기록 등록·보상 조회가 끼어들지 않음)
//   1) 백업: 스프레드시트 전체를 Drive 사본으로 복사하고 시트별 행 수 대조
//   2) 조기 정산: WAVE_PERIOD_FLOOR = 다음 기간 시작일 → 진행 중 기간이 '끝난 기간'이 되어
//      기존 규칙(wavePeriodStatus_) 그대로 지금 순위로 장비 상자 지급
//   3) 검증: 끝난 기간에 기록이 있는 모든 등록 유저에게 보상 행이 있고, 같은 보상 id 가 두 번 없는지
//   4) 초기화: Records(역대·캐릭터별)와 끝난 기간 WavePeriodRecords 삭제, RANKING_EPOCH = 새 시즌
// 검증 실패 시 기록은 지우지 않고 에러로 멈춤. 다시 실행해도 이미 지급된 id 는 건너뛰어 중복 지급 없음.
// 초기화 이후 ~ 다음 기간 시작일 전 기록은 다음 기간에 합쳐져 그 기간 정산 때 기존 규칙으로 지급.
//
// 건드리지 않는 시트: Users, WavePeriodRewards, RaidDailyRewards, RewardClaims, Raid* (레이드 기록·보상·미수령 보상)
// 영입·업적·장비·골드·스킬 강화는 기기 저장이라 무관
const WSR_NEW_EPOCH = 'season3-1201';
const WSR_DONE_KEY = 'WAVE_RESET_DONE:' + WSR_NEW_EPOCH;
const WSR_SHEETS = ['Users','Records','WavePeriodRecords','WavePeriodRewards','RaidDailyRewards','RewardClaims','RaidAttempts'];

function wsrCounts_(ss){
  const out = {};
  for (const n of WSR_SHEETS){ const s = ss.getSheetByName(n); out[n] = s ? Math.max(0, s.getLastRow() - 1) : null; }
  return out;
}
// 다음 기간 시작일 (지금 기간 다음 경계)
function wsrNextPeriodKey_(now){
  const cur = wavePeriodBaseKey_(now);
  for (let h = 1; h <= 24 * 8; h++){ const k = wavePeriodBaseKey_(new Date(now.getTime() + h * 3600000)); if (k !== cur) return k; }
  throw new Error('다음 기간을 찾지 못함');
}
// key 이전(끝난) 기간 기록 → 받아야 할 보상 id (등록 유저만, 기존 규칙과 같음)
function wsrExpected_(db, key){
  const names = new Set(rows_(db.getSheetByName('Users')).map(r => String(r[0])));
  const ids = new Set();
  for (const r of rows_(db.getSheetByName('WavePeriodRecords'))){
    const p = raidRowDay_(r[0]), id = String(r[1]);
    if (p < key && names.has(id)) ids.add('wave:' + p + ':' + id);
  }
  return ids;
}
function wsrRewardIds_(db){ return rows_(db.getSheetByName('WavePeriodRewards')).map(r => String(r[0])); }
function wsrUnclaimed_(db){
  const acked = new Set(rows_(db.getSheetByName('RewardClaims')).filter(r => r[5]).map(r => String(r[0])));
  return wsrRewardIds_(db).concat(rows_(db.getSheetByName('RaidDailyRewards')).map(r => String(r[0]))).filter(id => !acked.has(id)).length;
}

// 1단계: 미리보기 (아무것도 쓰지 않음). 실행 로그를 그대로 복사해 전달
function waveResetDryRun(){
  const db = db_(), now = new Date(), props = PropertiesService.getScriptProperties();
  const floor = wsrNextPeriodKey_(now), rec = rows_(db.getSheetByName('Records'));
  const byChar = {}; rec.forEach(r => byChar[r[1]] = (byChar[r[1]] || 0) + 1);
  const expected = wsrExpected_(db, floor), have = new Set(wsrRewardIds_(db)), toPay = [...expected].filter(id => !have.has(id));
  const periods = {}; rows_(db.getSheetByName('WavePeriodRecords')).forEach(r => { const p = raidRowDay_(r[0]); periods[p] = (periods[p] || 0) + 1; });
  const names = new Map(rows_(db.getSheetByName('Users')).map(r => [String(r[0]), String(r[2])]));
  const curKey = wavePeriodBaseKey_(now), ranking = wavePeriodRank_(rows_(db.getSheetByName('WavePeriodRecords')), curKey, names);
  console.log(JSON.stringify({
    now: now.toISOString(), alreadyDone: props.getProperty(WSR_DONE_KEY) === '1',
    currentEpoch: props.getProperty('RANKING_EPOCH'), newEpoch: WSR_NEW_EPOCH,
    currentPeriod: curKey, newPeriodAfterReset: floor,
    sheetRows: wsrCounts_(db),
    recordsToClear: rec.length, recordPlayers: new Set(rec.map(r => String(r[0]))).size, recordsByCharacter: byChar,
    periodRecordsByPeriod: periods,
    rewardsToPayNow: toPay.length, rewardsAlreadyPaid: expected.size - toPay.length,
    currentPeriodRankingTop20: ranking.slice(0, 20).map(r => r.rank + '위 ' + r.nickname + ' W' + r.wave + ' (' + (r.rank === 1 ? '황금' : r.rank <= 3 ? '은빛' : '동빛') + ')'),
    unclaimedRewardsKept: wsrUnclaimed_(db)
  }, null, 1));
}

// 2단계: 실제 실행
function runWaveSeasonReset(){
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty(WSR_DONE_KEY) === '1') { console.log('이미 초기화 완료: ' + WSR_NEW_EPOCH); return; }
    if (typeof wavePeriodBaseKey_ !== 'function') throw new Error('WaveRankingRewards.gs 의 wavePeriodKey_ 수정(WAVE_PERIOD_FLOOR)이 먼저 필요');
    const db = db_(), before = wsrCounts_(db), stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd-HHmm');

    // 1) 백업
    const copy = db.copy('Juyeop ranking 백업 ' + stamp + ' (' + WSR_NEW_EPOCH + ' 초기화 전)'), copied = wsrCounts_(copy);
    for (const n of WSR_SHEETS) if (copied[n] !== before[n]) throw new Error('백업 행 수 불일치 ' + n + ': ' + before[n] + ' → ' + copied[n]);
    props.setProperty('WAVE_RESET_BACKUP:' + WSR_NEW_EPOCH, copy.getId());
    console.log('1) 백업 완료: ' + copy.getUrl());

    // 2) 조기 정산 (기존 규칙 그대로)
    const floor = props.getProperty('WAVE_PERIOD_FLOOR') || wsrNextPeriodKey_(new Date());
    props.setProperty('WAVE_PERIOD_FLOOR', floor);
    const key = wavePeriodKey_(new Date());
    if (key !== floor) throw new Error('기간 키가 새 기간으로 바뀌지 않음 (' + key + '), 중단');
    wavePeriodStatus_(db, ''); SpreadsheetApp.flush();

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
    console.log('4) 초기화 완료: 역대 기록 ' + rc + '건, 기간 기록 ' + (all.length - keep.length) + '건 삭제. 새 시즌 ' + WSR_NEW_EPOCH + ' 집계 시작 (첫 기간 ' + key + '). 미수령 보상 ' + wsrUnclaimed_(db) + '건 유지');
  } finally { lock.releaseLock(); }
}
