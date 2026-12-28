// 일일 미션 · 이벤트 (v29 QA, 2026-12-13). 라이브 D:\game\index.html mission-live-script 의 구성을 옮김.
// 사용자 결정 2026-12-13:
//  - 이벤트 화면 = 일일 미션 + 이벤트 (스트릿 상훈 스킨 업적은 이번엔 뺌)
//  - 일일 미션 '스킬 20회 사용' 보상 '재료 5' → 고급 재료 5
//  - '레이드 무기 획득 대작전' 보상 → 무작위 레이드 무기 1개 (레이드 등급은 항상 추첨)
// 저장: save26.mission = { v, day, daily:{id:{n,claimed}}, events:{id:{prog:{goal:n}, loginDay, claimed}} }
// 진행 신호: 접속(attach·날짜 바뀜), 처치(enemyDeath), 스킬(castSkill 성공), 웨이브 판 종료(onWaveEnd), 레이드 판 종료(onRaid).
(() => {
  'use strict';
  // [id, 이름, 목표, 보상 종류, 수량]  보상 종류: gold | stones(제련 조각) | 고급 (재료)
  const DAILY = [
    ['login', '게임 접속하기', 1, 'gold', 200],
    ['kill', '적 100마리 처치', 100, 'gold', 300],
    ['waveRun', '웨이브 모드 완료', 1, 'stones', 5],
    ['raid', '월드 레이드 참여', 1, 'gold', 300],
    ['skill', '스킬 20회 사용', 20, '고급', 5],
    ['runner', '캠퍼스 러시 1회 플레이', 1, 'stones', 3],
  ].map(([id, name, goal, kind, n]) => ({ id, name, goal, kind, n }));
  const EVENTS = [{
    id: 'raid-weapon-v1', name: '레이드 무기 획득 대작전', reward: '레이드 무기 1개 (무작위)',
    goals: [['login', '출석', 1], ['raid', '월드 레이드', 3], ['wave', '웨이브 클리어 (누적)', 15]].map(([id, name, goal]) => ({ id, name, goal })),
  }];
  const REWARD_NAME = { gold: '골드', stones: '제련 조각', 고급: '고급 재료' };
  const kstDay = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);

  let getSave = null, persist = () => { };
  function M() {
    const s = getSave(); let m = s.mission;
    if (!m || m.v !== 1 || typeof m.daily !== 'object' || typeof m.events !== 'object') m = s.mission = { v: 1, day: '', daily: {}, events: {} };
    const day = kstDay();
    if (m.day !== day) { m.day = day; m.daily = {}; }
    for (const d of DAILY) { const r = m.daily[d.id]; if (!r || !Number.isInteger(r.n) || r.n < 0) m.daily[d.id] = { n: 0, claimed: false }; }
    for (const e of EVENTS) {
      let r = m.events[e.id]; if (!r || typeof r.prog !== 'object') r = m.events[e.id] = { prog: {}, loginDay: '', claimed: false };
      for (const g of e.goals) if (!Number.isInteger(r.prog[g.id]) || r.prog[g.id] < 0) r.prog[g.id] = 0;
    }
    // 접속: 하루 한 번 (일일 미션·이벤트 출석)
    if (!m.daily.login.n) m.daily.login.n = 1;
    for (const e of EVENTS) { const r = m.events[e.id]; if (r.loginDay !== day) { r.loginDay = day; r.prog.login++; } }
    return m;
  }
  const ready = () => !!getSave;
  function attach(getter, p) { getSave = getter; persist = p || persist; M(); persist(); }

  // ── 진행 ────────────────────────────────────────────────────────────
  let dirty = false, flushT = 0;
  const flush = () => { if (dirty) { dirty = false; persist(); } };
  function add(dailyId, n = 1, eventGoal = null, eventN = n) {
    if (!ready() || !(n > 0 || eventN > 0)) return; const m = M();
    const d = m.daily[dailyId]; if (d && n > 0) d.n += n;
    if (eventGoal && eventN > 0) for (const e of EVENTS) { const r = m.events[e.id]; if (!r.claimed && eventGoal in r.prog) r.prog[eventGoal] += eventN; }
    dirty = true; clearTimeout(flushT); flushT = setTimeout(flush, 1500);   // 처치·스킬은 잦아서 모아서 저장
  }
  // 4차 (2026-12-14): 처치·스킬은 판 안에서 모았다가 정상 종료 때만 반영. 포기한 판은 dropRun() 으로 버린다.
  let run = { kill: 0, skill: 0 };
  const addRun = (k, n = 1) => { run[k] += n; };
  const commitRun = () => { const r = run; run = { kill: 0, skill: 0 }; if (r.kill) add('kill', r.kill); if (r.skill) add('skill', r.skill); };
  const dropRun = () => { run = { kill: 0, skill: 0 }; };
  const onWaveEnd = cleared => { commitRun(); add('waveRun', cleared > 0 ? 1 : 0, 'wave', cleared | 0); flush(); };
  const onRaid = () => { commitRun(); add('raid', 1, 'raid', 1); flush(); };
  const onRunner = () => { add('runner', 1); flush(); };

  // ── 보상 ────────────────────────────────────────────────────────────
  function giveDaily(d) {
    const s = getSave();
    if (d.kind === 'gold') s.gold += d.n; else if (d.kind === 'stones') s.shards += d.n;
    else window.Wear27?.addMats({ [d.kind]: d.n });
  }
  function claimDaily(id) {
    const d = DAILY.find(x => x.id === id), m = M(), r = d && m.daily[id];
    if (!r) return { ok: false, msg: '미션을 찾을 수 없습니다.' };
    if (r.claimed) return { ok: false, msg: '이미 받았습니다.' };
    if (r.n < d.goal) return { ok: false, msg: '아직 완료하지 않았습니다.' };
    r.claimed = true; giveDaily(d); persist(); return { ok: true, msg: `${REWARD_NAME[d.kind]} +${d.n}` };
  }
  // 무기는 menu21 의 save26.bag 형식 {id:'q'+seq, type, grade, lv} — 레이드 등급(5) 무기 종류 추첨
  function claimEvent(id, rnd = Math.random) {
    const e = EVENTS.find(x => x.id === id), m = M(), r = e && m.events[id];
    if (!r) return { ok: false, msg: '이벤트를 찾을 수 없습니다.' };
    if (r.claimed) return { ok: false, msg: '이미 받았습니다.' };
    if (!e.goals.every(g => r.prog[g.id] >= g.goal)) return { ok: false, msg: '아직 완료하지 않았습니다.' };
    const pool = (typeof weapons !== 'undefined' ? weapons : []).filter(k => k !== 'fist');
    if (!pool.length) return { ok: false, msg: '무기 목록을 불러오지 못했습니다.' };
    const s = getSave(), type = pool[Math.floor(rnd() * pool.length)];
    const item = { id: 'q' + (++s.seq), type, grade: 5, lv: 0 }; s.bag.push(item);
    r.claimed = true; persist(); return { ok: true, item };
  }
  const claimable = () => {
    if (!ready()) return 0; const m = M();
    return DAILY.filter(d => !m.daily[d.id].claimed && m.daily[d.id].n >= d.goal).length
      + EVENTS.filter(e => { const r = m.events[e.id]; return !r.claimed && e.goals.every(g => r.prog[g.id] >= g.goal); }).length;
  };

  // ── 전투 신호 ────────────────────────────────────────────────────────
  if (typeof enemyDeath === 'function') {
    const prev = enemyDeath;
    enemyDeath = function (d) {
      const count = d && !d.counted && !['summon', 'snorlax19', 'escort'].includes(d.kind) && typeof enemyMode === 'string' && enemyMode === 'wave';
      const r = prev.apply(this, arguments); if (count) addRun('kill', 1); return r;
    };
  }
  if (typeof castSkill === 'function') {
    const prev = castSkill;
    castSkill = function () { const r = prev.apply(this, arguments); if (r) addRun('skill', 1); return r; };
  }

  window.Mission28 = { DAILY, EVENTS, REWARD_NAME, attach, state: () => (ready() ? M() : null), add, onWaveEnd, onRaid, onRunner, dropRun, runBuffer: () => ({ ...run }), claimDaily, claimEvent, claimable, kstDay };
  if (window.Save26) attach(window.Save26.get, window.Save26.persist);
})();
