// 월드 레이드 지영 (라이브 D:\game\index.html 15977~16143행 JY_BOSS·jyTick·jyDrawDanger 를 옮김).
// 기존 수치 유지. 2026-12-18: 준비된 스킬을 대기 시간 가중치 랜덤으로 선택.
// 2026-12-13 사용자 결정: 맵이 넓어 전체 화면 X빔은 피할 수 없으므로 삭제. 대신 순간이동(플레이어 주변 무작위) → 연쇄 충격파(인계서 jy_ring), 30초 뒤 첫 사용, 이후 20초마다.
// 엄폐물 2곳은 이제 그냥 장애물. 2026-12-14: 터져라!(풍선)·다 귀찮아!!(회전 광선)도 체력 조건 없이 일반 패턴으로, 피해는 체력 단계별로 증가.
// 그림: 아군 지영 모델을 카툰 8방향으로 구운 것(tools/boss-bake/jiyoung-bake.js → assets/bosses/jiyoung_raid) + 보라 오라 (2026-12-14).
// 2026-12-13 베리 소환 (Berry_Claude_v5.md): 돌진의 주체는 베리 (지영 본체는 돌진하지 않음). 개체·그림은 berry.js, 여기서는 언제 부르고
// 다른 위험 패턴과 겹치지 않게 하는 것만. 베리가 예고~물기 중이면 새 위험 패턴을 보류, 위험 패턴 중이면 베리 공격이 대기.
(() => {
  'use strict';
  const RC = window.RaidCore, K = RC.K, { dist, angDelta } = RC;
  const KIND = 'raidJiyoung';
  const J = {
    spd: .65 * 136 * K, spdRage: .85 * 136 * K, r: 52,
    basic: { dmg: 350, range: 240 * K, rangeRage: 280 * K, cd: 1.5, cdRage: 1.2, wind: 1.4, arc: Math.PI / 3 },
    dashi: { cd: 8, cdRage: 7, tele: 1.4, lag: 1.2, lagRage: 1, range: 280 * K, rangeRage: 320 * K, arc: Math.PI / 4, dmg: 900, push: 90 * K, slow: .20, slowRage: .30, slowDur: 2, first: 4 },
    sleep: { first: 25, every: 30, dur: 8, shield: 5000, bonus: 10000, expose: 5, failDur: 5, failSpeed: 1.5, failDmg: 1.3, failCD: .7 },
    // 순간이동 → 연쇄 충격파. 띠 반경은 인계서 [0,120,240,360](논리) × K, 시간·피해는 인계서 그대로
    warp: { first: 30, every: 20, out: 1, near: [260, 380], tries: 40, warn: 1.2, bands: [0, 120 * K, 240 * K, 360 * K], offs: [0, .45, .9], dmg: 450, cap: 2, lag: .65, flash: .3 },
    // 2026-12-14 사용자 결정: 인계서 9.2의 '터져라!'(HP≤70%)·'다 귀찮아!!'(HP≤30%)를 체력 조건 없이 일반 패턴으로. 대신 체력이 낮을수록 피해가 세짐
    // 피해량은 보스 체력과 무관하게 고정. 시간·개수·간격은 인계서 그대로, 거리는 ×K.
    balloon: { first: 12, cd: 15, retry: 3, tele: 1.5, n: 6, nearP: 2, nearR: [70 * K, 150 * K], centerR: 330 * K, gap: 170 * K, r: 80 * K, step: .45, lag: .7, cap: 2,
      dmg: 400, hp: 300, safeR: 200 * K },   // 풍선 HP: 인계서 '평타 2회분' 제안. 동기 평타 ≈130 기준 임시 300
    rotate: { first: 40, cd: 24, walk: 4, tele: 2, dur: 5, sweep: Math.PI, tick: .5, half: 22 * K, len: 4000, lag: 1, dmg: 220 },
    minGap: 1.5, chase: 110 * K, rage: .3,
    meleeWait: 18, meleeApproach: 5,
    pan: { window: 1.5, stun: 3 }, energy: { dur: 3, mul: 1.3 },
  };
  Object.assign(ECFG, { [KIND]: { name: '지영', hp: RC.CFG.hp, spd: J.spd, range: 0, dur: 1, hit: .6, damage: 0, def: 0, color: '#c58de8' },
    raidBalloon: { name: '풍선', hp: J.balloon.hp, spd: 0, range: 0, dur: 1, hit: 0, damage: 0, def: 0, color: '#e6b3ff' } });
  const v = (S, o, k) => S.rage && o[k + 'Rage'] != null ? o[k + 'Rage'] : o[k];

  // ---------- 터져라! (풍선 폭탄) ----------
  // 풍선은 targs 에 넣는 진짜 표적이라 평타·스킬로 터뜨릴 수 있다 (보스 피해·보급 게이지에는 안 들어감: 보급은 보스 HP 만 잰다).
  const dropBalloon = d => { const i = targs.indexOf(d); if (i >= 0) targs.splice(i, 1); };
  function balloonSpots(R, b) {
    const B = J.balloon, out = [], ok = q => RC.valid(q.x, q.y, 30) && dist(q, b) > b.r + 50 && out.every(o => dist(o, q) >= B.gap);
    const around = (c, r0, r1, n) => { for (let k = 0, got = 0; k < 80 && got < n; k++) { const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0), q = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; if (ok(q)) { out.push(q); got++; } } };
    around(p, B.nearR[0], B.nearR[1], B.nearP); around(R.geo.pt.star, 0, B.centerR, B.n - out.length);
    // 플레이어가 피할 자리가 있는지: 가까이에 모든 폭발 밖이면서 곧장 갈 수 있는 곳. 없으면 하나씩 줄인다 (최소 3개, 안 되면 보류)
    const safe = () => { for (let k = 0; k < 48; k++) { const a = k * Math.PI / 12, r = (k % 2 ? .5 : 1) * B.safeR, q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }; if (RC.valid(q.x, q.y, 16) && out.every(o => dist(o, q) > B.r + 16) && RC.pathClear(p, q, 16)) return true; } return false; };
    while (out.length >= 3 && !safe()) out.pop();
    return out.length >= 3 ? out : null;
  }
  function startBalloon(R, b) {
    const spots = balloonSpots(R, b); if (!spots) { b.jy.balloonCD = J.balloon.retry; return false; }
    const list = spots.map((q, i) => { const d = spawnEnemy('raidBalloon', q.x, q.y); d.raidBalloon = true; d.r = 26; return { x: q.x, y: q.y, d, at: i * J.balloon.step, done: false, popped: false }; });
    b.jy.balloon = { phase: 'tele', t: 0, list, hits: 0 }; b.moving = false; RC.face(b, Math.atan2(p.y - b.y, p.x - b.x)); RC.say('터져라!', 1.6);
    return true;
  }
  function endBalloon(S) { if (!S.balloon) return; for (const o of S.balloon.list) dropBalloon(o.d); S.balloon = null; }
  function tickBalloon(R, b, dt, dmgMul) {
    const S = b.jy, w = S.balloon, B = J.balloon; w.t += dt;
    for (const o of w.list) {
      if (o.done) continue; o.d.x = o.x; o.d.y = o.y;   // 밀려도 제자리 (폭발 위치 = 예고 위치)
      if (o.d.hp <= 0 || o.d.dead > 0) { o.done = o.popped = true; dropBalloon(o.d); RC.text(o.x, o.y - 90, '펑!', '#ffffff', .6); }
    }
    if (w.phase === 'tele') { if (w.t >= B.tele) { w.phase = 'boom'; w.t = 0; } return; }
    for (const o of w.list) {
      if (o.done || w.t < o.at) continue; o.done = true; dropBalloon(o.d); o.flash = .35;
      const dmg = B.dmg * dmgMul, inside = q => dist(q, o) <= B.r;
      if (w.hits < B.cap && inside(p) && RC.hurt(dmg)) w.hits++;
      RC.hurtPets(dmg * .5, inside); RC.shake(3);
    }
    for (const o of w.list) if (o.flash > 0) o.flash -= dt;
    const last = Math.max(...w.list.filter(o => !o.popped).map(o => o.at), -1);
    if (w.list.every(o => o.done) && w.t >= last + B.lag) { endBalloon(S); S.balloonCD = B.cd; S.lag = J.minGap; }
  }

  // ---------- 다 귀찮아!! (회전 광선) ----------
  // 별 문양 가운데로 걸어감(최대 4초) → 2초 예고(십자 4줄 + 회전 화살표) → 5초 동안 180° 회전, 0.5초마다 판정 → 1초 후딜. 엄폐물도 통과.
  function startRotate(R, b) { b.jy.rot = { phase: 'walk', t: 0, a0: 0, dir: 1, ticks: 0 }; RC.say('다 귀찮아!!', 1.6); return true; }
  const armAngles = (w, t) => { const a = w.a0 + w.dir * J.rotate.sweep * Math.min(1, t / J.rotate.dur); return [0, 1, 2, 3].map(k => a + k * Math.PI / 2); };
  function onBeam(b, q, angs, pad) {
    const dx = q.x - b.x, dy = q.y - b.y;
    return angs.some(a => { const ux = Math.cos(a), uy = Math.sin(a), along = dx * ux + dy * uy; return along > -pad && along < J.rotate.len && Math.abs(dx * uy - dy * ux) <= J.rotate.half + pad; });
  }
  function tickRotate(R, b, dt, dmgMul, spd) {
    const S = b.jy, w = S.rot, T = J.rotate, star = R.geo.pt.star; w.t += dt;
    if (w.phase === 'walk') {
      if (dist(b, star) > 14 && w.t < T.walk && RC.walkTo(b, star.x, star.y, dt, spd)) return;
      w.phase = 'tele'; w.t = 0; w.a0 = Math.random() * Math.PI / 2; w.dir = Math.random() < .5 ? 1 : -1; b.moving = false; b.nav = null; return;
    }
    if (w.phase === 'tele') { RC.face(b, w.a0); if (w.t >= T.tele) { w.phase = 'fire'; w.t = 0; } return; }
    if (w.phase === 'fire') {
      const angs = armAngles(w, w.t); RC.face(b, angs[0]);
      while (w.ticks < T.dur / T.tick && w.t >= (w.ticks + 1) * T.tick) {
        w.ticks++; const dmg = T.dmg * dmgMul;
        if (onBeam(b, p, angs, 14)) RC.hurt(dmg);
        RC.hurtPets(dmg * .5, q => onBeam(b, q, angs, 14));
      }
      if (w.t >= T.dur) { w.phase = 'lag'; w.t = 0; }
      return;
    }
    if (w.t >= T.lag) { S.rot = null; S.rotCD = T.cd; S.lag = J.minGap; }
  }

  function startTele(R, b, kind) {
    const S=b.jy,q=nearestVictim20(b),ang=Math.atan2(q.y-b.y,q.x-b.x);
    if (kind === 'basic') { const t = J.basic.wind; S.tele = { kind, t, dur: t, ang, range: v(S, J.basic, 'range') }; }
    if (kind === 'dashi') { const t = J.dashi.tele, i = Math.floor(Math.random() * 4), j = (i + 1 + Math.floor(Math.random() * 3)) % 4; S.tele = { kind, t, dur: t, ang: i * Math.PI / 2, dirs: [i * Math.PI / 2, j * Math.PI / 2], range: v(S, J.dashi, 'range') }; RC.say('따쉬!', 1); }
    RC.face(b, S.tele.ang); b.moving = false;
  }
  // 플레이어에게서 near 거리만큼 떨어진, 보스가 설 수 있는 무작위 지점. 못 찾으면 제자리.
  function warpSpot(R, b) {
    const W = J.warp;
    for (let i = 0; i < W.tries; i++) { const a = Math.random() * Math.PI * 2, r = W.near[0] + Math.random() * (W.near[1] - W.near[0]), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (RC.valid(x, y, b.r)) return { x, y }; }
    return { x: b.x, y: b.y };
  }
  function startWarp(R, b) {
    const S = b.jy, to = warpSpot(R, b);
    S.warp = { phase: 'out', t: 0, from: { x: b.x, y: b.y }, to, hits: 0, count: 0, flash: [] }; b.moving = false;
    RC.say(S.rage ? '가까이 오지 마! · 폭주' : '가까이 오지 마!', J.warp.out + J.warp.warn);
  }
  // 순간이동 중·충격파 중 (한 번에 위험 패턴 하나만)
  function tickWarp(R, b, dt, dmgMul) {
    const S = b.jy, w = S.warp, W = J.warp; w.t += dt; w.flash = w.flash.filter(f => (f.t -= dt) > 0);
    if (w.phase === 'out') {
      if (w.t < W.out) return;
      b.x = w.to.x; b.y = w.to.y; b.nav = null; RC.face(b, Math.atan2(p.y - b.y, p.x - b.x)); RC.shake(4);
      w.phase = 'ring'; w.t = 0; return;
    }
    while (w.count < 3 && w.t >= W.warn + W.offs[w.count]) {
      const i = w.count++, r0 = W.bands[i], r1 = W.bands[i + 1], inBand = q => { const d = dist(b, q); return d >= r0 && (i === 2 ? d <= r1 : d < r1); }, dmg = v(S, W, 'dmg') * dmgMul;
      if (w.hits < W.cap && inBand(p) && RC.hurt(dmg)) w.hits++;
      RC.hurtPets(dmg * .5, inBand); w.flash.push({ i, t: W.flash }); RC.shake(3);
    }
    if (w.count >= 3 && w.t >= W.warn + W.offs[2] + W.lag) { S.warp = null; S.lag = J.minGap; S.dashiCD = Math.max(S.dashiCD, 2); S.basicCD = Math.max(S.basicCD, .6); }
  }
  function shieldBreak(R, b) {
    const S = b.jy; if (!(S.sleep > 0)) return; S.sleep = 0; raid16.shield = 0;
    const real = Math.min(J.sleep.bonus, Math.max(0, b.hp)); b.hp -= real; R.creditSkip += real;   // 보호막 파괴 보너스는 보급 게이지 제외
    S.expose = J.sleep.expose; RC.text(b.x, b.y - 420, '보호막 파괴! -' + real.toLocaleString(), '#9fe2ff', 1.1); RC.shake(6); RC.say('보호막 파괴! · 5초 무방비', 2);
  }
  function panCounter(R, b) {
    const S = b.jy, P = R.jyPan; R.jyPan = null;
    const i = R.items[P.slot] === 7 ? P.slot : R.items.indexOf(7); if (i >= 0) R.items[i] = null; RC.renderItems();
    S.panStun = J.pan.stun; S.dashiCD = v(S, J.dashi, 'cd'); S.basicCD = Math.max(S.basicCD, .6); S.lag = J.minGap;
    RC.text(p.x, p.y - 120, '🍳 팅!', '#ffe7a0'); RC.shake(6); RC.say('프라이팬 카운터! · 지영 3초 그로기', 2);
  }
  // ---------- 베리 소환 ----------
  const BerryCfg = () => window.Berry?.CFG.boss;
  function berryCall(R, b) {
    const S = b.jy, ang = Math.atan2(p.y - b.y, p.x - b.x), from = { x: b.x + Math.cos(ang) * b.r, y: b.y + Math.sin(ang) * b.r };
    const at = Berry.spot(Berry.bossCtx(R), from, ang);
    if (!at) { S.berryCD = BerryCfg().retry; return false; }   // 자리가 없으면 쿨타임 소비 없이 나중에 다시
    S.berryCall = { t: 0, dur: BerryCfg().tele, spot: at }; RC.face(b, ang); b.moving = false; RC.say('베리 소환!', 1.4);
    return true;
  }
  function tickBerryCall(R, b, dt) {
    const S = b.jy, w = S.berryCall; w.t += dt; if (w.t < w.dur) return;
    S.berryCall = null; S.lag = J.minGap;
    const at = Berry.CFG && RC.valid(w.spot.x, w.spot.y, 14) ? w.spot : Berry.spot(Berry.bossCtx(R), b, Math.atan2(p.y - b.y, p.x - b.x));
    if (!at) { S.berryCD = BerryCfg().retry; return; }
    S.berry = Berry.spawn('boss', Berry.bossCtx(R), at.x, at.y, at.ang); S.berryCD = BerryCfg().cd;   // 생성 성공부터 유지·쿨타임
  }
  function cancelBerry(S) { S.berryCall = null; if (S.berry) Berry.cancelAttack(S.berry); }

  // 모든 사용 가능 패턴을 같은 후보군에서 추첨. 준비 완료 후 기다린 시간이 길수록 가중치가 커진다.
  // cooldown/주기/사거리 조건은 유지하며, 다른 후보가 있으면 직전 성공 패턴을 뒤로 미룬다.
  function startPattern(R, b, kind) {
    const S = b.jy;
    if (kind === 'sleep') {
      S.sleep = J.sleep.dur; raid16.shield = J.sleep.shield; S.lastShield = raid16.shield;
      S.nextSleep = S.t + J.sleep.every;
      RC.say(`${J.sleep.dur}초 안에 보호막 ${J.sleep.shield.toLocaleString()}을 깨세요!`, 2.2);
    } else if (kind === 'warp') {
      S.nextWarp = S.t + J.warp.every; startWarp(R, b);
    } else if (kind === 'rotate') {
      if (!startRotate(R, b)) return false;
    } else if (kind === 'balloon') {
      if (!startBalloon(R, b)) return false;
    } else if (kind === 'berry') {
      if (!berryCall(R, b)) return false;
    } else {
      startTele(R, b, kind);
    }
    S.lastPattern = kind;
    if (kind === 'basic' || kind === 'dashi') { S.meleeLast[kind] = S.t; S.meleePlan = null; }
    return true;
  }
  function choosePattern(R, b, d, hidden) {
    const S = b.jy, ready = [];
    const add = (kind, wait, allowed = true) => {
      if (allowed && wait >= 0) {
        const age = Math.min(60, wait);
        ready.push({ kind, age, weight: 1 + (age / 3) ** 3 });
      }
    };
    add('sleep', S.t - S.nextSleep);
    add('warp', S.t - S.nextWarp);
    add('rotate', -S.rotCD, !hidden);
    add('balloon', -S.balloonCD, !hidden);
    add('berry', -S.berryCD, !!window.Berry && !S.berry && !hidden);
    add('dashi', -S.dashiCD, d <= v(S, J.dashi, 'range') + 40 && !hidden);
    add('basic', -S.basicCD, d <= v(S, J.basic, 'range') - 10 && !hidden);
    // 풍선/베리의 유효 위치 선정 실패 시 같은 프레임에 남은 후보를 재추첨한다.
    while (ready.length) {
      const other = ready.filter(q => q.kind !== S.lastPattern);
      const eligible = other.length ? other : ready;
      const pool = eligible;
      let roll = Math.random() * pool.reduce((sum, q) => sum + q.weight, 0);
      let chosen = pool[pool.length - 1];
      for (const q of pool) { if ((roll -= q.weight) < 0) { chosen = q; break; } }
      ready.splice(ready.indexOf(chosen), 1);
      if (startPattern(R, b, chosen.kind)) return true;
    }
    return false;
  }

  // 오래 미사용한 근접 패턴은 실제 사거리로 접근해 사용. 도망/장애물로 접근 실패 시 다른 패턴에도 기회를 준다.
  function overdueMelee(S, hidden) {
    if (hidden || S.t < S.meleeRetry) return null;
    return ['basic','dashi'].filter(k => S[k+'CD'] <= 0 && S.t-S.meleeLast[k]>=J.meleeWait)
      .sort((a,b)=>S.meleeLast[a]-S.meleeLast[b])[0] || null;
  }
  function tick(R, dt) {
    const b = R.boss, S = b.jy;
    // 베리: 유지 시간은 전투 시계로 계속 줄어든다 (보스가 무슨 상태든)
    if (window.Berry) { S.berryCD -= dt; if (S.berry) { Berry.tick(S.berry, dt); if (S.berry.gone) S.berry = null; } }
    R.impact && (R.impact.t -= dt); R.bImpact && (R.bImpact.t -= dt);
    // 에너지 드링크: 보호막에 들어간 피해 +30%
    const sh = raid16.shield; if (R.jyEnergy > 0 && sh < S.lastShield) raid16.shield = Math.max(0, sh - (S.lastShield - sh) * (J.energy.mul - 1));
    S.lastShield = raid16.shield; R.jyEnergy = Math.max(0, (R.jyEnergy || 0) - dt);
    if (R.jyPan) { R.jyPan.t -= dt; if (R.jyPan.t <= 0) { R.jyPan = null; RC.say('프라이팬 타이밍 놓침 · 아이템은 그대로', 1.4); RC.renderItems(); } }
    S.t += dt; const boosted = S.t < S.failUntil, cdMul = boosted ? J.sleep.failCD : 1, dmgMul = boosted ? J.sleep.failDmg : 1;
    S.basicCD -= dt / cdMul; S.dashiCD -= dt / cdMul;
    if (!S.balloon) S.balloonCD -= dt; if (!S.rot) S.rotCD -= dt;   // 쿨타임은 패턴이 끝난 뒤부터 (인계서)
    if (!S.rage && b.hp / b.max <= J.rage) { S.rage = true; S.nextSleep = Math.min(S.nextSleep, S.t + J.sleep.every); RC.say('지영 폭주!', 1.8); cancelBerry(S); }   // 강제 페이즈 전환이 우선
    const spd = (S.rage ? J.spdRage : J.spd) * (boosted ? J.sleep.failSpeed : 1);
    // 1) 순간이동·연쇄 충격파 중 (최우선)
    if (S.warp) { tickWarp(R, b, dt, dmgMul); return; }
    if (S.balloon) { tickBalloon(R, b, dt, dmgMul); return; }
    if (S.rot) { tickRotate(R, b, dt, dmgMul, spd); return; }
    // 2) 수면 (보호막). 깨지 못하면 5초 강화
    if (S.sleep > 0) {
      if (raid16.shield <= 0) { shieldBreak(R, b); return; }
      S.sleep -= dt; if (S.sleep <= 0) { S.sleep = 0; const expiredShield = Math.max(0, raid16.shield); R.lastShield = Math.max(0, R.lastShield - expiredShield); raid16.shield = 0; S.lastShield = 0; S.failUntil = S.t + J.sleep.failDur; S.basicCD = S.dashiCD = S.lag = 0; RC.say('보호막 파괴 실패! · 5초간 강화', 2); }
      return;
    }
    if (S.expose > 0) { S.expose = Math.max(0, S.expose - dt); return; }
    if (S.panStun > 0) { S.panStun = Math.max(0, S.panStun - dt); return; }
    if (S.berryCall) { tickBerryCall(R, b, dt); return; }
    // 3) 예고 중
    if (S.tele) {
      const a = S.tele; a.t -= dt; if (a.t > 0) return; S.tele = null;
      const toP = Math.atan2(p.y - b.y, p.x - b.x), d = dist(b, p);
      if (a.kind === 'basic') { if (d <= a.range && Math.abs(angDelta(toP, a.ang)) <= J.basic.arc) RC.hurt(v(S, J.basic, 'dmg') * dmgMul); RC.hurtPets(v(S, J.basic, 'dmg') * dmgMul * .5, q => dist(b, q) <= a.range && Math.abs(angDelta(Math.atan2(q.y - b.y, q.x - b.x), a.ang)) <= J.basic.arc); R.bImpact = { x: b.x, y: b.y, ang: a.ang, range: a.range, t: .3 }; S.basicCD = v(S, J.basic, 'cd'); S.lag = J.minGap; }
      if (a.kind === 'dashi') {
        const inHit = d <= a.range && a.dirs.some(dir => Math.abs(angDelta(toP, dir)) <= J.dashi.arc);
        if (inHit && R.jyPan) panCounter(R, b);
        else {
          if (inHit && RC.hurt(v(S, J.dashi, 'dmg') * dmgMul)) { RC.push(p, p.x - b.x, p.y - b.y, J.dashi.push); const sl = v(S, J.dashi, 'slow'); buff('speed', J.dashi.slowDur, 1 - sl); RC.text(p.x, p.y - 110, '이동속도 -' + Math.round(sl * 100) + '%', '#a8ddff'); }
          RC.hurtPets(v(S, J.dashi, 'dmg') * dmgMul * .5, q => dist(b, q) <= a.range && a.dirs.some(dir => Math.abs(angDelta(Math.atan2(q.y - b.y, q.x - b.x), dir)) <= J.dashi.arc));
          R.impact = { kind: 'dashi', x: b.x, y: b.y, t: .4, dirs: a.dirs, range: a.range }; RC.shake(4);
          S.dashiCD = v(S, J.dashi, 'cd'); S.basicCD = Math.max(S.basicCD, .6); S.lag = Math.max(J.minGap, v(S, J.dashi, 'lag'));
        }
      }
      return;
    }
    if (S.lag > 0) { S.lag -= dt / cdMul; return; }
    // 베리 예고~물기 중에는 다른 위험 패턴 시작을 보류하고 따라가기만
    if (window.Berry?.busy(S.berry)) { const d = dist(b, p); if (d > J.chase && !buffs.stealth) RC.walkTo(b, p.x, p.y, dt, spd); else RC.face(b, Math.atan2(p.y - b.y, p.x - b.x)); return; }
    // 4) 다음 행동: 준비된 패턴 중 미사용 대기 시간 가중치로 추첨.
    if (S.forced) {
      const k = S.forced; S.forced = null;
      if (k === 'berry' && S.berry) { Berry.remove(S.berry); S.berry = null; }
      if (startPattern(R, b, k)) return;
    }
    const target20=nearestVictim20(b),d=dist(b,target20),hidden=!!buffs.stealth&&target20===p;
    const overdue = overdueMelee(S, hidden);
    if (overdue) {
      const range = v(S, J[overdue], 'range') - 10;
      if (d <= range) { startPattern(R, b, overdue); return; }
      if (!S.meleePlan || S.meleePlan.kind !== overdue) S.meleePlan = {kind:overdue, until:S.t+J.meleeApproach};
      if (S.t < S.meleePlan.until) { RC.walkTo(b,target20.x,target20.y,dt,spd); return; }
      S.meleePlan = null; S.meleeRetry = S.t + 3;
    } else S.meleePlan = null;
    if (choosePattern(R, b, d, hidden)) return;
    if(d>J.chase&&!hidden)RC.walkTo(b,target20.x,target20.y,dt,spd);else RC.face(b,Math.atan2(target20.y-b.y,target20.x-b.x));
  }

  // ---------- 그림 ----------
  function sector(x, y, r, ang, arc, fill, stroke) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, ang - arc, ang + arc); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 3; c.stroke(); } }
  // 도착 마법진 + 3단 띠 예고 (판정과 같은 반경)
  function annulus(x, y, r0, r1) { c.beginPath(); c.ellipse(x, y, r1, r1, 0, 0, Math.PI * 2); if (r0 > 0) c.ellipse(x, y, r0, r0, 0, 0, Math.PI * 2, true); }
  function drawWarp(R, b, w) {
    const W = J.warp, t = R.t;
    if (w.phase === 'out') {
      const q = Math.min(1, w.t / W.out), x = w.to.x, y = w.to.y;
      c.save(); c.translate(x, y); c.globalAlpha = .35 + .65 * q; c.strokeStyle = '#c77dff'; c.lineWidth = 6;
      c.beginPath(); c.ellipse(0, 0, 90, 90, 0, 0, Math.PI * 2); c.stroke();
      c.rotate(t * 3); c.setLineDash([22, 14]); c.beginPath(); c.ellipse(0, 0, 70, 70, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#a63cff40'; c.beginPath(); c.ellipse(0, 0, 90 * q, 90 * q, 0, 0, Math.PI * 2); c.fill(); c.restore();
      c.save(); c.globalAlpha = .25 * q; c.strokeStyle = '#d9a6ff'; c.lineWidth = 3; c.setLineDash([16, 12]);
      for (const r of W.bands.slice(1)) { c.beginPath(); c.ellipse(x, y, r, r, 0, 0, Math.PI * 2); c.stroke(); } c.restore();
      return;
    }
    c.save();
    for (let i = w.count; i < 3; i++) {
      const at = W.warn + W.offs[i], left = at - w.t, next = i === w.count, hot = next && left < .35;
      annulus(b.x, b.y, W.bands[i], W.bands[i + 1]);
      c.fillStyle = hot ? '#ff5fd8' + (Math.sin(t * 40) > 0 ? '80' : '55') : next ? '#9b30ff66' : '#9b30ff30'; c.fill('evenodd');
    }
    c.strokeStyle = '#f3e2ffdd'; c.lineWidth = 5;
    for (let i = w.count; i < 3; i++) { c.beginPath(); c.ellipse(b.x, b.y, W.bands[i + 1], W.bands[i + 1], 0, 0, Math.PI * 2); c.stroke(); }
    for (const f of w.flash) { const u = f.t / W.flash; annulus(b.x, b.y, W.bands[f.i], W.bands[f.i + 1]); c.fillStyle = `rgba(255,255,255,${.55 * u})`; c.fill('evenodd'); c.strokeStyle = `rgba(199,125,255,${u})`; c.lineWidth = 10; c.beginPath(); c.ellipse(b.x, b.y, W.bands[f.i + 1], W.bands[f.i + 1], 0, 0, Math.PI * 2); c.stroke(); }
    c.restore();
  }  function drawFloor(R) {
    const b = R.boss, S = b.jy, a = S.tele; c.save();
    if (a && (a.kind === 'basic' || a.kind === 'dashi')) { const q = 1 - a.t / a.dur, arc = a.kind === 'basic' ? J.basic.arc : J.dashi.arc; for (const dir of a.dirs || [a.ang]) { sector(b.x, b.y, a.range, dir, arc, '#f4415130', '#ff7a70'); sector(b.x, b.y, a.range * q, dir, arc, '#f4415140'); } }
    for (const f of [R.bImpact, R.impact]) if (f?.t > 0) { const u = 1 - f.t / (f === R.bImpact ? .3 : .4); for (const dir of f.dirs || [f.ang]) { c.globalAlpha = 1 - u; c.strokeStyle = '#c77dff'; c.lineWidth = 10 + 20 * (1 - u); c.beginPath(); c.arc(f.x, f.y, 40 + (f.range - 40) * u, dir - (f.dirs ? J.dashi.arc : J.basic.arc), dir + (f.dirs ? J.dashi.arc : J.basic.arc)); c.stroke(); } c.globalAlpha = 1; }
    if (S.warp) drawWarp(R, b, S.warp);
    if (S.balloon) drawBalloonFloor(R, S.balloon);
    if (S.rot) drawRotate(R, b, S.rot);
    c.restore();
  }
  // 풍선 폭발 예고: 붉은 바닥 원 + 보라 테두리, 터질 차례가 다가올수록 차오르고 직전에 깜빡임. 터진 자리는 흰 섬광만.
  function drawBalloonFloor(R, w) {
    const B = J.balloon, t = R.t;
    for (const o of w.list) {
      if (o.flash > 0) { const u = o.flash / .35; c.globalAlpha = u; c.fillStyle = '#ffffffaa'; c.beginPath(); c.ellipse(o.x, o.y, B.r * (1.25 - .25 * u), B.r * (1.25 - .25 * u), 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#d98cff'; c.lineWidth = 8; c.stroke(); c.globalAlpha = 1; }
      if (o.done) continue;
      const left = (w.phase === 'tele' ? B.tele - w.t : 0) + o.at - (w.phase === 'tele' ? 0 : w.t), total = B.tele + o.at, k = Math.max(0, Math.min(1, 1 - left / total)), hot = left < .4;
      c.fillStyle = hot && Math.sin(t * 40) > 0 ? '#ff3b5c66' : '#f4415133'; c.beginPath(); c.ellipse(o.x, o.y, B.r, B.r, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#c77dffcc'; c.lineWidth = 4; c.stroke();
      c.fillStyle = '#ff5a7a44'; c.beginPath(); c.ellipse(o.x, o.y, B.r * k, B.r * k, 0, 0, Math.PI * 2); c.fill();
    }
  }
  // 풍선 몸: 보라 고무풍선 + 하이라이트 + 끈. 예고 0.6초 동안 위에서 내려와 자리잡고, 둥실 흔들린다. 터질 차례가 가까우면 부풀며 붉어진다.
  function drawBalloon(d) {
    const R = RC.R, w = R?.boss?.jy?.balloon, o = w?.list.find(q => q.d === d); if (!o) return;
    const B = J.balloon, drop = w.phase === 'tele' ? Math.max(0, 1 - w.t / .6) : 0, left = w.phase === 'tele' ? B.tele - w.t + o.at : o.at - w.t;
    const swell = left < .4 ? 1 + (.4 - left) * .6 : 1, bob = Math.sin(R.t * 2.6 + o.at * 5) * 6, hx = d.x, hy = d.y - 95 - drop * 260 + bob, rw = 30 * swell, rh = 36 * swell;
    c.save(); ellipse(d.x, d.y, 22, 8, '#1d142866');
    c.strokeStyle = '#f3e2ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy + rh); c.quadraticCurveTo(hx + 8, hy + rh + 25, hx - 2, d.y - 8); c.stroke();
    const g = c.createRadialGradient(hx - rw * .35, hy - rh * .4, 4, hx, hy, rh * 1.1); g.addColorStop(0, '#f4d4ff'); g.addColorStop(.35, left < .4 ? '#ff6fb5' : '#c77dff'); g.addColorStop(1, left < .4 ? '#a0204f' : '#6a2bb0');
    c.fillStyle = g; c.strokeStyle = '#2a1838'; c.lineWidth = 3; c.beginPath(); c.ellipse(hx, hy, rw, rh, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#6a2bb0'; c.beginPath(); c.moveTo(hx - 6, hy + rh + 7); c.lineTo(hx + 6, hy + rh + 7); c.lineTo(hx, hy + rh - 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffffffcc'; c.beginPath(); c.ellipse(hx - rw * .38, hy - rh * .42, rw * .18, rh * .26, -.5, 0, Math.PI * 2); c.fill();
    const hp = d.hp / d.max; if (hp < 1) { c.fillStyle = '#0008'; c.fillRect(hx - 24, hy - rh - 14, 48, 6); c.fillStyle = '#ffd1f3'; c.fillRect(hx - 24, hy - rh - 14, 48 * hp, 6); }
    c.restore();
  }
  // 회전 광선: 예고 = 분홍 점선 십자 + 도는 방향 화살표 (옛 X빔과 다른 색), 발사 = 보라 빛줄기 4개 + 흰 심지.
  function drawRotate(R, b, w) {
    const T = J.rotate, L = T.len;
    if (w.phase === 'walk') { const s = R.geo.pt.star; c.globalAlpha = .5 + .3 * Math.sin(R.t * 6); c.strokeStyle = '#ff6fe0'; c.lineWidth = 4; c.setLineDash([14, 10]); c.beginPath(); c.ellipse(s.x, s.y, 60, 60, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; return; }
    const angs = w.phase === 'tele' ? armAngles(w, 0) : armAngles(w, w.phase === 'fire' ? w.t : T.dur);
    if (w.phase === 'tele') {
      const k = w.t / T.tele; c.globalAlpha = .35 + .45 * k; c.strokeStyle = '#ff6fe0'; c.lineWidth = T.half * 2 * (.3 + .7 * k); c.setLineDash([26, 18]);
      for (const a of angs) { c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + Math.cos(a) * L, b.y + Math.sin(a) * L); c.stroke(); }
      c.setLineDash([]); c.globalAlpha = .9; c.strokeStyle = '#ffd6f6'; c.fillStyle = '#ffd6f6'; c.lineWidth = 8;
      for (const a of angs) {   // 회전 방향 화살표 (보스 둘레 원호)
        const r0 = 170, a0 = a + w.dir * .15, a1 = a + w.dir * .75; c.beginPath(); c.arc(b.x, b.y, r0, Math.min(a0, a1), Math.max(a0, a1)); c.stroke();
        const hx = b.x + Math.cos(a1) * r0, hy = b.y + Math.sin(a1) * r0, tg = a1 + w.dir * Math.PI / 2;
        c.beginPath(); c.moveTo(hx + Math.cos(tg) * 22, hy + Math.sin(tg) * 22); c.lineTo(hx + Math.cos(tg + 2.4) * 18, hy + Math.sin(tg + 2.4) * 18); c.lineTo(hx + Math.cos(tg - 2.4) * 18, hy + Math.sin(tg - 2.4) * 18); c.closePath(); c.fill();
      }
      c.globalAlpha = 1; return;
    }
    if (w.phase !== 'fire') return;
    const flick = .85 + .15 * Math.sin(R.t * 50);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const a of angs) {
      const ex = b.x + Math.cos(a) * L, ey = b.y + Math.sin(a) * L;
      for (const [wd, col] of [[T.half * 3.2, '#9b30ff33'], [T.half * 2, '#c77dff99'], [T.half * .9, '#f0c8ffcc'], [7, '#ffffff']]) { c.globalAlpha = flick; c.strokeStyle = col; c.lineWidth = wd; c.lineCap = 'round'; c.beginPath(); c.moveTo(b.x, b.y - 40); c.lineTo(ex, ey - 40); c.stroke(); }
      c.globalAlpha = .5; c.strokeStyle = '#ff6fe0'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(ex, ey); c.stroke();   // 바닥 판정선
    }
    c.restore(); c.globalAlpha = 1;
  }
  // 풍선은 targs 에 있으므로 기본 적 그림 대신 여기서 그린다
  const prevDrawEnemy = drawEnemy; drawEnemy = function (d) { if (d?.raidBalloon) { if (!(d.dead > 0)) drawBalloon(d); return; } return prevDrawEnemy(d); };
  // 보스 그림: 아군 지영 모델을 구운 카툰 8방향(assets/bosses/jiyoung_raid, boss-sprites.js 'jiyoungRaid') × RaidCore bossScale.
  // 예고 시간이 곧 타격 순간이므로 동작 길이 = 예고 ÷ 0.63 (boss-sprites 의 beats 0.63 에 타격 프레임이 오게).
  let proxy = { kind: 'jiyoungRaid', x: 0, y: 0, dir: 0, angle: 0, phase: 'idle', runT: 0, hp: 1, dead: 0, stun: 0, action19: null, pose19: null };
  const act = (type, t, lead) => ({ type, t: Math.min(t, lead / .63 - .01), dur: lead / .63, hit: false, angle: proxy.angle });
  function pose(R, b) {
    const S = b.jy, w = S.warp;
    if (proxy.owner !== b) proxy = { ...proxy, owner: b, hp: b.hp, dead: 0, deathAt: null, action19: null, pose19: null };
    proxy.hp = b.hp;
    if (b.hp <= 0) {
      proxy.deathAt ??= performance.now();
      proxy.dead = Math.max(.001, 1.25 - (performance.now() - proxy.deathAt) / 1000);
    } else { proxy.dead = 0; proxy.deathAt = null; }
    proxy.dir = b.dir || 0; proxy.angle = b.ang ? Math.atan2(Math.cos(b.ang), Math.sin(b.ang)) : 0; proxy.phase = b.moving ? 'run' : 'idle'; proxy.runT = b.runT || 0;
    proxy.action19 = null; proxy.pose19 = S.sleep > 0 || S.expose > 0 ? 'sleep' : S.panStun > 0 ? 'hit' : null;
    const a = S.tele, imp = R.impact?.t > 0 ? R.impact : null, bimp = R.bImpact?.t > 0 ? R.bImpact : null;
    if (a) proxy.action19 = act(a.kind === 'dashi' ? 'dashi' : 'chop', a.dur - a.t, a.dur);
    else if (imp) proxy.action19 = act('dashi', J.dashi.tele + (.4 - imp.t), J.dashi.tele);       // 타격 뒤 마무리 동작
    else if (bimp) proxy.action19 = act('chop', J.basic.wind + (.3 - bimp.t), J.basic.wind);
    else if (w?.phase === 'out') proxy.action19 = act('cast', w.t, J.warp.out);
    else if (S.berryCall) proxy.action19 = act('cast', S.berryCall.t, S.berryCall.dur);
    else if (S.balloon?.phase === 'tele') proxy.action19 = act('cast', S.balloon.t, J.balloon.tele);   // 손 들어 풍선 만들기
    else if (S.rot?.phase === 'tele') proxy.action19 = act('cast', S.rot.t, J.rotate.tele);          // 팔 펼치며 모으기
    else if (S.rot?.phase === 'fire') proxy.action19 = act('cast', J.rotate.tele, J.rotate.tele);     // 발사 자세 유지
    if (proxy.action19) proxy.phase = 'attack';
  }
  const paintBody = (g, R, b) => {
    if (window.RaidHD?.draw(g, proxy, 'jiyoung', RC.CFG.bossScale) || BossSprites.draw(g, proxy, 'jiyoungRaid', RC.CFG.bossScale)) return;
    g.fillStyle = '#8f6fb5'; g.beginPath(); g.ellipse(0, -110, 60, 110, 0, 0, Math.PI * 2); g.fill();   // 그림을 아직 못 불러왔을 때만
  };
  function drawBoss(R, b) {
    const S = b.jy; pose(R, b); BossSprites.update([proxy], 1 / 60, 0);
    // 순간이동: 사라지기(마지막 0.5초) → 나타나기(0.25초)
    const w = S.warp, alpha = !w ? 1 : w.phase === 'out' ? Math.max(0, Math.min(1, (J.warp.out - w.t) / .5)) : Math.min(1, w.t / .25);
    if (alpha <= 0) return;
    c.save(); c.globalAlpha = alpha;
    ellipse(b.x, b.y, 80, 26, '#1d142899');
    RC.drawWithAura(b, g => paintBody(g, R, b), R.t, S.rage ? 1.4 : 1);
    c.restore();
    c.save(); c.textAlign = 'center'; c.font = 'bold 22px sans-serif'; c.fillStyle = S.rage ? '#ffb0f0' : '#ffdcad';
    const label = S.panStun > 0 ? '🍳 그로기 ' + S.panStun.toFixed(1) + '초' : S.sleep > 0 ? '💤 ' + Math.ceil(S.sleep) + '초' : S.expose > 0 ? '무방비 ' + Math.ceil(S.expose) + '초' : '';
    if (label) c.fillText(label, b.x, b.y - 320);
    if (S.sleep > 0) { c.fillStyle = '#a9e0ff'; c.font = 'bold 30px sans-serif'; c.fillText('Z z z', b.x - 60, b.y - 150 - Math.sin(R.t * 3) * 8); }
    if (raid16.shield > 0) { const q = raid16.shield / J.sleep.shield, gr = c.createRadialGradient(b.x, b.y - 130, 20, b.x, b.y - 130, 170); gr.addColorStop(0, '#5fc8ff10'); gr.addColorStop(.85, '#5fc8ff40'); gr.addColorStop(1, '#a6e6ffaa'); c.fillStyle = gr; c.beginPath(); c.ellipse(b.x, b.y - 130, 150, 170, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = .4 + .6 * q; c.strokeStyle = '#9fe2ff'; c.lineWidth = 4; c.stroke(); }
    c.restore();
  }
  // ---------- 아이템: 에너지 드링크(보호막)·프라이팬·궁극기 충전팩 ----------
  function useItem(id, R, at) {
    const b = R.boss;
    if (id === 6) { if (!(raid16.shield > 0)) { RC.say('보호막이 있을 때만 쓸 수 있어요', 1.4); return false; } R.jyEnergy = J.energy.dur; RC.text(p.x, p.y - 110, '⚡ 보호막 피해 +30%', '#ffe79a'); return true; }
    if (id === 7) { if (R.jyPan) return false; R.jyPan = { t: J.pan.window, slot: R.items.indexOf(7) }; RC.text(p.x, p.y - 110, '🍳 준비!', '#ffe7a0'); RC.renderItems(); return 'kept'; }   // 따쉬를 막아야 소모
    return undefined;
  }
  // berry.js 가 바닥에 그릴 소환 예고 (보라 발바닥 + 1.2초 동안 차오르는 원)
  window.BerryBoss = { mark: () => { const R = RC.R, S = R?.key === 'jiyoung' && R.boss?.jy; const w = S?.berryCall; return w ? { x: w.spot.x, y: w.spot.y, k: Math.min(1, w.t / w.dur), t: w.t } : null; } };
  RC.register('jiyoung', {
    kind: KIND, name: '지영', radius: J.r, drops: [6, 7, 4], intro: '지영 레이드 시작!',
    introScene: { from: 'boss', to: [.50, .45], gate: null, lines: ['으으… 시끄러워.', '방해하지 마. 귀찮으니까.', '금방 끝낼게.'] },
    // 입장 화면 안내 (수치는 위 J 그대로)
    guide: () => [
      { icon: '✋', name: '손날', desc: `앞쪽 부채꼴 ${J.basic.dmg} 피해` },
      { icon: '💥', name: '따쉬!', desc: `${J.dashi.tele}초 예고 뒤 두 방향 강타 ${J.dashi.dmg} + 밀쳐냄·둔화. 프라이팬으로 막을 수 있음`, hot: true },
      { icon: '💤', name: '좀 잘게…', desc: `${J.sleep.every}초마다 ${J.sleep.dur}초 동안 잠들며 보호막 ${J.sleep.shield.toLocaleString()}. 깨면 ${J.sleep.expose}초 무방비, 못 깨면 ${J.sleep.failDur}초간 강화` },
      { icon: '⭕', name: '가까이 오지 마!', desc: `내 주변으로 순간이동해 3겹 충격파 ${J.warp.dmg}` },
      { icon: '🎈', name: '터져라!', desc: `풍선 ${J.balloon.n}개가 ${J.balloon.tele}초 뒤 터진다. ${J.balloon.dmg} 피해. 때려서 미리 터뜨릴 수 있음` },
      { icon: '✴', name: '다 귀찮아!!', desc: `${J.rotate.tele}초 예고 뒤 ${J.rotate.dur}초 동안 회전 광선. 0.5초마다 ${J.rotate.dmg} 피해`, hot: true },
      { icon: '🐕', name: '베리 소환', desc: '베리를 불러 플레이어를 쫓아 물게 한다' },
      { icon: '🔥', name: '폭주', desc: `체력 ${J.rage * 100}% 이하부터 움직임과 공격 주기가 빨라진다 (공격 피해는 동일)` },
    ],
    patterns: ['basic', 'dashi', 'sleep', 'warp', 'balloon', 'rotate', 'berry'], patternNames: { basic: '손날', dashi: '따쉬!', sleep: '좀 잘게…', warp: '순간이동 충격파', balloon: '터져라!', rotate: '다 귀찮아!!', berry: '베리 소환' },
    setup(R) {
      R.boss.jy = { t: 0, lastPattern: null, meleeLast: {basic:0,dashi:0}, meleePlan: null, meleeRetry: 0, basicCD: 1.5, dashiCD: J.dashi.first, nextSleep: J.sleep.first, nextWarp: J.warp.first, failUntil: 0, rage: false, tele: null, sleep: 0, expose: 0, warp: null, lag: 0, panStun: 0, lastShield: 0,
        berry: null, berryCall: null, berryCD: BerryCfg()?.first ?? Infinity, balloon: null, balloonCD: J.balloon.first, rot: null, rotCD: J.rotate.first };
      BossSprites.load('jiyoung_raid'); window.RaidHD?.load('jiyoung');
      R.jyPan = null; R.jyEnergy = 0; R.berryDealt = 0; window.Berry?.clear('boss');   // 재도전: 이전 판 베리를 남기지 않는다
      // 수면·보호막·그로기·예고·순간이동 충격파 동안 베리 공격은 대기
      R.berryCanAttack = () => { const S = R.boss.jy; return !R.ended && !S.meleePlan && !overdueMelee(S, !!buffs.stealth && nearestVictim20(R.boss)===p) && !S.warp && !(S.sleep > 0) && !S.tele && !(S.expose > 0) && !(S.panStun > 0) && !S.berryCall && !S.balloon && !S.rot; };
    },
    tick, drawBoss, drawFloor, useItem,
    danger: q => { const w = RC.R?.boss?.jy?.balloon; return !!w && w.list.some(o => !o.done && dist(o, q) < J.balloon.r + 40); },   // 보급이 터질 자리에 떨어지지 않게
    itemState: (id, i, R) => id === 7 && R.jyPan?.slot === i ? 'armed' : id === 6 && !(raid16?.shield > 0) ? 'off' : '',
    status: R => { const S = R.boss.jy; return `${S.rage ? '폭주' : '일반'} · ${S.warp ? (S.warp.phase === 'out' ? '순간이동' : '가까이 오지 마!') : S.berryCall ? '베리 소환' : S.balloon ? '터져라!' : S.rot ? (S.rot.phase === 'walk' ? '별 가운데로' : '다 귀찮아!!') : S.tele ? { basic: '손날', dashi: '따쉬!' }[S.tele.kind] : S.sleep > 0 ? '좀 잘게… 보호막' : S.expose > 0 ? '무방비' : S.t < S.failUntil ? '강화 중' : '추적'}${S.berry && !S.berry.gone ? ' · 🐶' + Math.max(0, S.berry.life).toFixed(0) : ''}${R.jyEnergy > 0 ? ' · ⚡' + R.jyEnergy.toFixed(1) : ''}${R.jyPan ? ' · 🍳' + R.jyPan.t.toFixed(1) : ''}`; },
    force(R, k) { const S = R.boss.jy; endBalloon(S); S.tele = S.warp = S.rot = null; S.sleep = S.expose = S.lag = S.panStun = 0; raid16.shield = 0; cancelBerry(S); S.forced = k; },
    qaState: R => { const S = R.boss.jy; return { rage: S.rage, tele: S.tele?.kind || null, warp: S.warp && { phase: S.warp.phase, count: S.warp.count, hits: S.warp.hits, to: S.warp.to }, sleep: S.sleep, expose: S.expose,
      balloon: S.balloon && { phase: S.balloon.phase, t: +S.balloon.t.toFixed(2), n: S.balloon.list.length, left: S.balloon.list.filter(o => !o.done).length, popped: S.balloon.list.filter(o => o.popped).length, hits: S.balloon.hits, spots: S.balloon.list.map(o => ({ x: Math.round(o.x), y: Math.round(o.y), at: o.at })) },
      rot: S.rot && { phase: S.rot.phase, t: +S.rot.t.toFixed(2), ticks: S.rot.ticks, dir: S.rot.dir, a0: +S.rot.a0.toFixed(3) }, cds: { balloon: +S.balloonCD.toFixed(1), rotate: +S.rotCD.toFixed(1) }, tier: Math.min(3, RC.phase()),
      berry: { cd: +S.berryCD.toFixed(2), call: !!S.berryCall, state: S.berry?.state || null, life: S.berry ? +S.berry.life.toFixed(2) : 0, tries: S.berry?.tries || 0, hits: S.berry?.hits || 0, dealt: R.berryDealt } }; },
  });
})();


