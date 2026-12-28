// 스토리 미션 실행 — v29 웨이브 엔진 위에서 영입전을 돌린다.
// 2026-12-14 영입전 규칙(Juyeop_Story_Claude_v3.zip, 사용자 확정): 모든 미션 = 전용 부하 1웨이브 → 기존 영입 보스전.
//   기존 웨이브 적 풀·카드 선택·보상 상자·정용의 기섭 중간 보스·재한의 동기 중간 보스·일반 단계 반복은 없앴다. 무한 웨이브 모드는 그대로.
//   예외(사용자 확정): 대건 = 체육관 부하전 → 기존 미로 시험(미로 맵) → 무도관 대건전. 은숙 히든 = 조건 충족 시 불탄 도시 + 불타는 신도 부하전 → 타락한 은숙.
//   맵: story30-maps.js (원본 × 1.5), 부하: story30-minions.js, 처치·단계 상태: story30-src/recruit-wave.js (newRecruitWave).
//   영입 순서·출전 제한·대사·컷신 시점·영입 저장(컷신 전에 저장)은 그대로.
// 캐릭터 보스(상훈·경수·정용·재한·은숙·경찬·대건·타락한 은숙)는 v29에 보스 그림이 없어, 미션 시작 때 아군 3D 모델을 8방향으로 찍어 쓴다(prepare).
// 기섭 보스는 40웨이브 기섭 보스(boss-giseop.js), 현곤 보스는 이승우(teacher, 임시). 그 외 캐릭터 보스 패턴은 story30-bosses.js (라이브 ENDLESS_BOSSES 이식).
// 엔진 연결: menu21 close('story') → reset() 뒤 begin(). spawnNormal18·ensureBoss18·advance14·show14·result14·tick14·updateEnemyHUD·drawAlly15·drawMap14·BossSprites.draw 를 감싼다.
// 정산: 스토리 판은 골드·웨이브 기록·랭킹·장비 정산 없음(menu21 result14 가 active() 면 건너뜀). 보상 = 영입(컷신 전에 먼저 저장).
(() => {
  'use strict';
  const MAPS = () => window.StoryMaps30, MIN = () => window.StoryMinions30;
  const LIVE = { suit: 'donggi', summoner: 'hyeongon', support: 'eunsuk', runner: 'giseop', octo: 'sanghun', stripe: 'gyeongsu', bear: 'jeongyong', soccer: 'jaehan', gyeongchan: 'gyeongchan', daegeon: 'daegeon', fallen: 'fallen' };
  const HPK = 0.55;     // 라이브 보스 체력 → v29 (현곤 미션 정글 거목 5500 ↔ 이승우 3000 비율)
  // 캐릭터 보스 능력치(기본 근접 AI). 이름은 라이브 보스 이름
  const BOSS = {
    teacher: { kind: 'teacher' },
    giseop: { kind: 'giseopBoss', name: '자기애의 화신 기섭' },
    sanghun: { name: '극도로 삐진 쭈꾸미 상훈', spd: 84, range: 100, dur: 1.3, damage: 70 },
    gyeongsu: { name: '그림자 암살자 경수', spd: 118, range: 80, dur: 1.0, damage: 58 },
    jeongyong: { name: '분노의 거대 백곰 정용', spd: 70, range: 115, dur: 1.55, damage: 100, size: 1.35 },
    jaehan: { name: '재한', spd: 96, range: 95, dur: 1.2, damage: 72 },
    donggi: { name: '폭주한 동기', spd: 98, range: 90, dur: 1.15, damage: 70 },
    eunsuk: { name: '타락한 수호자 은숙', spd: 80, range: 100, dur: 1.35, damage: 70, tint: 'purple' },
    gyeongchan: { name: '경찬', spd: 100, range: 85, dur: 1.1, damage: 62 },
    daegeon: { name: '특공무술의 달인 대건', spd: 96, range: 100, dur: 1.15, damage: 80 },
    fallen: { name: '타락한 은숙', spd: 96, range: 110, dur: 1.2, damage: 85, size: 1.2 },
  };
  const S = (o) => o;   // 가독용
  // 미션 대본. 단계: minion(전용 부하 1웨이브: 처치 목표·동시 상한은 enemies.js) · boss · maze(대건)
  // map = story30-maps-data.js 키, mission = enemies.js 부하 키. 보스 체력은 라이브 값 × HPK.
  const RUN = {
    hyeongon: S({ scaleW: 1, clearHeal: 0.4, stages: [
      { type: 'minion', map: 'hyeongon', mission: 'hyeongon', label: '영입전', tips: [[0.5, '꼬마 전기 소환수: 노란 원이 차오르면 밖으로 빠지세요']] },
      { type: 'boss', label: '보스', boss: 'teacher', tips: [[0.5, '보스를 처치하세요']] },
    ] }),
    eunsuk: S({ scaleW: 3, ward: { who: 'eunsuk', name: '은숙', hp: 4200 }, secret: true, stages: [
      // 2026-12-14 사용자: 은숙 미션에는 은숙 보스가 없다. 부하는 은숙을 우선 공격(story30-minions target), 부하 전멸 = 영입.
      // 은숙을 방치해 히든 조건(tickWard)을 채우면 그때만 불탄 도시 → 타락한 은숙.
      { type: 'minion', map: 'eunsuk', mission: 'eunsuk', label: '은숙 보호전', tips: [[0.5, '은숙을 지켜라! 부하들은 은숙을 노려요 — 가까이 가서 막아 주세요'], [5, '궁극기 게이지 100%면 소환수 1마리를 선택해 10초간 함께 싸움'], [16, 'Q 딱 한잔: 폭주, E 겁쟁이!!: 회피/돌진']] },
    ] }),
    giseop: S({ scaleW: 4, stages: [
      { type: 'minion', map: 'giseop', mission: 'giseop', label: '영입전', tips: [[0.5, '하트 선글라스 조폭: 분홍 직선 예고 뒤 어깨 돌진 — 옆으로 피하세요'], [8, { donggi: 'Q 플라잉 원투: 짧게 누르면 이동 방향으로, 길게 누르면 경로 표시', hyeongon: '포켓몬을 미리 던져 두면 추격하는 적을 막아 줘요' }]] },
      { type: 'boss', label: '보스', boss: 'giseop', hp: { donggi: 18500, hyeongon: 24000 }, limit: 150, tips: [[0.5, '조준선·수류탄 예고를 보고 피하세요'], [15, '사격이 끝난 순간이 공격 기회']] },
    ] }),
    sanghun: S({ scaleW: 5, stages: [
      { type: 'minion', map: 'sanghun', mission: 'sanghun', label: '영입전', tips: [[0.5, '꼬마 쭈꾸미: 보라색 원에 먹물이 떨어져요'], [6, '기섭 Q 「너 나 좋아하지?」: 하트로 적을 매혹하세요'], [20, 'E: 공포에 빠진 적은 받는 피해가 증가해요']] },
      { type: 'boss', label: '보스', boss: 'sanghun', hp: 17000, tips: [[0.5, '극도로 삐진 쭈꾸미: 가까이 붙으면 촉수가 날아와요'], [15, '공격 직후 빈틈을 노리세요']] },
    ] }),
    gyeongsu: S({ scaleW: 6, stages: [
      { type: 'minion', map: 'gyeongsu', mission: 'gyeongsu', label: '영입전', tips: [[0.5, '복면 암살자: 반투명하게 다가와 청록색 직선으로 기습해요'], [7, '상훈 기본 공격: 먹물 곡사 — 벽 너머로도 던질 수 있어요']] },
      { type: 'boss', label: '보스', boss: 'gyeongsu', hp: 24000, tips: [[0.5, '그림자 암살자: 빠르게 파고들어요 — 대시로 빠지기'], [12, '공격이 끝난 순간 반격']] },
    ] }),
    jeongyong: S({ scaleW: 7, stages: [
      { type: 'minion', map: 'jeongyong', mission: 'jeongyong', label: '영입전', tips: [[0.5, '새끼 백곰: 착지 원을 보고 피하세요'], [10, 'E 겁쟁이!!: 회피 사격 또는 돌진']] },
      { type: 'boss', label: '보스', boss: 'jeongyong', hp: 40000, tips: [[0.5, '분노의 거대 백곰: 묵직한 한 방 — 공격 예고를 보고 피하기'], [10, 'X 「너로 정했다!」: 소환수 1마리 10초 소환']] },
    ] }),
    jaehan: S({ scaleW: 8, stages: [
      { type: 'minion', map: 'jaehan', mission: 'jaehan', label: '영입전', tips: [[0.5, '불량 축구선수: 점선 방향으로 공이 날아와요'], [6, 'Q 딱 한잔: 폭주']] },
      { type: 'boss', label: '보스', boss: 'jaehan', hp: 37000, tips: [[0.5, '재한: 빠른 연속 공격 — 거리를 두고 싸우기'], [12, '공격 직후 반격']] },
    ] }),
    gyeongchan: S({ scaleW: 1, stages: [
      { type: 'minion', map: 'gyeongchan_escape', mission: 'gyeongchan_escape', label: '복도 전투', tips: [[0.5, '헤드셋 불량 학생: 붉은 부채꼴 음파 — 벽 뒤로 숨으면 막혀요']] },
      { type: 'boss', label: '교실 대결', boss: 'gyeongchan', hp: 10000 },
    ] }),
    daegeon: S({ scaleW: 9, stages: [
      { type: 'minion', map: 'dg_gym', mission: 'daegeon_trial', label: '체육관 · 수련생 대련', tips: [[0.5, '검은띠 수련생: 앞쪽 2연속 발차기 — 옆으로 비켜서세요']] },
      { type: 'maze', map: 'dg_maze', label: '생존력 시험', lives: 6, chasers: 3, tips: [[3, '공격·스킬은 통하지 않아요 — 대시로 피하고 풀숲에 숨어 오른쪽 위 탈출구(EXIT)로!'], [14, '풀숲 안에 있으면 바로 옆에 있어도 들키지 않아요 · 6번 잡히면 탈락']] },
      { type: 'boss', map: 'dg_dojo', label: '무도관 · 최종 보스', boss: 'daegeon', hp: 15000, tips: [[9, '공격이 끝난 순간이 기회'], [22, '대시로 거리를 벌리며 싸우세요']] },
    ] }),
  };
  const SECRET = { map: 'eunsuk_burnt', mission: 'eunsuk_burnt', hp: 26000, at: .3 };   // at: 은숙 체력 30% 이하에서 타락 (2026-12-15 사용자)
  // 타락 변신 컷신 = 라이브 NEW_ART.cut0~5 (D:\game\assets\characters\sprite-024~029, 라이브는 2.5초씩 15초), 영입 그림 = 라이브 NEW_ART.full (sprite-022)
  const FALLEN_CUT = { label: [0, 0], scenes: [1, 2, 3, 4, 5, 6].map(i => ({ img: `assets/cutscenes/fallen/cut-${i}.webp`, size: [1672, 941], t: 2.5, motion: i === 6 ? 'zoom' : i === 4 ? 'shake' : 'still' })) };
  const FALLEN_FULL = 'assets/cutscenes/fallen/full.webp';

  // ── 캐릭터 보스 그림 (미션 시작 때 한 번 찍어 둠) ──
  const ART = {};   // who → { run:[dir][f], attack:[dir][f], idle:[dir] }
  const SPR = 192, RUN_F = [0, 2, 4, 6, 8], ATK_F = [0, 2, 4, 6, 8, 10];
  function shrink(cv, tint) {
    const o = document.createElement('canvas'); o.width = o.height = SPR; const g = o.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, SPR, SPR);
    if (tint === 'purple') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(70,0,110,.38)'; g.fillRect(0, 0, SPR, SPR); }
    return o;
  }
  async function capture(who, tint) {
    const key = who + (tint ? ':' + tint : '');
    if (ART[key] || who === 'donggi') return true;
    if (!(await QAActor.change(who))) return false;
    const a = { run: [], attack: [], idle: [] };
    for (let dir = 0; dir < 8; dir++) {
      a.idle[dir] = shrink(QAActor.sprite('idle', dir, 0), tint);
      a.run[dir] = RUN_F.map(f => shrink(QAActor.sprite('run', dir, f), tint));
      a.attack[dir] = ATK_F.map(f => shrink(QAActor.sprite('attack', dir, f), tint));
    }
    ART[key] = a; return true;
  }
  const releaseArt = () => { for (const k of Object.keys(ART)) delete ART[k]; };   // 캐릭터 1명 ≈ 14MB → 판이 끝나면 비운다
  function bossesOf(m) { const s = new Set(); for (const st of m.stages) if (st.type === 'boss') s.add(st.boss); if (m.secret) s.add('fallen'); if (m.ward) s.add('ward:' + m.ward.who); return [...s]; }
  const missionsOf = m => [...m.stages.filter(s => s.mission).map(s => s.mission), ...(m.secret ? [SECRET.mission] : []), ...(m.stages.some(s => s.type === 'maze') ? ['daegeon_trial'] : [])];
  async function prepare(m) {
    for (const b of bossesOf(m)) {
      if (b.startsWith('ward:')) { await capture(b.slice(5)); continue; }
      const B = BOSS[b]; if (!B) continue;
      if (B.kind === 'giseopBoss') { try { await window.BossSprites?.load?.('giseop_boss'); } catch (_) { } continue; }
      if (B.kind) continue;
      registerKind(b);
      if (!(await capture(b, B.tint))) throw Error(b + ' 그림 준비 실패');
    }
    MIN().release([]);
    for (const mi of new Set(missionsOf(m))) { MIN().register(mi); await MIN().load(mi); }
    const first = m.stages[0].map; MAPS().keep([first]); await MAPS().load(first);
    if (m.secret) for (const s of [...FALLEN_CUT.scenes, { img: FALLEN_FULL }]) { const im = new Image(); im.src = s.img; }   // 히든 변신 컷신·영입 그림 미리 받아 두기
  }
  function registerKind(b) {
    const k = 'sb30_' + b, B = BOSS[b]; if (ECFG[k]) return k;
    ECFG[k] = { name: B.name, hp: 1000, spd: B.spd, range: B.range, dur: B.dur, hit: .55, damage: B.damage, def: .1, color: '#d8443a' };
    for (const s of Object.keys(EF)) EIM[k + '_' + s] ??= EIM['teacher_' + s];
    return k;
  }
  function drawChar(g, who, d, z, size = 1) {
    // 호출부(index.html 적 그리기)가 이미 c.translate(d.x, d.y) 한 상태 → 원점 기준으로 그린다. 방향은 엔진의 8방향 d.dir
    const isBoss = d.boss18, dir = ((d.dir | 0) % 8 + 8) % 8, e = ECFG[d.kind] || {};
    let frame = null;
    if (who === 'donggi') {
      const state = d.phase === 'attack' ? 'attack' : d.phase === 'idle' ? 'idle' : 'run';
      const ok = window.CartoonDonggi?.draw(g, { state, dir, frame: state === 'attack' ? Math.min(7, Math.floor(d.t / (e.dur || 1) * 8)) : Math.floor((d.runT || 0) * 12) % 8, x: 0, y: 0, scale: 1.15 * size * z, armed: false, live: false }, 8);
      return !!ok;
    }
    const A = ART[who + (BOSS[who]?.tint ? ':' + BOSS[who].tint : '')]; if (!A) return false;
    if (d.phase === 'attack') frame = A.attack[dir][Math.min(ATK_F.length - 1, Math.floor((d.t / (e.dur || 1)) * ATK_F.length))];
    else if (d.phase === 'idle' || !(Math.abs(d.vx || 0) + Math.abs(d.vy || 0) > 1 || d.phase === 'run' || d.phase === 'walk')) frame = A.idle[dir];
    else frame = A.run[dir][Math.floor((d.runT || 0) * 9) % RUN_F.length];
    const s = 224 * 1.15 * size * z;
    g.save(); if (d.dead) g.globalAlpha = Math.max(0, Math.min(1, d.dead / 1.25));
    if (isBoss) { g.fillStyle = 'rgba(255,42,26,.22)'; g.beginPath(); g.ellipse(0, 0, 34 * size * z, 12 * size * z, 0, 0, Math.PI * 2); g.fill(); }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(frame, -s / 2, -s * 167 / 224, s, s); g.restore(); return true;
  }
  if (window.BossSprites) {
    const bd = BossSprites.draw;
    BossSprites.draw = function (g, d, kind, z) {
      if (String(kind).startsWith('sb30_')) { const who = kind.slice(5); return drawChar(g, who, d, z, BOSS[who]?.size || 1) || bd.apply(this, arguments); }
      return bd.apply(this, arguments);
    };
  }

  // ── 진행 상태 ──
  let pending = null, run = null;
  const active = () => !!run;
  const stage = () => run.m.stages[run.si];
  const isLast = () => run.si >= run.m.stages.length - 1;
  const hpMul = () => 1 + 0.12 * ((run?.m.scaleW || 1) - 1);   // 라이브 scaleW(적 체력·공격 기준 웨이브)를 체력 배수로
  function banner(small, big, sub, life = 2) { stageBanner17.innerHTML = `<small>${small}</small><strong>${big}</strong><span>${sub || ''}</span>`; stageBanner17.hidden = false; bannerLife17 = life; }
  let tipEl = null;
  function tip(text) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip30'; document.querySelector('.stage')?.append(tipEl); }
    if (!text) { tipEl.hidden = true; return; }
    tipEl.textContent = '💡 ' + text; tipEl.hidden = false; clearTimeout(tipEl._t); tipEl._t = setTimeout(() => { if (tipEl) tipEl.hidden = true; }, 4500);
  }
  const tipText = t => typeof t === 'string' ? t : (t[run.actor] || Object.values(t)[0]);
  function scaleEnemy(d, hp) { if (!d) return d; const v = Math.round(hp ?? d.max * hpMul()); d.hp = d.max = d.whiteHP = v; d.story30 = run.si; return d; }
  const G = () => MAPS().cur;

  // ── 맵 ──
  function useMap(key, place = true) {
    MAPS().use(key); run.mapKey = key;
    if (place) { const q = MAPS().free(G().player.x, G().player.y, 20) || G().player; p.x = q.x; p.y = q.y; }
    cam.x = cam.y = 0;
  }
  function preloadNext() {   // 지금 맵 + 다음 전환 맵만 디코딩해 둔다
    const keys = [run.mapKey]; const nx = run.m.stages.slice(run.si + 1).find(s => s.map && s.map !== run.mapKey)?.map;
    if (nx) keys.push(nx); if (run.m.secret && !run.secret) keys.push(SECRET.map);
    MAPS().keep(keys); for (const k of keys) MAPS().load(k).catch(e => console.error(e));
  }

  // ── 시작 ──
  async function start(id, actor) {
    const m = RUN[id], info = window.Story30?.MISSIONS.find(x => x.id === id);
    if (!m || !info) { window.Renew30?.toast('이 미션은 아직 준비 중입니다.'); return false; }
    if (!info.players.includes(actor)) return false;
    window.Renew30?.toast('미션 준비 중… (맵·적 그림 불러오는 중)');
    releaseArt();
    try { await prepare(m); } catch (e) { console.error(e); window.Renew30?.toast('미션 준비 실패 · 다시 시도해 주세요.'); return false; }
    pending = { id, actor };
    return window.menuQA21.startStory(actor);   // 출전 캐릭터 모델로 다시 바꾸고 전투 시작
  }
  function clear() { if (run) endRun(); run = null; tip(''); }
  function endRun() { MIN()?.clearAll(); MAPS()?.off(); }
  function begin() {
    if (!pending) return; const { id, actor } = pending; pending = null;
    const m = RUN[id];
    run = { id, actor, m, info: window.Story30.MISSIONS.find(x => x.id === id), si: 0, ward: null, neglect: 0, lastProtect: 0, lastWardHit: -99, clock: 0, mapKey: null, wave: null, mins: [] };
    targs = []; boss18 = null; enemyShots18 = []; map14 = 0; MIN().clearAll();   // reset() 이 미리 깔아 둔 일반 웨이브 적·소품 제거
    try { travel17 = false; } catch (_) { }
    allies = allies.filter(a => a.role !== 'ward30');
    waveNo = 1; buildStage();
    if (m.ward) {
      const q = MAPS().free(G().player.x + 60, G().player.y, 24) || G().player;
      const w = { id: 'ward30', name: m.ward.name, role: 'ward30', t: 1e9, damage: 0, interval: 9, next: 9, color: '#c58ad8', x: q.x, y: q.y, hp: m.ward.hp, max: m.ward.hp, o: {}, a: {}, dir: 0, run: 0, shots: 0, age: 0 };
      allies.push(w); run.ward = w; run.wardHP = w.hp;
      const pq = MAPS().free(q.x - 110, q.y, 20); if (pq) { p.x = pq.x; p.y = pq.y; }
    }
    banner('STORY · ' + run.info.story, run.info.title, stage().label, 2.4);
  }
  function buildStage() {
    const st = stage(); run.t = 0; run.tips = (st.tips || []).slice(); run.done = false; run.limit = st.limit || 0;
    enemyKills = 0; enemyGoal = 1e9; spawnClock = .35; boss18 = null;
    if (st.map && st.map !== run.mapKey) useMap(st.map, true);
    preloadNext();
    if (st.type === 'minion') startWave(st.mission);
    if (st.type === 'boss') { if (run.wave && !run.wave.startBoss()) { console.error('[스토리] 보스 시작 거부', run.wave.snapshot()); } spawnBoss(st); }
    if (st.type === 'maze') startMaze(st);
  }
  function spawnBoss(st, kindOverride, hpOverride) {
    const B = BOSS[st.boss] || {}, raw = typeof st.hp === 'object' ? (st.hp[run.actor] || Object.values(st.hp)[0]) : st.hp;
    const kind = kindOverride || B.kind || registerKind(st.boss);
    const q = MAPS().free(G().boss.x, G().boss.y, 30) || G().boss;
    const d = spawnEnemy(kind, q.x, q.y); if (!d) { run.retryBoss = st; return null; }
    run.retryBoss = null; scaleEnemy(d, hpOverride ?? (raw ? Math.round(raw * HPK) : d.max)); d.boss18 = true; boss18 = d; run.boss = d;
    banner('BOSS · ' + st.label, ECFG[kind].name, run.limit ? `제한 시간 ${run.limit}초` : '보스를 처치하세요', 2);
    return d;
  }
  const alive = () => targs.filter(d => !d.dead && !d.prop && d.story30 === run.si);

  // ── 전용 부하 1웨이브 (recruit-wave.js 가 처치 수·동시 상한·단계를 관리) ──
  function startWave(mission) {
    run.wave = newRecruitWave(mission); run.mission = mission; run.mins = []; run.spawnT = .5; run.spawnN = 0;
    run.goal = MIN().DEF[mission].kills;
  }
  function tickWave(dt) {
    const w = run.wave; if (!w) return;
    // 처치·이탈 집계: 토큰마다 한 번만
    for (const d of run.mins) {
      if (d.tokDone) continue;
      const gone = !targs.includes(d);
      if (d.hp <= 0 || d.dead) { d.tokDone = true; w.remove(d.tok30, true); }
      else if (gone) { d.tokDone = true; w.remove(d.tok30, false); }
    }
    run.mins = run.mins.filter(d => !d.tokDone);
    if (w.snapshot().phase !== 'wave') return;
    run.spawnT -= dt; if (run.spawnT > 0) return;
    const tok = w.spawn(); if (!tok) { run.spawnT = .3; return; }
    const q = MAPS().pick(); const d = q && spawnEnemy(MIN().register(run.mission), q.x, q.y);
    if (!d) { w.remove(tok, false); run.spawnT = .5; return; }
    scaleEnemy(d, Math.round(ECFG[d.kind].hp * hpMul())); d.tok30 = tok; d.counted = false; run.mins.push(d);
    MIN().M(d); run.spawnN++;
    run.spawnT = run.spawnN < 3 ? .45 : 1.5;   // 시작 3명은 빠르게, 이후 1.5초 간격
    window.SkillFX?.api?.smoke(d.x, d.y - 20, 5, 'white', { r: 12 });
  }

  // ── 엔진 연결 ──
  const spawnPrev = spawnNormal18;
  spawnNormal18 = function () { if (!run) return spawnPrev.apply(this, arguments); return null; };   // 스토리는 일반 웨이브 적을 내지 않는다
  const ensurePrev = ensureBoss18;
  ensureBoss18 = function () { if (run) return; return ensurePrev.apply(this, arguments); };
  const advPrev = advance14;
  advance14 = function () {
    const r = advPrev.apply(this, arguments);
    if (run) {
      const prevBoss = stage().type === 'boss';
      run.si = Math.min(run.m.stages.length - 1, run.si + 1); buildStage();
      const heal = run.m.clearHeal ?? (prevBoss ? 0.5 : 0.2);
      playerHP = Math.min(maxHP14(), playerHP + maxHP14() * heal);
      if (stage().type !== 'boss') banner(run.info.title, stage().label, `체력 ${Math.round(heal * 100)}% 회복`, 1.8);
    }
    return r;
  };
  // 단계 완료 → 마지막이면 성공, 아니면 바로 다음 단계 (카드·보상 상자 없음)
  function clearStage() {
    if (run.done) return; run.done = true; const st = stage();
    for (const d of targs) if (!d.prop && !d.dead && d.story30 === run.si) { d.dead = 0.6; d.counted = true; d.hp = 0; }   // 남은 적은 물러남(처치 수에 안 셈)
    MIN().clearAll(); enemyShots18 = [];   // 보스 전환 때 남은 공격 판정 제거
    boss18 = null; tip('');
    if (st.type === 'boss' && run.wave) run.wave.bossDefeated();
    if (isLast()) { success(); return; }
    advance14();
  }
  const showPrev = show14;
  show14 = function () {
    if (!run) return showPrev.apply(this, arguments);
    pending14 = false;   // 스토리는 카드 선택 없음
  };
  const tickPrev = tick14;
  tick14 = function (dt) {
    const r = tickPrev.apply(this, arguments);
    if (!run || enemyPause || ended14 || pause14 || enemyFailed) return r;
    const st = stage(); run.t += dt; run.clock += dt;
    while (run.tips.length && run.t >= run.tips[0][0]) tip(tipText(run.tips.shift()[1]));
    tickWard(dt);                                   // 보호 실패·히든 분기가 마지막 처치보다 우선
    if (!run || run.failed) return r;
    if (run.secret) { tickSecret(dt); return r; }
    if (run.retryBoss) spawnBoss(run.retryBoss);
    if (st.type === 'minion') {
      tickWave(dt);
      const ph = run.wave.snapshot().phase;
      if (ph === 'intro' || ph === 'maze') { banner(run.info.title, '부하 전멸!', ph === 'maze' ? '다음: 생존력 시험' : isLast() ? (run.m.ward ? run.m.ward.name + '을(를) 지켜냈다!' : '') : '보스가 나타난다', 1.6); clearStage(); }
    } else if (st.type === 'boss') {
      const b = run.boss;
      if (b && (b.dead || b.hp <= 0)) clearStage();
      else if (run.limit && run.t >= run.limit) storyFail('시간 초과! 보스를 제한시간 안에 쓰러뜨리지 못했어요');
    } else if (st.type === 'maze') tickMaze(dt, st);
    return r;
  };
  const hudPrev = updateEnemyHUD;
  updateEnemyHUD = function () {
    const r = hudPrev.apply(this, arguments);
    if (run && !travel17) {
      const st = stage(), sw = run.secret ? run.wave : null;
      ui('wave14').textContent = `${window.Story30.NAME[run.id]} 영입 · ${run.secret ? (run.secret === 'boss' ? '숨겨진 보스' : '불탄 도시') : st.label}`;
      const kills = w => { const s = w.snapshot(); return `처치 ${s.kills} / ${s.kills + s.remaining}`; };
      ui('kills14').textContent = sw ? (run.secret === 'boss' ? `보스전 · 신도 ${kills(sw)}` : kills(sw))
        : st.type === 'boss' ? (run.limit ? `제한 ${Math.max(0, Math.ceil(run.limit - run.t))}초` : '보스전')
        : st.type === 'maze' ? `잡힘 ${run.maze?.caught || 0} / ${st.lives}` : run.wave ? kills(run.wave) : '';
    }
    return r;
  };

  // ── 은숙 보호 + 숨은 보스 ──
  // 방치 규칙은 라이브 그대로(맞는 은숙 곁을 10초 넘게 비움 + 내 체력 70% 이상). 분기 시점만 2026-12-15 사용자 결정으로
  // "쓰러질 때" → "은숙 체력 30% 이하"(라이브·v3 README 는 0). 조건 미충족이면 0에서 기존처럼 실패.
  function tickWard(dt) {
    const w = run?.ward; if (!w || run.secret) return;   // 보호 대상이 사라진 뒤에는 다시 검사하지 않음
    if (w.hp < run.wardHP) run.lastWardHit = run.clock; run.wardHP = w.hp;
    const near = Math.hypot(p.x - w.x, p.y - w.y) < 230;
    if (near) run.lastProtect = run.clock;
    if (run.clock - run.lastWardHit <= 3 && !near) {
      run.neglect += dt;
      for (const [s, line] of [[5, '은숙: 야~ 나 좀 지켜줘!'], [10, '은숙: 야!! 어디 가는데?!'], [15, '은숙: 너 일부러 그러는 거지?']]) if (run.neglect >= s && (run.warned || 0) < s) { run.warned = s; banner('', line, '', 2.2); window.FX30?.play('anger', w.x + 18, w.y - 120, { follow: w, dy: -120 }); }
    } else if (run.clock - run.lastWardHit > 3) { run.neglect = 0; run.warned = 0; }
    if (w.hp <= 0) { storyFail(`${w.name}이(가) 쓰러졌어요`); return; }
    const secretOk = run.m.secret && w.hp <= w.max * SECRET.at && playerHP > 0 && playerHP / maxHP14() >= .7 && run.neglect >= 10 && run.clock - run.lastProtect >= 10;
    if (secretOk) startSecret();
  }
  // 히든 분기 (2026-12-15 사용자): 기존 신도·투사체·예약 공격 정리, 남은 일반전 취소
  // → 타락 컷신(라이브 변신 6장, 그동안 전투 정지) → 불탄 도시(같은 벽, 위치·소환수 유지) → 타락한 은숙 + 불타는 신도(총 15명, 동시 4명) 함께 등장
  // → 보스 처치 = 클리어(남은 신도는 물러남) → 영입 신(라이브 showSecretRecruit 화면). 2026-12-15 사용자 확정 순서
  async function startSecret() {
    const R = run, at = run.ward ? { x: run.ward.x, y: run.ward.y } : null;
    if (at) window.FX30?.play('shadowBoom', at.x, at.y - 40);
    run.secret = 'cut'; run.ward = null; allies = allies.filter(a => a.role !== 'ward30');
    for (const d of targs) if (!d.prop && !d.dead) { d.dead = .6; d.counted = true; d.hp = 0; }
    MIN().clearAll(); enemyShots18 = []; boss18 = null; run.boss = null; run.retryBoss = null;
    run.wave?.fail(); run.wave = null; run.limit = 0; run.done = true; run.t = 0; tip('');
    pause14 = true; clearInput();
    await play('fallen', false, { data: FALLEN_CUT, title: '은숙 타락', lastCap: 'SECRET BOSS · 타락한 은숙', lastBtn: '전투 시작' });
    if (run !== R || R.failed) return;   // 컷신 중에 판이 끝났으면 아무것도 하지 않음
    pause14 = false; clearInput();
    useMap(SECRET.map, false);
    startWave(SECRET.mission); run.spawnT = 1.2;   // 새 인스턴스. 정해진 15명까지만 보충 (recruit-wave cap·kills)
    run.secret = 'boss';
    const d = spawnBoss({ boss: 'fallen', label: '숨겨진 보스' }, registerKind('fallen'), Math.round(SECRET.hp * HPK));
    if (d) {
      d.story30 = -1;
      const q = at && MAPS().free(at.x, at.y, 30); if (q && Math.hypot(q.x - p.x, q.y - p.y) >= 60) { d.x = q.x; d.y = q.y; }   // 라이브처럼 은숙이 있던 자리에서 등장
      window.FX30?.play('rift', d.x, d.y - 60, { loops: 2 }); window.FX30?.play('shadowBoom', d.x, d.y - 40);
    }
    banner('SECRET BOSS', '타락한 은숙', '니들이 그럴 줄 알았어!! · 불타는 신도도 몰려온다', 3);
  }
  function tickSecret(dt) {
    if (run.secret !== 'boss') return;
    if (run.retryBoss) { const d = spawnBoss(run.retryBoss, registerKind('fallen'), Math.round(SECRET.hp * HPK)); if (d) d.story30 = -1; }
    tickWave(dt);
    const b = run.boss; if (b && (b.dead || b.hp <= 0)) secretClear();
  }
  async function secretClear() {
    run.secret = 'clear';
    for (const d of targs) if (!d.prop && !d.dead && d !== run.boss) { d.dead = .6; d.counted = true; d.hp = 0; }   // 남은 신도는 물러남
    ended14 = true; enemyPause = true; pause14 = true; clearInput(); tip('');
    banner('', '은숙: 아 진짜... 니들하고 안 놀아.', '', 3);
    const g = window.Story30.grant('fallen', null);
    window.Mission28?.dropRun(); endRun(); run = null; releaseArt();
    await new Promise(r => setTimeout(r, 1600));
    if (g.ok) await secretRecruit(g.isNew);   // 영입 신: 재클리어 때도 보여 줌(문구만 다름, 라이브 결과 제목과 같게)
    hideMine(); window.menuQA21.open('story');
    if (!g.ok) window.Renew30?.toast('저장 실패 · 영입이 기록되지 않았어요. 다시 도전해 주세요.');
    else window.Renew30?.toast(g.isNew ? '숨겨진 캐릭터 타락한 은숙 영입! (은숙 영입은 미션을 다시 깨야 해요)' : '타락한 은숙을 다시 물리쳤어요.');
  }
  // 라이브 showSecretRecruit 화면: SECRET CLEAR! + 전신 그림 + 히든 업적 문구 + 확인
  function secretRecruit(isNew = true) {
    return new Promise(res => {
      const layer = document.getElementById('layer30') || document.body;
      const box = document.createElement('div'); box.className = 'modal30 secretRecruit30';
      box.innerHTML = `<div class="sk30">SECRET CLEAR!</div><img alt="타락한 은숙" src="${FALLEN_FULL}"><div class="sl30">${isNew ? '타락한 은숙 영입 완료!' : '히든 보스 재클리어!'}</div><div class="ss30">히든 업적 · 친구를 버린 자</div><button type="button" class="b30 main30">확인</button>`;
      layer.append(box); if (isNew) window.Renew30?.fanfare?.();
      box.querySelector('button').onclick = () => { box.remove(); res(); };
    });
  }
  if (!document.getElementById('secretRecruit30css')) {
    const st = document.createElement('style'); st.id = 'secretRecruit30css';
    st.textContent = `.modal30.secretRecruit30{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.6vh;background:radial-gradient(ellipse at 50% 55%,#542a77 0%,#231235 47%,#100d20 85%);color:#fff;text-align:center;z-index:60}
.secretRecruit30 .sk30{font-size:clamp(14px,3.1vh,25px);letter-spacing:.2em;color:#e0bbff;text-shadow:0 0 12px #c451ff;font-weight:800}
.secretRecruit30 img{height:52vh;max-width:70vw;object-fit:contain;filter:drop-shadow(0 0 16px #ba59ff);animation:sr30 .6s ease-out both}
.secretRecruit30 .sl30{font-size:clamp(20px,4.4vh,36px);font-weight:900;text-shadow:0 0 14px #b34dff}
.secretRecruit30 .ss30{font-size:clamp(12px,2.3vh,18px);color:#d9b8ff}
@keyframes sr30{from{transform:scale(.85);opacity:0}to{transform:none;opacity:1}}`;
    document.head.append(st);
  }
  // 은숙 그림 (보호 대상)
  const allyPrev = drawAlly15;
  drawAlly15 = function (m) {
    if (m.role !== 'ward30') return allyPrev.apply(this, arguments);
    const A = ART.eunsuk, g = c;
    if (A) { const s = 224 * 1.0; g.save(); g.imageSmoothingEnabled = true; g.drawImage(A.idle[0], m.x - s / 2, m.y - s * 167 / 224, s, s); g.restore(); }
    const w = 70, f = Math.max(0, m.hp / m.max);
    g.save(); g.fillStyle = '#0009'; g.fillRect(m.x - w / 2, m.y - 96, w, 9); g.fillStyle = f > .3 ? '#5fd17a' : '#ff5a4a'; g.fillRect(m.x - w / 2 + 1, m.y - 95, (w - 2) * f, 7);
    g.font = 'bold 12px system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeText('은숙 (지켜라!)', m.x, m.y - 101); g.fillText('은숙 (지켜라!)', m.x, m.y - 101); g.restore();
  };

  // ── 대건 생존력 시험 (라이브 규칙 그대로: 공격 불가, 풀숲에 숨기, 오른쪽 위 EXIT, 6번 잡히면 탈락) — 미로 맵(dg_maze)의 숨숲·출구·순찰 시작점 사용 ──
  const inBox = (b, x, y, pad = 0) => Math.abs(x - b.x) <= b.w / 2 + pad && Math.abs(y - b.y) <= b.h / 2 + pad;
  function startMaze(st) {
    const g = G();
    run.maze = { caught: 0, inv: 0, start: { x: p.x, y: p.y }, exit: g.exit, bushes: g.bushes };
    const k = MIN().chaserKind();
    for (let i = 0; i < st.chasers; i++) {
      const r0 = g.patrols[i % Math.max(1, g.patrols.length)]?.[0], q = r0 && MAPS().free(r0.x, r0.y, 20);
      const d = q ? spawnEnemy(k, q.x, q.y) : spawnEnemy(k); if (d) { d.hp = d.max = d.whiteHP = 1e9; d.story30 = run.si; d.maze30 = true; }
    }
  }
  function tickMaze(dt, st) {
    const M = run.maze; M.inv = Math.max(0, M.inv - dt);
    const hidden = M.bushes.some(b => inBox(b, p.x, p.y));
    for (const d of targs) if (d.maze30 && !d.dead) { d.hp = d.max; if (hidden) d.stop = Math.max(d.stop || 0, .2); }
    if (!hidden && !M.inv) for (const d of targs) if (d.maze30 && !d.dead && Math.hypot(d.x - p.x, d.y - p.y) < 34) {
      M.caught++; M.inv = 1.5; banner('잡혔다!', `${M.caught} / ${st.lives}`, '출발점으로 돌아가요', 1.2);
      if (M.caught >= st.lives) { storyFail('6번 잡혀서 탈락했어요'); return; }
      p.x = M.start.x; p.y = M.start.y; break;
    }
    if (M.exit && inBox(M.exit, p.x, p.y, 24)) {
      banner('탈출 성공!', '생존력 시험 합격', '', 1.6);
      run.wave?.mazeExit();                         // README: 출구 도착 시 mazeExit() 먼저
      targs = targs.filter(d => !d.maze30);   // 추격자는 맵이 바뀌므로 바로 치운다 (사라지는 그림이 무도관에 남지 않게)
      clearStage();
    }
  }
  const mapPrev = drawMap14;
  drawMap14 = function () {
    const r = mapPrev.apply(this, arguments);
    const M = run && stage().type === 'maze' && run.maze; if (!M) return r;
    const g = c; g.save(); g.setLineDash([8, 6]); g.lineWidth = 2;
    for (const b of M.bushes) { const inside = inBox(b, p.x, p.y); g.strokeStyle = inside ? '#b8ff9a' : 'rgba(184,255,154,.45)'; g.strokeRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h); }
    g.setLineDash([]);
    const e = M.exit; if (e) { g.fillStyle = 'rgba(255,222,121,.35)'; g.fillRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h); g.fillStyle = '#ffde79'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('EXIT', e.x, e.y + 9); }
    g.restore(); return r;
  };

  // ── 실패 · 성공 ──
  function storyFail(msg) { if (!run || run.failed) return; run.failed = msg; run.wave?.fail(); MIN().clearAll(); enemyFailed = true; clearInput(); }   // 실패 → 예약 공격 취소
  const resPrev = result14;
  result14 = function (title) {
    if (!run) return resPrev.apply(this, arguments);
    const { id, actor } = run, why = run.failed || '쓰러졌어요';
    resPrev.call(this, '미션 실패');            // menu21 은 active() 면 정산을 건너뜀 → run 은 그 뒤에 비움
    endRun(); run = null; tip(''); releaseArt(); allies = allies.filter(a => a.role !== 'ward30'); window.Mission28?.dropRun();
    ui('choices14').textContent = `${why}. 진행은 초기화됩니다. 다시 도전해 보세요.`;
    const box = ui('pauseActions14'); box.hidden = false; ui('resume14').hidden = true;
    let again = document.getElementById('storyAgain30'), back = document.getElementById('storyBack30');
    if (!again) { again = document.createElement('button'); again.id = 'storyAgain30'; box.append(again); back = document.createElement('button'); back.id = 'storyBack30'; box.append(back); }
    again.textContent = '다시 도전'; back.textContent = '스토리 목록'; again.hidden = back.hidden = false; ui('restart14').hidden = true;
    again.onclick = () => { hideMine(); window.menuQA21.open('story'); start(id, actor); };
    back.onclick = () => { hideMine(); window.menuQA21.open('story'); };
  };
  function hideMine() { for (const k of ['storyAgain30', 'storyBack30']) { const b = document.getElementById(k); if (b) b.hidden = true; } const r = ui('restart14'); if (r) r.hidden = false; }
  async function success() {
    const { id } = run; endRun(); run = null; tip(''); releaseArt();
    ended14 = true; enemyPause = true; pause14 = true; pending14 = false; clearInput(); ui('modal14').hidden = true;
    allies = allies.filter(a => a.role !== 'ward30'); window.Mission28?.dropRun();
    const g = window.Story30.grant(id, id);          // 컷신 전에 먼저 저장 → 건너뛰거나 꺼도 영입 유지
    if (!g.ok) window.Renew30?.toast('저장 실패 · 영입이 기록되지 않았어요. 다시 도전해 주세요.');
    await play(id, g.ok && g.isNew);
    hideMine(); window.menuQA21.open('story');
    if (g.ok && g.isNew) window.Renew30?.toast(`신규 캐릭터 ${window.Story30.NAME[id]} 영입 완료!`);
  }
  // 컷신: 그림 장면(자동 넘김·터치·SKIP) 또는 대건 V7 페이지(iframe, 끝나면 메시지)
  // opt: { data, title, lastCap, lastBtn } — 영입 컷신이 아닌 장면(타락 변신)에 쓴다
  function play(id, fanfare = true, opt = {}) {
    const data = opt.data || window.StoryScenes30?.[id]; if (!data) return Promise.resolve();
    const title = opt.title || `${window.Story30.NAME[id]} 영입`;
    window.StoryAudio31?.begin(data);
    return new Promise(res => {
      const layer = document.getElementById('layer30') || document.body;
      const box = document.createElement('div'); box.className = 'modal30 scene30 story30scene';
      if (data.iframe) {
        box.innerHTML = `<div class="sceneFrame30"><iframe title="${title} 컷신" allow="autoplay" src="${data.iframe}"></iframe><button type="button" class="b30 skip30">SKIP</button></div>`;
        layer.append(box);
        const done = () => { window.removeEventListener('message', onMsg); window.StoryAudio31?.stop(); box.remove(); if (fanfare) window.Renew30?.fanfare?.(); res(); };
        const onMsg = e => { if (e.data?.type === data.done) done(); };
        window.addEventListener('message', onMsg); box.querySelector('.skip30').onclick = done; return;
      }
      const scenes = data.scenes, label = data.label || [0, 0];
      box.innerHTML = `<div class="sceneFrame30"><div class="shot30"><div class="in30"><img alt=""><i class="cov30"></i></div></div><button type="button" class="b30 skip30">SKIP</button></div><div class="sceneBar30"><span></span><button type="button" class="b30 main30 next30">다음 ▶</button></div>`;
      layer.append(box);
      const shot = box.querySelector('.shot30'), cov = box.querySelector('.cov30'), img = box.querySelector('img'), cap = box.querySelector('span'), next = box.querySelector('.next30'), skip = box.querySelector('.skip30');
      let i = -1, timer = 0; const last = scenes.length - 1;
      const show = k => {
        clearTimeout(timer); i = k; const s = scenes[k];
        img.src = s.img; img.alt = s.say || '';
        const [w, h] = s.size || [16, 9]; shot.style.aspectRatio = w + ' / ' + h; cov.style.width = (100 * label[0] / w) + '%'; cov.style.height = (100 * label[1] / h) + '%';
        shot.className = 'shot30 mv-' + (s.motion || 'still'); void shot.offsetWidth; shot.classList.add('go30');
        cap.textContent = k === last ? (opt.lastCap || `${title} 완료`) : `${k + 1} / ${scenes.length}`;   // 대사는 그림 말풍선에 있음
        next.textContent = k === last ? (opt.lastBtn || '확인') : '다음 ▶'; skip.hidden = k === last;
        window.StoryAudio31?.show(s);
        if (s.unlock && fanfare && !s.sfx?.some(x=>x[1]==='fanfare')) window.Renew30?.fanfare?.();
        if (k < last) {const deadline=performance.now()+(s.t||2.5)*1000+5000;const advance=()=>{if(i!==k)return;if(window.StoryAudio31?.busy()&&performance.now()<deadline){timer=setTimeout(advance,100);return;}show(k+1)};timer=setTimeout(advance,(s.t||2.5)*1000);}
      };
      const done = () => { clearTimeout(timer); window.StoryAudio31?.stop(); box.remove(); res(); };
      next.onclick = () => { if (i < last) show(i + 1); else done(); };
      shot.onclick = () => { if (i < last) show(i + 1); };
      skip.onclick = () => show(last);
      show(0);
    });
  }

  window.StoryRun30 = { RUN, BOSS, SECRET, start, begin, clear, active, play, prepare, ART, get run() { return run; } };
})();
