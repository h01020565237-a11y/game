// 웨이브 체감 조정 (2026-12-14 사용자 요청). 수치는 전부 아래 CFG 한 곳. QA: WaveTune30.table() 로 웨이브별 배율 확인.
// 1) 난이도: 그동안 v29 일반 적 체력은 웨이브와 상관없이 고정(불량배 125 등), 공격만 +4.5%/웨이브 → 35웨이브도 쉬웠음.
//    라이브 웨이브 곡선(체력 1.06^(W-1) × seasonDifficulty, 공격 1.037^(W-1))을 가져와 W1 = 1배로 맞추고,
//    라이브가 과한 30 이후는 성장률을 낮춤 (사용자: "30웨이브부터 난이도를 조금 줄이면").
// 2) 정예: 9마리마다 1 → 웨이브가 오를수록 7·6·5·4마리마다 1. 정예 체력 2배(라이브 2.5배).
// 3) 마지막(보스) 처치: 슬로우모션 + 보스가 쓰러지는 것까지 보여 준 뒤 카드 선택. 연출 중 플레이어 무적·새 적 안 나옴.
// 4) 드랍(골드·재료): 일정 시간 뒤 깜빡이다 사라짐. 보스 웨이브를 넘기면 남은 드랍 전부 삭제.
// 5) 피격: 캐릭터 붉게 깜빡임 + 화면 가장자리 붉은 번쩍임, 머리 위 작은 HP 바. 정예·보스 HP 바 색 구분은 enemyBar30.
// 스토리 판(StoryRun30.active)과 레이드는 1)~4)를 적용하지 않는다.
(() => {
  'use strict';
  const CFG = {
    hp: { grow: 1.06, lateFrom: 25, lateGrow: 1.065, after30: 1.045 },   // 26~30 은 1.065, 31~ 은 1.045 (라이브 1.06 + 계절 배율 1.3→1.4 보다 낮게)
    atk: { grow: 1.037, after30: 1.025 },                                // 라이브 waveAttackDamage 1.037^(W-1), 31~ 완화
    bossHpPow: 0.4,                                                      // 보스 체력 = 기본 × (일반 배율)^0.4 — 보스는 이미 그 웨이브 기준으로 잡힌 값이라 약하게
    // 41~ (무한 순환, 2026-12-14 결정): 실제 번호로 계속 오르되 한 회차(40웨이브)마다 아래 배수. 41 이 40 보다 쉬워지지 않음.
    // 기획서 v1 1장 표: 일반 체력 +50% · 공격 +25%, 보스 체력 +60%. 웨이브마다 회차 배수^(1/40) 씩 나눠 적용
    loop: { from: 40, len: 40, hp: 1.5, atk: 1.25, bossHp: 1.6 },
    // 순환 보정 (2026-12-15): 앞 맵 적은 기본 능력치가 낮아 41~49 가 38~40 보다 쉬웠다 → 41부터 일반 적 기본 체력 하한, 맵별 공격 보정
    loopFloor: { hp: 200, atk: [1.4, 1.25, 1.15, 1] },
    eliteHp: 2,
    eliteEvery: [[10, 7], [20, 6], [30, 5], [80, 4], [Infinity, 3]],              // [~웨이브, N마리마다 1마리 정예] (웨이브 첫 적은 기존대로 정예)
    drop: { gold: 15, mat: 12, blink: 3 },                               // 초. 마지막 blink 초 동안 깜빡임
    slow: { rate: 0.3, real: 1.4, hold: 0.5 },                           // 보스 처치: 1.4초(실시간) 동안 0.3배속, 쓰러진 뒤 0.5초 쉬고 카드
    hit: { flash: 0.35, bar: true },
  };
  // 라이브 seasonDifficulty(w)[0] (D:\game\index.html 16595) — W1~25 구간만 사용
  const season = W => W <= 5 ? [.60, .65, .72, .80, .75][Math.max(0, W - 1)] : W <= 10 ? .85 + (W - 6) * .05 : W <= 15 ? 1.1 : W <= 20 ? 1.15 : 1.2;
  const baseHp = W => Math.pow(CFG.hp.grow, W - 1) * season(W) / .6;
  const O = CFG.loop, loopK = (W, per) => Math.pow(per, Math.max(0, W - O.from) / O.len);   // 41~ 회차 성장
  function hpMul(W) {
    W = Math.max(1, W | 0); const L = CFG.hp.lateFrom;
    if (W <= L) return baseHp(W);
    const w = Math.min(W, O.from);
    return baseHp(L) * Math.pow(CFG.hp.lateGrow, Math.min(w, 30) - L) * Math.pow(CFG.hp.after30, Math.max(0, w - 30)) * loopK(W, O.hp);
  }
  const atkMul = W => { W = Math.max(1, W | 0); const w = Math.min(W, O.from); return Math.pow(CFG.atk.grow, Math.min(w, 30) - 1) * Math.pow(CFG.atk.after30, Math.max(0, w - 30)) * loopK(W, O.atk); };
  // 보스: 40까지는 일반 배율^0.4, 41~ 은 회차마다 ×1.6 (일반 회차 성장과 별개로 한 번만)
  const bossMul = W => Math.pow(hpMul(Math.min(W, O.from)), CFG.bossHpPow) * loopK(W, O.bossHp);
  const story = () => !!window.StoryRun30?.active?.();
  const waveOn = () => enemyMode === 'wave' && !story();
  const bossKind = k => Object.values(bossKinds18).includes(k);

  // ── 1) 적 피해 배율: index.html 두 곳(적 근접·damageEnemyVictim18)이 이 함수를 부른다 ──
  const loopRamp = W => W > O.from ? Math.min(1, (W - O.from) / 10) : 0;
  window.waveAtk30 = () => waveOn() ? atkMul(waveNo) * (1 + ((CFG.loopFloor.atk[map14] || 1) - 1) * loopRamp(waveNo)) : 1 + .045 * (waveNo - 1);

  // ── 1) 적 체력 + 2) 정예 체력 ──
  const spawnPrev = spawnEnemy;
  spawnEnemy = function (kind, ...rest) {
    const d = spawnPrev.call(this, kind, ...rest);
    if (d && waveOn() && ECFG[kind] && ECFG[kind].hp < 1e5) {
      if (bossKind(kind) && waveNo > O.from) d.max = Math.max(d.max, ECFG[bossKinds18[O.from]]?.hp || 0);   // 순환 보스: 기본 체력을 40웨이브 보스 이상으로 (50 이승우가 40 기섭의 절반이 되지 않게)
      else if (waveNo > O.from && d.max < CFG.loopFloor.hp) d.max = Math.round(d.max + (CFG.loopFloor.hp - d.max) * loopRamp(waveNo));
      const m = bossKind(kind) ? bossMul(waveNo) : hpMul(waveNo) * (kind.endsWith('_elite') ? CFG.eliteHp : 1);
      d.hp = d.max = d.whiteHP = Math.round(d.max * m); d.tune30 = +m.toFixed(2);
    }
    return d;
  };
  // ── 2) 정예 빈도: index.html·yakuza-wave.js·paengo-wave.js 가 부른다 ──
  window.eliteTurn30 = n => { const k = (CFG.eliteEvery.find(([w]) => waveNo <= w) || [0, 9])[1]; return n % k === k - 1; };

  // ── 3) 보스 처치 슬로우모션 ──
  let slow = null;   // { wave, t0, boss, done }
  const showPrev = show14;
  show14 = function () {
    if (waveOn() && bossKindAt18(waveNo) && boss18 && !(slow?.wave === waveNo && slow.done)) {
      if (slow?.wave !== waveNo) startSlow();
      pending14 = false; return;   // 연출 동안은 카드 안 띄우고 전투(쓰러지는 모션)를 계속 돌린다
    }
    return showPrev.apply(this, arguments);
  };
  function startSlow() {
    slow = { wave: waveNo, t0: performance.now(), boss: boss18, done: false };
    slowT = CFG.slow.real; slowRate = CFG.slow.rate; clearInput();
    if (typeof zoomT === 'number') { zoomLife = zoomT = 1.6; zoomAmp = .1; }
    if (typeof stageBanner17 !== 'undefined') { stageBanner17.innerHTML = `<small>WAVE ${waveNo}</small><strong>보스 격파!</strong><span>${ECFG[boss18.kind]?.name || ''}</span>`; stageBanner17.hidden = false; bannerLife17 = 2.2; }
  }
  const slowing = () => !!slow && !slow.done && slow.wave === waveNo && waveOn();
  const spawnNormalPrev = spawnNormal18;
  spawnNormal18 = function () { return slowing() ? null : spawnNormalPrev.apply(this, arguments); };
  const dmgPrev = skillDamageToPlayer;
  skillDamageToPlayer = function (a) { return slowing() ? 0 : dmgPrev.call(this, a); };

  // ── 4) 드랍 소멸 ──
  const deathPrev = enemyDeath;
  enemyDeath = function (d) {
    const n = drops16.length; deathPrev.call(this, d);
    for (let i = n; i < drops16.length; i++) { const q = drops16[i]; if (q.life30 == null) q.life30 = q.type === 'gold' ? CFG.drop.gold : CFG.drop.mat; }
  };
  const advancePrev = advance14;
  advance14 = function () { const was = waveNo; const r = advancePrev.apply(this, arguments); if (bossKindAt18(was)) drops16 = []; return r; };
  const mapPrev = drawMap14;
  drawMap14 = function () {
    const all = drops16, b = CFG.drop.blink, now = performance.now() / 1000;
    drops16 = all.filter(q => !(q.life30 < b) || Math.sin(now * (q.life30 < 1.2 ? 30 : 16)) > -.2);
    try { return mapPrev.apply(this, arguments); } finally { drops16 = all; }
  };

  // ── 5) 피격 표시 ──
  let lastHP = null, hitT = 0, lagHP = 0, lastT = performance.now();
  const stage = document.getElementById('stage14') || document.querySelector('.stage') || document.body;
  const vig = document.createElement('div'); vig.id = 'hitVignette30'; stage.appendChild(vig);
  const css = document.createElement('style');
  css.textContent = `#hitVignette30{position:absolute;inset:0;pointer-events:none;z-index:5;opacity:0;box-shadow:inset 0 0 70px 18px rgba(255,30,30,.85);transition:opacity .05s}`;
  document.head.appendChild(css);
  const inBattle = () => { const m = window.menuQA21?.get?.(); return !(m && m.open) && !ended14; };

  const tickPrev = tick14;
  tick14 = function (dt) {
    const now = performance.now(), real = Math.min(.1, (now - lastT) / 1000); lastT = now;
    // 피격 감지: 어떤 경로로든 HP 가 줄면
    if (lastHP != null && playerHP < lastHP - .5 && inBattle()) hitT = CFG.hit.flash;
    if (lastHP == null || playerHP > lastHP) lagHP = playerHP; lastHP = playerHP;
    hitT = Math.max(0, hitT - real); lagHP = Math.max(playerHP, lagHP - real * maxHP14() * .6);
    vig.style.opacity = hitT > 0 ? (hitT / CFG.hit.flash * .9).toFixed(2) : '0';
    // 드랍 수명 (일시정지·카드 선택·출구 이동 중에는 멈춤)
    if (waveOn() && !enemyPause && !pause14 && !pending14 && !exit14 && dt > 0) {
      let gone = false; for (const q of drops16) if (q.life30 != null && (q.life30 -= dt) <= 0) { q.got = true; gone = true; }
      if (gone) drops16 = drops16.filter(q => !q.got);
    }
    // 보스 슬로우모션: 쓰러지는 모션(d.dead, 실시간으로 줄어듦)도 같이 늦춘다 → 끝나면 카드
    if (slow && !slow.done) {
      if (slow.wave !== waveNo || !waveOn()) slow = null;
      else {
        const b = slow.boss, el = (now - slow.t0) / 1000;
        if (slowT > 0 && b.dead > 0) b.dead = Math.min(1.25, b.dead + real * (1 - slowRate));
        const fallen = !(b.dead > 0) || !targs.includes(b);
        if (fallen && el >= CFG.slow.real + CFG.slow.hold) { slow.done = true; slowT = 0; slowRate = 1; pending14 = true; }
      }
    }
    return tickPrev.apply(this, arguments);
  };
  const resetPrev = reset14;
  reset14 = function () { slow = null; hitT = 0; lastHP = null; return resetPrev.apply(this, arguments); };

  // 캐릭터 붉게 깜빡임
  const playerPrev = player;
  player = function () {
    if (!(hitT > 0)) return playerPrev.apply(this, arguments);
    const on = Math.floor(hitT / .06) % 2 === 0;
    c.save(); if (on) c.filter = 'sepia(1) saturate(7) hue-rotate(-45deg) brightness(1.15)';
    try { return playerPrev.apply(this, arguments); } finally { c.restore(); }
  };
  // 머리 위 HP 바 (월드 좌표, 캐릭터·적을 다 그린 뒤)
  const topPrev = skillDrawTop;
  skillDrawTop = function () {
    const r = topPrev.apply(this, arguments);
    if (CFG.hit.bar && inBattle() && !document.body.classList.contains('raidIntro17')) {
      const max = maxHP14(), k = Math.max(0, Math.min(1, playerHP / max)), w = 48, h = 6, x = p.x - w / 2, y = p.y - HEAD30;
      c.save();
      c.fillStyle = '#1b1512'; c.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
      c.fillStyle = '#5a4a3e'; c.fillRect(x, y, w, h);
      c.fillStyle = '#fff0ce'; c.fillRect(x, y, w * Math.min(1, lagHP / max), h);
      c.fillStyle = hitT > 0 && Math.floor(hitT / .06) % 2 === 0 ? '#ffffff' : k > .5 ? '#5bd46a' : k > .25 ? '#f2c94c' : '#ef4b3f';
      c.fillRect(x, y, w * k, h);
      c.restore();
    }
    return r;
  };
  const HEAD30 = 112;   // 발밑(p.y) → HP 바 높이(px). 캐릭터 그림 키에 맞춤

  // ── 6) 소환수 트레이너(남·여) 크기: 같은 1.3배여도 그림 자체가 작아 다른 병사(곤충채집 소년 등)보다 키가 약 18% 작았음 → 1.22배 ──
  const TRAINER_SCALE = 1.22;
  const scalePrev = enemyScale19;
  enemyScale19 = function (d) { const s = scalePrev.call(this, d); return /^arena_(snake|gas)_trainer/.test(d?.kind || '') ? s * TRAINER_SCALE : s; };

  // ── 7) QA 웨이브 타이머 (2026-12-14): 제한 시간 기준을 사람 플레이로 재기 위함. QA 모드(.qaOnly30)에서만 보임 ──
  // 전투 시간(일시정지·카드 선택·출구 이동 중 멈춤)으로 웨이브 시작 → 목표 처치 달성(또는 사망)까지.
  // 기록은 localStorage 에 최근 100판. 타이머를 누르면 최근 10판 목록.
  const TIMES_KEY = 'juyeop.qa.waveTimes30';
  const tm = { wave: null, t: 0, done: null };
  const timerEl = document.createElement('small'); timerEl.id = 'waveTime30'; timerEl.className = 'qaOnly30';
  timerEl.style.cssText = 'display:block;font-variant-numeric:tabular-nums;color:#ffe7a8;cursor:pointer;pointer-events:auto';
  document.getElementById('kills14')?.after(timerEl);
  const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  const readTimes = () => { try { const a = JSON.parse(localStorage.getItem(TIMES_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  function record(result) {
    const actor = window.QAActor?.active, eq = window.Wear27 && actor ? Wear27.equipped(actor) : {};
    const gear = Object.values(eq).filter(Boolean).map(i => `${Wear27.def(i).name} ${Wear27.GRADES[i.grade]}+${i.lv}`);
    const row = { at: new Date().toISOString(), wave: tm.wave, result, time: +tm.t.toFixed(1), actor, weapon: typeof weapon === 'string' ? weapon : null, gear, cards: { ...levels14 }, hp: Math.round(playerHP) };
    const a = readTimes(); a.push(row); try { localStorage.setItem(TIMES_KEY, JSON.stringify(a.slice(-100))); } catch (_) { }
  }
  timerEl.onclick = e => {
    e.stopPropagation();
    const a = readTimes().slice(-10).reverse();
    alert(a.length ? a.map(r => `W${r.wave} ${r.result === 'clear' ? '클리어' : '사망'} ${fmt(r.time)} · ${r.weapon || ''} · 장비 ${r.gear.length ? r.gear.join(', ') : '없음'}`).join('\n') : '기록 없음');
  };
  const timerTick = dt => {
    if (!waveOn() || !inBattle()) return;
    if (tm.wave !== waveNo) { tm.wave = waveNo; tm.t = 0; tm.done = null; }
    if (!tm.done) {
      if (enemyFailed) { tm.done = 'dead'; record('dead'); }
      else if (enemyKills >= enemyGoal) { tm.done = 'clear'; record('clear'); }
      else if (!enemyPause && !pause14 && !pending14 && !exit14 && dt > 0) tm.t += dt;
    }
    showTimer();
  };
  function showTimer() {
    const txt = tm.done ? `W${tm.wave} ${tm.done === 'clear' ? '클리어' : '사망'} ${fmt(tm.t)}` : `⏱ ${fmt(tm.t)}`;
    if (timerEl.textContent !== txt) timerEl.textContent = txt;
  }
  // 사망하면 게임이 tick14 를 더 부르지 않아서 따로 감시
  // (본 스크립트가 아직 초기화 전이거나 실패한 페이지에서도 오류를 쏟지 않게 try)
  setInterval(() => {
    try { if (enemyFailed && !tm.done && tm.wave === waveNo && waveOn()) { tm.done = 'dead'; record('dead'); showTimer(); } } catch (_) { }
  }, 250);
  const tickTimerPrev = tick14;
  tick14 = function (dt) { try { timerTick(dt); } catch (e) { if (!tm.err) { tm.err = String(e); console.warn('[wave-tune30] 타이머 오류', e); } } return tickTimerPrev.apply(this, arguments); };
  const resetTimerPrev = reset14;
  reset14 = function () { tm.wave = null; tm.t = 0; tm.done = null; return resetTimerPrev.apply(this, arguments); };

  window.WaveTune30 = {
    CFG, hpMul, atkMul, story,
    times: () => readTimes(), clearTimes: () => localStorage.removeItem(TIMES_KEY), timer: () => ({ ...tm }),
    table: (to = 50) => Array.from({ length: to }, (_, i) => i + 1).map(W => ({ W, hp: +hpMul(W).toFixed(2), boss: +bossMul(W).toFixed(2), atk: +atkMul(W).toFixed(2), elite: '1/' + (CFG.eliteEvery.find(([w]) => W <= w) || [0, 9])[1] })),
    state: () => ({ slow: slow && { ...slow, boss: undefined, el: (performance.now() - slow.t0) / 1000 }, hitT, drops: drops16.map(q => ({ type: q.type, life: q.life30 })) }),
  };
})();

// 일반·정예·보스 HP 바 (index.html drawEnemy 가 부른다). 정예 = 주황 + 금테 + 조금 넓게, 보스 = 보라 + 더 넓게
function enemyBar30(d, yy) {
  const boss = !!d.boss18, elite = !boss && d.kind?.endsWith('_elite');
  const w = boss ? 60 : elite ? 46 : 38, x = d.x - w / 2, h = boss ? 7 : elite ? 6 : 5;
  rect(x, yy, w, h, boss ? '#2a1838' : elite ? '#5a3a0a' : '#402d2b');
  if (boss || elite) { c.save(); c.strokeStyle = boss ? '#d9a8ff' : '#ffd35a'; c.lineWidth = 1.5; c.strokeRect(x - .75, yy - .75, w + 1.5, h + 1.5); c.restore(); }
  rect(x + 1, yy + 1, (w - 2) * d.whiteHP / d.max, h - 2, '#fff0ce');
  rect(x + 1, yy + 1, (w - 2) * Math.max(0, d.hp) / d.max, h - 2, boss ? '#a24ff0' : elite ? '#ff9a1f' : '#c94f43');
}